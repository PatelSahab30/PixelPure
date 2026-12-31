const P=require('../engine'), D=require('../dsp')
const fs=require('node:fs'),path=require('node:path')
const lines=['image,model,level,seed,detected,sigma,spike_pct,method,psnr_db,ssim,edge']
const fmt=x=>x.toFixed(6)
for(let i=1;i<=24;i++) {
  const name='kodim'+String(i).padStart(2,'0')
  const a=new Uint8Array(fs.readFileSync(path.join(process.argv[2],name+'.rgb')))
  for(const [type,level] of [['Gaussian',25],['Impulse',10]]) for(const seed of [7,42,91]) {
    const input=P.corrupt(a,type,level,seed)
    const {rows,info}=D.evaluate(input,192,192,3,a)
    for(const {name:method,stats:s} of rows)
      lines.push([name,type,level,seed,info.kind,fmt(info.sigma),fmt(info.density),method,
        fmt(s.psnr),fmt(s.ssim),fmt(s.edge)].join(','))
  }
}
fs.writeFileSync(path.join(__dirname,'kodak.csv'),lines.join('\n')+'\n')
