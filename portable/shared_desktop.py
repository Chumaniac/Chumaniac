"""Check the two shared Swift files. All consumers keep ordinary files for offline builds."""
from argparse import ArgumentParser
from pathlib import Path

PROJECTS = Path(__file__).resolve().parents[1] / 'projects'
SOURCE = PROJECTS / 'inkwise-app/desktop'
PUBLIC = [PROJECTS / app / 'desktop' for app in ('haptic-bridge-app', 'marine-fisheries-app')]
SHARED = ('LocalWebServer.swift', 'tests/ServerTests.swift')


def check_desktops(destinations):
    drift = []
    for name in SHARED:
        expected = (SOURCE / name).read_bytes()
        for folder in destinations:
            path = folder / name
            if (path.is_symlink() or not path.is_file() or path.stat().st_size != len(expected)
                    or path.read_bytes() != expected):
                drift.append(path)
    return drift


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('desktop', type=Path, nargs='*')
    mismatches = check_desktops([*PUBLIC, *parser.parse_args().desktop])
    for path in mismatches:
        print('Review shared desktop source:', path)
    raise SystemExit(1 if mismatches else 0)
