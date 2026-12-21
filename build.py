"""Build from the same application files for HTTPS and file://."""
from pathlib import Path
import json,hashlib,sys,base64
src=Path('src');public=Path('public');data=public/'data'
page=(src/'page.html').read_text()
chunks=['engine','assets','overlays','scene','coverage','menu','ui','share','sight']
catalog='const [profiles,maps]='+ (src/'catalog.json').read_text()+';'
meta=json.loads((data/'manifest.json').read_text())
# Keep optional pack sizes in source so deployments without detail files can estimate downloads.
sizes_path=Path('web/sizes.json')
sizes=json.loads(sizes_path.read_text()) if sizes_path.exists() else {}
for file in sorted(data.rglob('*')):
 if file.is_file() and file.suffix in ('.jpg','.png','.bin'):
  sizes[file.relative_to(public).as_posix()]=file.stat().st_size
sizes_path.write_text(json.dumps(sizes,sort_keys=True,indent=1)+'\n')
# Pack-free deployments use immutable upstream JPEGs, without Netlify tile requests.
netlify='--netlify' in sys.argv
packed=not netlify and (data/'detail').is_dir()
if netlify:
 public=Path('dist')
 public.mkdir(exist_ok=True)
 if (public/'data').exists():raise SystemExit('Remove stale dist/data before deployment')
 meta['assetRoot']='https://raw.githubusercontent.com/Senesar/Gridline/b168211c2b778a4be8d356efa8b596cf37630238/public/'
if packed:meta['sizes']=sizes
else:meta['tileRoot']='https://raw.githubusercontent.com/ArmaMapTiles/ArmaMapsTiles/d4a6c30469b308b5be6e9bfff8dc2fdc804ca28f/'
if netlify:
 meta['mirror']='https://cdn.jsdelivr.net/gh/Senesar/Gridline@65440398dce5637f72c8f09d5b69c3c22ba82181/public/'
 meta['terrainHashes']={f.relative_to(Path('public')).as_posix():hashlib.sha256(f.read_bytes()).hexdigest() for sub in ('grid','height') for f in (data/sub).glob('*') if f.is_file()}
if '--offline' in sys.argv:
 grids={k:v+[base64.b64encode((data/f'grid/{k}.bin').read_bytes()).decode()] for k,v in meta['grids'].items()}
 previews={f.parent.name+'-2-'+f.stem:base64.b64encode(f.read_bytes()).decode() for f in (data/'preview').glob('*/*.jpg')}
 html=page
 for k in chunks:html=html.replace('/*'+k.upper()+'*/',(src/(k+'.js')).read_text())
 Path('Gridline-24.html').write_text(html.replace('/*CATALOG*/','const hosted=null,terrainData='+json.dumps(grids)+',tiles='+json.dumps(previews)+';'+catalog))
scripts=['catalog','load']+chunks+['sync','rooms']+(['storage'] if packed else [])
for name in scripts:
 if name=='catalog':body='const hosted='+json.dumps(meta)+',terrainData=hosted.grids;\n'+catalog
 else:body=(Path('src' if name in chunks else 'web')/(name+'.js')).read_text()
 (public/(name+'.js')).write_text(body)
html=page.split('<script>')[0]+''.join('<script defer src="'+x+'.js"></script>\n' for x in scripts)+'</html>'
html=html.replace("script-src 'unsafe-inline' file: 'self'","script-src 'self'").replace("connect-src 'none'","connect-src 'self'").replace('● Offline','Local scene')
html=html.replace('Keep Maps and Terrain beside the HTML file.','Open needed areas online first. Browser storage may evict cached map files.').replace('JPEG backgrounds load automatically. Original elevation PNGs can be installed using Terrain/Get-Terrain.cmd once while online.', 'Map imagery and available terrain load on demand.')
if netlify:html=html.replace("connect-src 'self'", "connect-src 'self' https://raw.githubusercontent.com https://cdn.jsdelivr.net").replace('img-src data:', 'img-src https://cdn.jsdelivr.net data:')
room=Path('web/room.html').read_text()
if not packed:
 room=room.split('<dialog id="cacheDialog"')[0]
 html=html.replace("img-src ", "img-src https://raw.githubusercontent.com ")
 (public/'storage.js').unlink(missing_ok=True)
buttons=('<button id=cacheOpen>Offline maps</button>' if packed else '')+'<button id=roomOpen>Sessions</button>'
html=html.replace('<button id=help>',buttons+'<button id=help>').replace('<dialog id=guide ',room+'<dialog id=guide ')
(public/'index.html').write_text(html)
shell=['index.html']+[x+'.js' for x in scripts]
h=hashlib.sha256()
for name in shell:h.update((public/name).read_bytes())
h.update(Path('web/sw.js').read_bytes())
h.update(b'gridline-assets-v1')
(public/'sw.js').write_text('const BUILD="'+h.hexdigest()[:16]+'",SHELL='+json.dumps(shell)+',ROOTS='+json.dumps([meta[k] for k in ['assetRoot','tileRoot','mirror'] if k in meta])+';\n'+Path('web/sw.js').read_text())
