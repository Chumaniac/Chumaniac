"""Publish only the browser assets, using the same input directories as portable builds."""
import json
from pathlib import Path
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
SPECS = json.loads((HERE.parent / 'portable/versions.json').read_text())
EXTENSIONS = {'.html', '.css', '.js', '.json', '.svg', '.png', '.webp', '.woff2', '.txt', '.md'}


def stage(output):
    sites = {name: spec[2] for name, spec in SPECS.items() if spec[1] == 'workspace'}
    sites['chumanic-blog'] = 'site'
    output.mkdir(parents=True)
    for asset in ('index.html', 'covers.svg'):
        shutil.copyfile(HERE / asset, output / asset)
    downloads = subprocess.check_output(['node', HERE / 'downloads.mjs'])
    (output / 'downloads.json').write_bytes(downloads)
    for project, relative in sites.items():
        source = HERE / project / relative
        if not (source / 'index.html').is_file() or source.resolve() != source or not source.is_relative_to(HERE):
            raise ValueError(f'Invalid public directory for {project}')
        for item in source.rglob('*'):
            if item.is_symlink() or item.name.startswith('.') or not (item.is_dir() or
                (item.is_file() and item.suffix in EXTENSIONS and item.stat().st_size <= 2**21)):
                raise ValueError(f'Unexpected public asset: {item}')
        shutil.copytree(source, output / project)
        print('Staged', project, relative)


if __name__ == '__main__':
    stage(Path(sys.argv[1]))
