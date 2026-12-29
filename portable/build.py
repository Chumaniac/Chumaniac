"""Build, package and start each native launcher from an extracted archive."""
from pathlib import Path
import hashlib
import io
import json
import os
import platform
import shutil
import subprocess
import tempfile
import time
import urllib.request
import zipfile
import tarfile

ROOT = Path(__file__).resolve().parent
WINDOWS = os.name == "nt"
OS = platform.system().lower()
ARCH = {"AMD64":"x64","x86_64":"x64","arm64":"arm64","aarch64":"arm64"}[platform.machine()]
OUT = ROOT.parent / "packages"
SPECS = json.loads((ROOT/"versions.json").read_text())



def run(path, *cmd):
    subprocess.run(cmd,cwd=path,check=True,timeout=360)


def revision(repo):
    pin = SPECS[repo][1]
    if pin != "workspace":
        return pin.get("candidate", pin["published"])
    return subprocess.check_output(["git","rev-parse","HEAD"],cwd=ROOT,text=True).strip()


def source_url(repo,sha):
    if SPECS[repo][1] == "workspace":
        return f"https://github.com/Chumaniac/Chumaniac/tree/{sha}/projects/{repo}"
    return f"https://github.com/Chumaniac/{repo}/tree/{sha}"


def fetch(tmp,repo,sha):
    src = tmp / "source"
    if SPECS[repo][1] == "workspace":
        # Export only this tracked subtree, never ignored files, caches or another product.
        data = subprocess.check_output(["git","archive","--format=tar",f"{sha}:projects/{repo}"],cwd=ROOT.parent)
        with tarfile.open(fileobj=io.BytesIO(data)) as archive:
            if any(not (m.isfile() or m.isdir()) for m in archive):
                raise ValueError("Unexpected non-regular source")
            archive.extractall(src,filter="data")
    else:
        run(tmp,"git","init","-q","source")
        run(src,"git","config","core.autocrlf","false")
        run(src,"git","fetch","--quiet","--depth=1","https://github.com/Chumaniac/"+repo+".git",sha)
        run(src,"git","checkout","--quiet","--detach","FETCH_HEAD")
        assert subprocess.check_output(["git","rev-parse","HEAD"],cwd=src,text=True).strip()==sha
    if repo in ("shiye-notes","haptic-bridge-app","skillsync"):
        npm = shutil.which("npm.cmd" if WINDOWS else "npm")
        run(src,npm,"ci","--no-fund","--no-audit")
        run(src,npm,"run","build" if repo=="shiye-notes" else "build:browser")
    return src


def smoke(folder,exe,port,site):
    # Use the packaged program and verify every HTTP response against the built bytes.
    http = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with subprocess.Popen([str(folder/exe),"--no-open"],cwd=folder) as proc:
        try:
            base = f"http://127.0.0.1:{port}/"
            for _ in range(80):
                if proc.poll() is not None:
                    raise RuntimeError("Launcher exited before serving")
                try:
                    with http.open(base,timeout=2) as r:
                        assert r.read()==(site/"index.html").read_bytes()
                    break
                except OSError:
                    time.sleep(0.15)
            else:
                raise RuntimeError("Startup timed out")
            for f in site.rglob("*"):
                if not f.is_file():continue
                with http.open(base+f.relative_to(site).as_posix(),timeout=5) as response:
                    assert response.read()==f.read_bytes(), f
                    if f.suffix==".js":assert response.headers.get_content_type()=="text/javascript"
                    if f.suffix==".webp":assert response.headers.get_content_type()=="image/webp"
            assert proc.poll() is None
        finally:
            proc.terminate()
            proc.wait(timeout=10)


def build(tmp,repo,spec):
    name,_,web,port,scope=spec
    sha=revision(repo)
    src=fetch(tmp,repo,sha)
    module=tmp/"launcher"
    module.mkdir()
    for f in ("go.mod","main.go","main_test.go"):
        shutil.copy(ROOT/f,module)
    site=module/"web"
    for file in (src/web).rglob("*"):
        if file.is_symlink() or (file.is_file() and (file.suffix not in {".html",".css",".js",".woff2",".webp",".svg",".json",".txt",".md"} or file.stat().st_size>2**21)):
            raise ValueError("Unexpected asset: "+str(file))
    shutil.copytree(src/web,site)
    if repo == "ordarc-experience-shell":
        shutil.copyfile(src/"src/ordarc.svg",site/"ordarc.svg")
    package=tmp/name
    package.mkdir()
    exe=name+(".exe" if WINDOWS else "")
    run(module,"go","test","-count=1","./...")
    run(module,"go","build","-trimpath","-buildvcs=false","-ldflags",f"-s -w -X main.product={name} -X main.port={port}","-o",str(package/exe),".")
    go_license = Path(subprocess.check_output(["go","env","GOROOT"],text=True).strip()) / "LICENSE"
    for source,target in [(src/"LICENSE","LICENSE.txt"),(ROOT/"LICENSE","LAUNCHER-LICENSE.txt"),(go_license,"GO-LICENSE.txt")]:
        shutil.copyfile(source,package/target)
    for f in site.rglob("*"):
        if f.suffix in {".txt",".md"}:shutil.copyfile(f,package/f.name)
    if repo=="skillsync":
        for lib in ("yaml","zod"):
            shutil.copyfile(src/"node_modules"/lib/"LICENSE",package/(lib+"-LICENSE.txt"))
    launch="双击 "+exe if WINDOWS else "在此目录运行 ./"+exe
    (package/"README.txt").write_text(f"""{name} · {OS} {ARCH}
{scope}

解压后，{launch}。程序会打开默认浏览器，无需联网。
若没有自动打开，请访问 http://127.0.0.1:{port}/
使用时保留终端窗口。保存或下载文件后，在终端按 Ctrl+C 退出。
不同浏览器的本地记录相互独立，清除浏览器数据前请备份。
来源 {source_url(repo,sha)}
""",encoding="utf-8-sig")
    base = OUT/f"{name}-offline-{OS}-{ARCH}"
    archive=Path(shutil.make_archive(str(base),"zip" if WINDOWS else "gztar",root_dir=tmp,base_dir=name))
    unpack=tmp/"试用 folder"
    if WINDOWS:
        with zipfile.ZipFile(archive) as z:z.extractall(unpack)
    else:
        with tarfile.open(archive) as z:z.extractall(unpack,filter="data")
    smoke(unpack/name,exe,port,site)
    digest=hashlib.sha256(archive.read_bytes()).hexdigest()
    print("PASS",archive.name,digest,flush=True)
    (OUT/(archive.name+".sha256")).write_text(f"{digest}  {archive.name}\n",encoding="ascii")


if __name__=="__main__":
    OUT.mkdir(exist_ok=True)
    selected = os.environ.get("PORTABLE_REPO", "all")
    if selected != "all" and selected not in SPECS:
        raise SystemExit("Unknown application")
    for repo,spec in SPECS.items():
        if selected not in ("all", repo):
            continue
        with tempfile.TemporaryDirectory() as tmp:
            build(Path(tmp),repo,spec)
