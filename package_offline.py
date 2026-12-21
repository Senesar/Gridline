"""Package the standalone app and verify the archive before replacing an older ZIP."""
import base64
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

data = Path('public/data')
maps = json.loads(Path('src/catalog.json').read_text())[1]
manifest = json.loads((data/'manifest.json').read_text())
html = Path('Gridline-24.html')
archive = Path('Gridline-24-Offline.zip')
version = json.loads(Path('package.json').read_text())['version']
instructions = f"""Gridline {version} for Arma Reforger

1. Extract the entire ZIP to a writable folder.
2. Open {html.name} in a current browser. The filename is retained for compatibility.
3. Keep Terrain beside the HTML file. Add your existing Maps folder here for high-resolution JPEGs.
4. Use Share map to back up a scene before moving or replacing the folder.

The HTML includes overview imagery and fallback grids. Terrain adds PNG elevation where available.
Live rooms require the hosted app. Browser storage alone is not a backup.
"""
def digest(stream):
    result = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024*1024), b''):
        result.update(chunk)
    return result.hexdigest()

with TemporaryDirectory(dir=archive.parent) as temp:
    candidate = Path(temp)/archive.name
    with html.open('rb') as stream:
        expected = {html.name: digest(stream)}
    with ZipFile(candidate, 'w', ZIP_DEFLATED, compresslevel=3) as out:
        out.write(html)
        def add(name, content):
            if name.casefold() in {x.casefold() for x in expected}:
                raise ValueError('Duplicate filename '+name)
            expected[name] = hashlib.sha256(content).hexdigest()
            out.writestr(name, content)
        add('README.txt', instructions.encode())
        for i in manifest['heights']:
            name = Path(maps[i][2]).name.lower()
            png = (data/f'height/{i}.png').read_bytes()
            if not png.startswith(b'\x89PNG\r\n\x1a\n'):
                raise ValueError('Invalid PNG '+name)
            add('Terrain/heightmaps/'+name+'.js', b"document.currentScript.pngData='"+base64.b64encode(png)+b"';")
        checks = ''.join(f'{sha}  {name}\n' for name, sha in expected.items())
        add('SHA256SUMS', checks.encode())
    with ZipFile(candidate) as check:
        if check.namelist()!=list(expected):
            raise ValueError('Unexpected archive contents')
        for name, sha in expected.items():
            with check.open(name) as stream:
                if digest(stream)!=sha:
                    raise ValueError('Verification failed for '+name)
    candidate.replace(archive)
print('Verified', len(expected), 'offline files for', version)
