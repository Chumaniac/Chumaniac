"""Check the two shared Swift files. All consumers keep ordinary files for offline builds."""
from argparse import ArgumentParser
from difflib import unified_diff
from pathlib import Path
import sys

PROJECTS = Path(__file__).resolve().parents[1] / 'projects'
SOURCE = PROJECTS / 'inkwise-app/desktop'
PUBLIC = [PROJECTS / app / 'desktop' for app in ('haptic-bridge-app', 'marine-fisheries-app')]
SHARED = ('LocalWebServer.swift', 'tests/ServerTests.swift')


def read_desktop(folder, name):
    path = folder.parent.resolve() / folder.name / name
    if (path.resolve() != path or not path.is_file() or path.stat().st_nlink != 1
            or path.stat().st_size > 256 * 1024):
        raise ValueError(f'Expected a regular desktop source file: {path}')
    return path.read_bytes()


def desktop_patch(folder):
    """Emit a reviewable Git patch for one desktop. Do not write in the consumer."""
    lines = []
    for name in SHARED:
        old = read_desktop(folder, name).decode()
        new = read_desktop(SOURCE, name).decode()
        if old == new:
            continue
        if not old.endswith('\n') or not new.endswith('\n'):
            raise ValueError(f'Review newline changes manually: {name}')
        lines.extend(unified_diff(old.splitlines(True), new.splitlines(True),
                                  'a/desktop/' + name, 'b/desktop/' + name))
    return ''.join(lines).encode()


def check_desktops(destinations):
    drift = []
    for name in SHARED:
        expected = read_desktop(SOURCE, name)
        for folder in destinations:
            try:
                if read_desktop(folder, name) == expected:
                    continue
            except (OSError, ValueError):
                pass
            drift.append(folder / name)
    return drift


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('desktop', type=Path, nargs='*')
    parser.add_argument('--patch', type=Path, metavar='DESKTOP', help='print a patch for one offline desktop')
    args = parser.parse_args()
    if args.patch:
        if args.desktop:
            parser.error('Use only --patch DESKTOP to prepare one patch')
        try:
            sys.stdout.buffer.write(desktop_patch(args.patch))
        except (OSError, ValueError) as exc:
            parser.error(str(exc))
        raise SystemExit(0)
    mismatches = check_desktops([*PUBLIC, *args.desktop])
    for path in mismatches:
        print('Review shared desktop source:', path)
    raise SystemExit(1 if mismatches else 0)
