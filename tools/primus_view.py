"""Build a standalone shaded Primus inspection view without episode files."""
import gzip
import html
import io
import json
from pathlib import Path

from .build import DIST, data_url, module, read
from .site import IMPORT, resolve_import


def module_map(entry):
    files = {}
    pending = [entry]
    while pending:
        name = pending.pop()
        if 'b5/' + name in files:
            continue
        files['b5/' + name] = module(name)
        for match in IMPORT.finditer(read(name)):
            pending.append(resolve_import(name, match[3]))
    return files


def build():
    from .assets.battle import centauri
    from .assets.primus import export

    files = module_map('src/battle/nightHulls.js')
    files.update(module_map('src/battle/nightEffects.js'))
    model = io.BytesIO()
    centauri(model)
    packed = gzip.compress(model.getvalue(), compresslevel=7, mtime=0)
    text = Path(__file__).with_name('primus.html').read_text(encoding='utf-8')
    text = text.replace('<!-- IMPORTS -->', json.dumps({'imports': files}))
    text = text.replace('<!-- MODEL -->', data_url(packed, 'application/octet-stream'))
    text = text.replace('<!-- THREE -->', html.escape(read('vendor/three/LICENSE.txt')))
    out = DIST / 'local'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'Primus.html').write_text(text, encoding='utf-8', newline='\n')
    export(out / 'Primus.glb')
    print('Inspection view and geometry written to', out)


if __name__ == '__main__':
    build()
