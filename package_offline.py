"""Build a file:// archive from the checked-in terrain and standalone HTML."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import base64,json
maps=json.loads(Path('src/catalog.json').read_text())[1]
data=Path('public/data')
html=Path('Gridline-24.html')
with ZipFile('Gridline-24-Offline.zip','w',ZIP_DEFLATED,compresslevel=3) as out:
 out.write(html)
 out.writestr('README.txt','Extract the entire archive before opening Gridline-24.html. Keep Terrain beside the HTML. The overview maps and terrain work offline. For full-resolution local imagery, keep your existing Maps folder alongside them. Live rooms require the hosted application.\n')
 for i in json.loads((data/'manifest.json').read_text())['heights']:
  name=maps[i][2].split('/')[-1].lower()
  encoded=base64.b64encode((data/f'height/{i}.png').read_bytes())
  out.writestr('Terrain/heightmaps/'+name+'.js',b"document.currentScript.pngData='"+encoded+b"';")
with ZipFile('Gridline-24-Offline.zip') as check:
 assert check.testzip() is None
 assert len(check.namelist())==len(set(check.namelist()))
