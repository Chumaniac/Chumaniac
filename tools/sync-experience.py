"""Import a reviewed, committed public app into an existing offline checkout."""
import argparse
import json
from pathlib import Path
import subprocess

SOURCE = Path(__file__).resolve().parents[1]
APPS = {"inkwise-app", "marine-fisheries-app", "haptic-bridge-app", "ordarc-experience-shell"}


def git(repo, *args):
    return subprocess.check_output(["git", "-C", repo, *args])


def files(repo, tree):
    entries = {}
    for record in git(repo, "ls-tree", "-rz", tree).split(b"\0"):
        if not record:
            continue
        meta, name = record.split(b"\t", 1)
        mode, kind, oid = meta.split()
        if kind != b"blob" or mode not in (b"100644", b"100755"):
            raise SystemExit("Only ordinary tracked files may be imported")
        entries[name.decode()] = (mode, oid.decode())
    return entries


def review_plan(source, current, local):
    common = source.keys() & current.keys()
    changed = {name for name in common - local if source[name] != current[name]}
    modes = {name for name in changed if source[name][0] != current[name][0]}
    return {'sourceOnly': sorted(source.keys() - current.keys()),
            'targetOnly': sorted(current.keys() - source.keys()),
            'modeChanges': sorted(modes), 'changed': sorted(changed - modes),
            'preserved': sorted(common & local)}


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("destination", type=Path, help="existing checkout's apps/<name>")
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--report", action="store_true", help="show a read-only JSON comparison including manual review paths")
    mode.add_argument("--apply", action="store_true", help="update matching tracked files only")
    mode.add_argument("--record", action="store_true", help="pin the reviewed, committed snapshot")
    args = cli.parse_args()
    dest = args.destination.resolve(strict=True)
    target = dest.parents[1]
    name = dest.name
    if (name not in APPS or dest.parent.name != "apps" or target == SOURCE
            or Path(git(target, "rev-parse", "--show-toplevel").decode().strip()) != target):
        cli.error("Expected a separate project with an existing apps/<name> checkout")
    if git(target, "status", "--porcelain", "--", "apps"):
        cli.error("Save pending changes under apps/ before importing or recording")
    revision = git(SOURCE, "rev-parse", "HEAD").decode().strip()
    source = files(SOURCE, f"{revision}:projects/{name}")
    current = files(target, f"HEAD:apps/{name}")
    # Ordarc isolates the parent site's PostCSS and records its own commit in the manifest.
    local = {"vite.config.ts", "SHOWCASE-MANIFEST.json"} if name == "ordarc-experience-shell" else set()
    plan = review_plan(source, current, local)
    if args.report:
        print(json.dumps(dict(app=name, sourceCommit=revision,
                              targetCommit=git(target, "rev-parse", "HEAD").decode().strip(),
                              **plan), ensure_ascii=False))
        return
    if not source or plan["sourceOnly"] or plan["targetOnly"] or plan["modeChanges"]:
        cli.error("Review added, removed or mode-changed files manually before importing")
    changes = []
    for path in plan["changed"]:
        oid = source[path][1]
        out = dest / path
        if (not out.is_file() or out.resolve() != out
                or not out.is_relative_to(dest) or out.stat().st_nlink != 1):
            cli.error(f"Review file type or mode change manually: {path}")
        print(path)
        changes.append((out, oid))
    if args.apply:
        for out, oid in changes:
            out.write_bytes(git(SOURCE, "cat-file", "blob", oid))
    elif changes:
        raise SystemExit("Unaligned snapshot. Review the paths before using --apply.")
    elif args.record:
        pin = dest.with_suffix(".source")
        if pin.is_symlink() or (pin.exists() and pin.stat().st_nlink != 1):
            cli.error("Expected an ordinary lock file")
        tree = git(target, "rev-parse", f"HEAD:apps/{name}").decode().strip()
        pin.write_text(f"https://github.com/Chumaniac/Chumaniac/tree/{revision}/projects/{name}\n{tree}\n",
                       encoding="utf-8")


if __name__ == "__main__":
    main()
