"""Assemble one checked desktop release on an Apple Silicon Mac, from a single main commit."""
import argparse
from hashlib import file_digest
import json
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

from build import ROOT, SPECS, revision

REPOSITORY = 'Chumaniac/Chumaniac'
REPO = ROOT.parent
PRODUCTS = {'ordarc-experience-shell': 'Ordarc', 'inkwise-app': '墨评',
            'marine-fisheries-app': '澜知海洋', 'haptic-bridge-app': 'Haptic Bridge'}


def sha256(path):
    with path.open('rb') as f:
        return file_digest(f, 'sha256').hexdigest()


def command(*argv, cwd=REPO, timeout=360):
    return subprocess.check_output(argv, cwd=cwd, timeout=timeout, text=True).strip()


def gh(*args):
    return command('gh', *args, '--repo', REPOSITORY)


def packages(repo):
    name = SPECS[repo][0]
    modes = ['offline', 'workbench'] if repo in ('haptic-bridge-app', 'skillsync') else ['offline']
    return {f'{name}-{mode}-{suffix}' for mode in modes for suffix in ['windows-x64.zip', 'linux-x64.tar.gz']}


def validate_receipt(path, report, commit):
    if (report['archive'] != path.name or report['commit'] != commit
            or report['interactions'] != 'passed' or report['processExited'] is not True
            or report['sha256'] != sha256(path)):
        raise ValueError('Desktop receipt mismatch: ' + path.name)


def collect(repo, commit, run_id, out, *, builder=None):
    # Only accept the successful desktop workflow at the very same source revision.
    info = json.loads(command('gh', 'api', f'repos/{REPOSITORY}/actions/runs/{run_id}'))
    if (info['path'], info['head_sha'], info['head_branch'], info['event'], info['conclusion']) != (
            '.github/workflows/desktop.yml', builder or commit, 'main', 'workflow_dispatch', 'success'):
        raise ValueError('Expected successful desktop checks on the selected main commit')
    with tempfile.TemporaryDirectory() as tmp:
        gh('run', 'download', str(run_id), '--pattern', 'desktop-*', '--dir', tmp)
        for filename in sorted(packages(repo)):
            os_name = 'Windows' if '-windows-' in filename else 'Linux'
            source = Path(tmp) / ('desktop-' + os_name)
            report = source / 'evidence' / (filename.split('.')[0] + '.json')
            f = source / 'packages' / filename
            validate_receipt(f, json.loads(report.read_text()), commit)
            shutil.copyfile(f, out / filename)


def build_mac(repo, commit, python_runtime, out, *, checkout=REPO):
    if platform.system() != 'Darwin' or platform.machine() != 'arm64':
        raise SystemExit('Build and smoke-test on Apple Silicon')
    name = SPECS[repo][0]
    src = checkout / 'projects' / repo
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        runtime = work / 'runtime'
        destination = work / 'mac'
        build = [sys.executable, 'desktop/build_app.py', '--output', destination]
        if repo == 'ordarc-experience-shell':
            build.append('--calendar')
            with zipfile.ZipFile(out / 'Ordarc-web-guide.zip', 'w', zipfile.ZIP_DEFLATED) as zipout:
                for path in sorted((src / 'guide').rglob('*')):
                    if path.is_file():
                        zipout.write(path, path.relative_to(src / 'guide'))
                zipout.write(src / 'LICENSE', 'LICENSE.txt')
        else:
            prepare = [sys.executable, 'desktop/prepare_runtime.py', '--output', runtime]
            if repo == 'haptic-bridge-app':
                if command('node', '--version') != 'v24.17.0':
                    raise ValueError('Use Node.js 24.17.0 with its license')
                command('npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund', cwd=src)
                command('npm', 'run', 'build', cwd=src)
            else:
                if not python_runtime:
                    raise ValueError('Supply the isolated Python 3.12 runtime for this product')
                prepare.extend(['--python-runtime', python_runtime.resolve()])
            command(*prepare, cwd=src)
            build.extend(['--runtime', runtime])
        command(*build, cwd=src)
        app, = destination.glob('*.app')
        if repo in ('inkwise-app', 'marine-fisheries-app'):
            command(sys.executable, 'desktop/build_app.py', '--offline', '--output', destination, cwd=src)
            app = destination.rename(work / name)
        archive = out / (name + '-macos-arm64.zip')
        command('ditto', '-c', '-k', '--norsrc', '--keepParent', app, archive)
        verify_mac(archive, commit, work, 1 if app.suffix == '.app' else 2)


def verify_mac(archive, commit, work, count):
    unpacked = work / 'unpacked'
    command('ditto', '-x', '-k', archive, unpacked)
    apps = sorted(unpacked.glob('*.app' if count == 1 else '*/*.app'))
    if len(apps) != count:
        raise ValueError('Unexpected Mac application count')
    for i, app in enumerate(apps):
        command('codesign', '--verify', '--deep', '--strict', app)
        receipt = work / f'launch-{i}.json'
        command(app / 'Contents/MacOS/Workspace', '--smoke-check', receipt, timeout=100)
        report = json.loads(receipt.read_text())
        if (not report['success'] or not report['isolatedWebsiteData'] or report['includesWorkingTreeChanges']
                or report['sourceCommit'] != commit or report['page']['errors'] or not report['page']['main']):
            raise ValueError('Packaged app did not pass its isolated startup check')
        print('Mac startup passed:', report['app'], report['page']['title'])


def inventory(repo, out):
    expected = packages(repo) | {SPECS[repo][0] + '-macos-arm64.zip'}
    if repo in ('skillsync', 'shiye-notes'):
        expected.add(SPECS[repo][0] + '-macos-arm64.source.json')
    if repo == 'ordarc-experience-shell':
        expected.add('Ordarc-web-guide.zip')
    if {p.name for p in out.iterdir()} != expected:
        raise ValueError('Unexpected release contents')
    sums = {n: sha256(out / n) for n in sorted(expected)}
    path = out / 'SHA256SUMS'
    path.write_text(''.join(f'{value}  {name}\n' for name, value in sums.items()), encoding='ascii')
    sums[path.name] = sha256(path)
    return sums


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('project', choices=PRODUCTS)
    parser.add_argument('version', help='YYYY.MM.DD or YYYY.MM.DD.N')
    parser.add_argument('run', type=int, help='Successful Windows + Linux candidate run')
    parser.add_argument('--python-runtime', type=Path)
    parser.add_argument('--draft', action='store_true', help='Upload a verified draft for manual publication')
    args = parser.parse_args()
    repo = args.project
    if not re.fullmatch(r'\d{4}\.\d{2}\.\d{2}(?:\.\d+)?', args.version):
        raise ValueError('Unexpected release version')
    if command('git', 'status', '--porcelain'):
        raise ValueError('Clean checkout required')
    commit = revision(repo)
    if command('gh', 'api', 'repos/' + REPOSITORY + '/commits/main', '--jq', '.sha') != commit:
        raise ValueError('Release only from the current published main commit')
    tag = SPECS[repo][0].lower() + '-desktop-' + args.version
    out = REPO / 'packages' / tag
    out.mkdir(parents=True)
    collect(repo, commit, args.run, out)
    build_mac(repo, commit, args.python_runtime, out)
    sums = inventory(repo, out)
    if args.draft:
        description = {
            'ordarc-experience-shell': '按每周、每两周或每四周重复导出日程，在保存前预览日期。通用网页包解压后打开 index.html。',
            'inkwise-app': '离线版可为每处返修单独写建议，连同修改前后的句子一起导出。Mac 包含离线版和教师工作台，本机评分需另行配置模型。',
            'marine-fisheries-app': '离线版可把待复核样本编号和阈值附到交班摘要。Mac 包含离线版和用于现场采集与批次管理的工作台。',
            'haptic-bridge-app': '设定每轮时长后，选择「保留停顿调整」只缩放振动步骤。离线版和工作台都支持撤销。'
        }[repo]
        notes = (description + '\n\nWindows 和 Linux 适用于 x64。Mac 版适用于 Apple 芯片，已临时签名，未经 Apple 公证。'
                 '可用 SHA256SUMS 核验下载文件。\n\n'
                 f'[本次源码](https://github.com/{REPOSITORY}/tree/{commit}/projects/{repo}) · '
                 f'[桌面检查](https://github.com/{REPOSITORY}/actions/runs/{args.run}) · '
                 f'[历史安装包](https://github.com/{REPOSITORY}/releases?q={SPECS[repo][0].lower()}-desktop-)')
        gh('release', 'create', tag, '--draft', '--target', commit, '--title',
           PRODUCTS[repo] + ' · ' + args.version, '--notes', notes, *(out / name for name in sums))
        release = json.loads(gh('release', 'view', tag, '--json', 'assets,isDraft,targetCommitish'))
        uploaded = {a['name']: a['digest'] for a in release['assets']}
        if (not release['isDraft'] or release['targetCommitish'] != commit or
                uploaded != {name: 'sha256:' + value for name, value in sums.items()}):
            raise ValueError('Unexpected draft metadata or files. Keep the release unpublished.')
    print('Verified', tag, len(sums), 'files at', commit)


if __name__ == '__main__':
    main()
