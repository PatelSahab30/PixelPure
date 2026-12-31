const fs=require('node:fs')
const P=require('../engine')
function benchmark(src,w,h) {
  const records=['model,level,seed,kernel,method,psnr_db,ssim']
  for (const [model,level] of [['Impulse',2],['Gaussian',36]]) {
    for (const seed of [1,7,42,91,123]) {
      const noisy=P.corrupt(src,model,level,seed)
      for (const name of ['Input',...P.methods]) {
        const result=name==='Input'?noisy:P.filter(noisy,w,h,name,3)
        const {psnr,ssim}=P.metrics(src,result,w,h)
        records.push([model,level,seed,3,name,psnr.toFixed(6),ssim.toFixed(6)].join(','))
      }
    }
  }
  return records.join('\n')+'\n'
}
if (require.main===module) {
  const csv=benchmark(P.scene(320,160),320,160)
  const path=__dirname+'/results.csv'
  if (process.argv.includes('--check')) {
    require('node:assert/strict').equal(csv,fs.readFileSync(path,'utf8').replaceAll('\r',''))
  } else fs.writeFileSync(path,csv)
}
module.exports=benchmark
