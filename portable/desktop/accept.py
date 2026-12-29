"""Check an extracted release, never a development server."""
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT / 'packages'
REPO = os.environ['PORTABLE_REPO']
APP, COMMIT, _, PORT, _ = json.loads((HERE.parent / 'versions.json').read_text())[REPO]
if COMMIT == 'workspace':
    COMMIT = subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
else:
    COMMIT = COMMIT.get('candidate', COMMIT['published'])
BASELINE = json.loads((HERE / 'baseline.json').read_text())[REPO]
WINDOWS = os.name == 'nt'
ENDING = '-windows-x64.zip' if WINDOWS else '-linux-x64.tar.gz'


def download():
    OUT.mkdir(exist_ok=True)
    for filename, sha in BASELINE['files'].items():
        if filename.endswith(ENDING):
            url = f"https://github.com/Chumaniac/{BASELINE.get('repository', REPO)}/releases/download/{BASELINE['tag']}/{filename}"
            with urllib.request.urlopen(url, timeout=90) as response:
                data = response.read()
            if hashlib.sha256(data).hexdigest() != sha:
                raise ValueError('Published package did not match the pinned digest')
            (OUT / filename).write_bytes(data)


def check(package, flavor):
    digest = hashlib.sha256(package.read_bytes()).hexdigest()
    published = digest == BASELINE['files'].get(package.name)
    commit = BASELINE['commit'] if published else COMMIT
    if not published and Path(str(package)+'.sha256').read_text().split()[0] != digest:
        raise ValueError('Package checksum mismatch')
    with tempfile.TemporaryDirectory() as parent:
        dest = Path(parent) / '桌面 test'
        if WINDOWS:
            with zipfile.ZipFile(package) as archive:
                archive.extractall(dest)
        else:
            with tarfile.open(package) as archive:
                archive.extractall(dest, filter='data')
        app = dest / APP
        if commit not in (app / 'README.txt').read_text(encoding='utf-8-sig'):
            raise ValueError('Unexpected application revision')
        prefix = ROOT / 'evidence' / package.name.split('.')[0]
        prefix.parent.mkdir(exist_ok=True)
        subprocess.run(['node', HERE / 'drive.mjs', app, str(PORT), flavor,
                        prefix, 'published' if published else 'candidate'], check=True, timeout=180)
        prefix.with_suffix('.json').write_text(json.dumps(dict(
            platform=platform.platform(), archive=package.name, sha256=digest,
            commit=commit, interactions='passed', processExited=True), indent=2))
        print('DESKTOP PASS', package.name, commit, digest, flush=True)


if __name__ == '__main__':
    if sys.argv[1] == 'download':
        download()
    else:
        for mode in ('offline', 'workbench'):
            key = f'{APP}-{mode}{ENDING}'
            if key in BASELINE['files']:
                check(OUT / key, mode)
