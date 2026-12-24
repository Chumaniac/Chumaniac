"""Publish only the browser assets, using the same input directories as portable builds."""
import json
from pathlib import Path
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
SPECS = json.loads((HERE.parent / 'portable/versions.json').read_text())
EXTENSIONS = {'.html', '.css', '.js', '.json', '.svg', '.png', '.webp', '.woff2', '.txt', '.md'}


def add_assistant(site, task):
    """Keep the optional network client out of stand-alone and desktop builds."""
    target = site / 'assistant'
    target.mkdir()
    for name in ('launch.js', 'launch.css', 'panel.html', 'panel.js', 'panel.css', 'request.mjs'):
        source = HERE / 'assistant' / name
        if source.is_symlink() or not source.is_file() or source.stat().st_size > 128 * 1024:
            raise ValueError(f'Invalid assistant asset: {name}')
        shutil.copyfile(source, target / name)
    page = site / 'index.html'
    markup = page.read_text(encoding='utf-8')
    if markup.count('</head>') != 1:
        raise ValueError(f'Expected one document head in {page}')
    resources = ('<link rel="stylesheet" href="./assistant/launch.css">\n'
                 f'<script defer src="./assistant/launch.js" data-assistant="{task}"></script>\n')
    page.write_text(markup.replace('</head>', resources + '</head>'), encoding='utf-8')


def stage(output):
    sites = {name: spec[2] for name, spec in SPECS.items() if spec[1] == 'workspace'}
    sites['chumanic-blog'] = 'site'
    sites['fieldnotes'] = '.'
    output.mkdir(parents=True)
    downloads = subprocess.check_output(['node', HERE / 'downloads.mjs'])
    markup = (HERE / 'index.html').read_text(encoding='utf-8')
    slot = '<script id="download-data" type="application/json">'
    if markup.count(slot + '</script>') != 1:
        raise ValueError('Expected one empty download catalog in the portfolio')
    # Keep JSON text inert, even if an edition name contains a closing script tag.
    catalog = downloads.decode('utf-8').strip().replace('<', r'\u003c')
    (output / 'index.html').write_text(markup.replace(slot, slot + catalog), encoding='utf-8')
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
        if project == 'inkwise-app':
            add_assistant(output / project, 'essay')
        elif project == 'ordarc-experience-shell':
            add_assistant(output / project, 'chart')
        print('Staged', project, relative)


if __name__ == '__main__':
    stage(Path(sys.argv[1]))
