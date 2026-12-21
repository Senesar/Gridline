"""One-time import from the original Gridline-15 release and source trees."""
from pathlib import Path
import json,sys,base64
src=Path(sys.argv[1]);out=Path('public/data')
def write(rel,b):
 f=out/rel;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
grids={};heights=[]
for name,v in json.load(open(src/'tiles/b2')):
 i,z,x,y=name.split('-');write(f'preview/{i}/{x}-{y}.jpg',base64.b64decode(v,validate=True))
for line in open(src/'terrain.js'):
 if not line[0].isdigit():continue
 i,row=line.split(':',1);n,step,lo,hi,b=json.loads(row.strip().rstrip(','))
 grids[i]=[n,step,lo,hi];write(f'grid/{i}.bin',base64.b64decode(b,validate=True))
for i,m in enumerate(json.load(open('src/catalog.json'))[1]):
 f=src/'Terrain/heightmaps'/(m[2].split('/')[-1].lower()+'.js')
 if f.exists():
  write(f'height/{i}.png',base64.b64decode(f.read_text().split("'")[1],validate=True));heights.append(i)
write('manifest.json',json.dumps(dict(grids=grids,heights=heights)).encode())
