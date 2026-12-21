"""Build the two Node workbenches using the runner's pinned Node distribution."""
from pathlib import Path
import hashlib
import os
import shutil
import subprocess
import tarfile
import tempfile
import zipfile
from build import ARCH, OS, OUT, ROOT, SPECS, WINDOWS, fetch, revision, run, source_url

NODE = Path(shutil.which("node")).resolve()
NPM = shutil.which("npm.cmd" if WINDOWS else "npm")
NODE_LICENSE = next(p for p in (NODE.parent/"LICENSE", NODE.parent.parent/"LICENSE") if p.is_file())
assert subprocess.check_output([NODE,"--version"],text=True).strip()=="v24.17.0"


def assemble(tmp,repo):
    name, sha = SPECS[repo][0], revision(repo)
    src = fetch(tmp,repo,sha)
    studio = repo=="haptic-bridge-app"
    if not studio:
        run(src,NPM,"run","build")
    dest=tmp/name
    app=dest/"app"
    app.mkdir(parents=True)
    for f in ("LICENSE","package.json","package-lock.json"):
        shutil.copy(src/f,app)
    for f in (["dist/src","dist/data"] if studio else ["dist","runner","profiles","templates","config","fixtures"]):
        shutil.copytree(src/f,app/f)
    run(app,NPM,"ci","--omit=dev","--ignore-scripts","--no-bin-links","--no-fund","--no-audit")
    shutil.copy(ROOT/"workbench.mjs",app)
    shutil.copy(ROOT/"LICENSE",dest/"LAUNCHER-LICENSE.txt")
    shutil.copy(NODE_LICENSE,dest/"NODE-LICENSE.txt")
    for f in app.rglob("*"):
        if f.is_symlink() or f.name in (".npmrc",".env",".git","id_rsa"):
            raise ValueError("Unexpected package content: "+str(f.relative_to(app)))
    exe="node.exe" if WINDOWS else "node"
    shutil.copy(NODE,app/exe)
    if WINDOWS:
        launch="Start.cmd"
        (dest/launch).write_text('@echo off\nsetlocal\ncd /d "%~dp0app" || exit /b 1\n".\\node.exe" workbench.mjs %1\nif errorlevel 1 exit /b 1\n',encoding="ascii")
    else:
        launch="start.sh"
        (dest/launch).write_text('#!/bin/sh\nset -eu\ncd "$(dirname "$0")/app"\nexec ./node workbench.mjs "$@"\n')
        (dest/launch).chmod(0o755)
    usage="编排振动节奏，用虚拟设备预演播放。方案保存在本机。" if studio else "输入技能目录的完整路径，查看来源与声明的权限。检查结果保存在本机。"
    (dest/"README.txt").write_text(f"""{name} · {OS} {ARCH}
{usage}
解压到一个新目录，运行 {launch}。保留终端窗口，按 Ctrl+C 退出。
没有自动打开时，请复制终端中的本机地址到浏览器。
来源 {source_url(repo,sha)}
""",encoding="utf-8-sig")
    archive=Path(shutil.make_archive(str(OUT/f"{name}-workbench-{OS}-{ARCH}"),"zip" if WINDOWS else "gztar",root_dir=tmp,base_dir=name))
    unpack=tmp/"test folder"
    if WINDOWS:
        with zipfile.ZipFile(archive) as z:z.extractall(unpack)
    else:
        with tarfile.open(archive) as z:z.extractall(unpack,filter="data")
    directory=unpack/name
    # Keep the profile separate from the unpacked SkillSync directory on case-insensitive volumes.
    profile=tmp.resolve()/"profile"
    profile.mkdir()
    env=dict(os.environ,HOME=str(profile),LOCALAPPDATA=str(profile),USERPROFILE=str(profile))
    cmd=["cmd.exe","/d","/c",launch,"--check"] if WINDOWS else ["./"+launch,"--check"]
    subprocess.run(cmd,cwd=directory,env=env,check=True,timeout=30)
    if not studio:
        subprocess.run([str(directory.resolve()/"app"/exe),"dist/cli/index.js","verify","--path","fixtures/product/trust-loop/review","--target","codex"],cwd=directory.resolve()/"app",env=env,check=True,timeout=60)
    digest=hashlib.sha256(archive.read_bytes()).hexdigest()
    print("PASS",archive.name,digest,flush=True)
    (OUT/(archive.name+".sha256")).write_text(f"{digest}  {archive.name}\n",encoding="ascii")


if __name__=="__main__":
    OUT.mkdir(exist_ok=True)
    selected = os.environ.get("WORKBENCH_REPO", "all")
    if selected not in ("all", "haptic-bridge-app", "skillsync"):
        raise ValueError("Unknown workbench")
    for repo in ("haptic-bridge-app","skillsync"):
        if selected not in ("all", repo):
            continue
        with tempfile.TemporaryDirectory() as tmp:
            assemble(Path(tmp),repo)
