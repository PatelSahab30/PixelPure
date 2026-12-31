import csv
from collections import Counter
from pathlib import Path
from statistics import mean

rows=list(csv.DictReader((Path(__file__).parent/'kodak.csv').open()))
assert len(rows)==1008
for kind in ('Gaussian','Impulse'):
    print(kind)
    for method in ('Input','Mean','Median','Gaussian','Bilateral','Neural','Adaptive'):
        subset=[r for r in rows if r['model']==kind and r['method']==method]
        assert len(subset)==72
        if method=='Input':
            print(Counter(r['detected'] for r in subset))
        print(method,*(round(mean(float(r[k]) for r in subset),4)
                       for k in ('psnr_db','ssim','edge')))
