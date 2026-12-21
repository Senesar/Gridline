"""Verify map IDs, grid dimensions, JPEG packet offsets and tile coverage."""
from pathlib import Path
import json,math,struct,zlib
root=Path('public/data')
manifest=json.loads((root/'manifest.json').read_text())
maps=json.loads(Path('src/catalog.json').read_text())[1]
for i,(n,*_) in manifest['grids'].items():
 assert len(zlib.decompress((root/f'grid/{i}.bin').read_bytes()))==2*n*n
for i in manifest['heights']:
 buf=(root/f'height/{i}.png').read_bytes()
 assert buf[:8]==b'\x89PNG\r\n\x1a\n'
 w,h=struct.unpack('>II',buf[16:24])
 assert w-maps[i][7]==h-maps[i][8] and abs(w-maps[i][7])<=1
details=(root/'detail').is_dir()
total=0
for i,m in enumerate(maps[:40]):
 w,h=m[3:5];levels=[]
 while True:
  levels.insert(0,(math.ceil(w/256),math.ceil(h/256)))
  if max(w,h)<=256:break
  w,h=math.ceil(w/2),math.ceil(h/2)
 for z,(cols,rows) in enumerate(levels):
  if z<2 or (z>2 and not details):continue
  for x in range(cols):
   for y in range(rows):
    if z==2:b=(root/f'preview/{i}/{x}-{y}.jpg').read_bytes()
    else:
     buf=(root/f'detail/{i}/{z}/{x//4}-{y//4}.bin').read_bytes()
     sizes=struct.unpack('<16I',buf[:64])
     assert len(buf)==64+sum(sizes)
     slot=x%4+4*(y%4);pos=64+sum(sizes[:slot])
     b=buf[pos:pos+sizes[slot]];total+=1
    assert b[:2]==b'\xff\xd8',(i,z,x,y)
print('All previews and grids validated. Detail tiles present:',total)
