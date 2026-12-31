"""Prepare native 192x192 center crops in a private cache and run the JS engine."""
import hashlib
from pathlib import Path
import subprocess
import sys
from urllib.request import urlretrieve
from PIL import Image

here = Path(__file__).resolve().parent
cache = Path(sys.argv[1]).resolve()
cache.mkdir(parents=True, exist_ok=True)
manifest = []
for i in range(1, 25):
    name = f'kodim{i:02d}'
    path = cache / (name+'.png')
    if not path.exists():
        urlretrieve('https://r0k.us/graphics/kodak/kodak/'+path.name, path)
    with Image.open(path) as image:
        assert sorted(image.size) == [512, 768]
        x, y = (v//2-96 for v in image.size)
        data = image.convert('RGB').crop((x,y,x+192,y+192)).tobytes()
    manifest.append(hashlib.sha256(data).hexdigest()+'  '+name)
    (cache/(name+'.rgb')).write_bytes(data)
hashes = here/'crops.sha256'
if hashes.exists():
    assert hashes.read_text().splitlines() == manifest, 'Unexpected crop data'
else:
    hashes.write_text('\n'.join(manifest)+'\n')
subprocess.run(['node', str(here/'kodak.js'), str(cache)], check=True)
