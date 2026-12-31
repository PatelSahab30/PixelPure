const test=require('node:test')
const assert=require('node:assert/strict')
const P=require('../engine')
const a=P.scene(17,13)
test('exact impulse count including right and bottom boundaries',()=>{
  const flat=new Uint8Array(300).fill(80)
  const noisy=P.corrupt(flat,'Impulse',2,0)
  assert.equal(noisy.filter(v=>v!==80).length,6)
  assert.equal(P.corrupt(flat,'Impulse',100,4).includes(80),false)
  assert.equal(flat.every(v=>v===80),true)
})
for(const type of ['Impulse','Gaussian']) test(type+' is repeatable and zero strength is identity',()=>{
  assert.deepEqual(P.corrupt(a,type,0,5),a)
  assert.deepEqual(P.corrupt(a,type,20,3),P.corrupt(a,type,20,3))
  assert.notDeepEqual(P.corrupt(a,type,20,3),P.corrupt(a,type,20,4))
})
test('DC preserved for all kernels, including edges',()=>{
  const flat=new Uint8Array(9*9*3).fill(134)
  for (const m of P.methods) for(const k of [3,5,7])
    assert.deepEqual(P.filter(flat,9,9,m,k),flat)
})
test('median removes isolated impulse and mean replicates corner',()=>{
  const image=new Uint8Array(75)
  image[0]=90
  assert.equal(P.filter(image,5,5,'Mean',3)[0],40)
  assert.equal(P.filter(image,5,5,'Median',3)[0],0)
})
test('identical and constant images have known metrics',()=>{
  const zero=new Uint8Array(147),white=zero.map(()=>255)
  assert.equal(P.metrics(a,a,17,13).psnr,Infinity)
  assert.ok(Math.abs(P.metrics(a,a,17,13).ssim-1)<1e-10)
  const m=P.metrics(zero,white,7,7)
  assert.equal(m.psnr,0)
  assert.ok(Math.abs(m.ssim-1/10001)<1e-10)
})
test('running SSIM agrees with independent two-pass window calculation',()=>{
  const b=P.corrupt(a,'Gaussian',21,4)
  let total=0,count=0
  const sum=v=>v.reduce((x,y)=>x+y,0)
  for(let y=0;y<=6;y++) for(let x=0;x<=10;x++) for(let c=0;c<3;c++){
    const patch=img=>Array.from({length:49},(_,i)=>img[((y+Math.floor(i/7))*17+x+i%7)*3+c])
    const u=patch(a),v=patch(b),m=sum(u)/49,n=sum(v)/49
    const covariance=sum(u.map((z,i)=>(z-m)*(v[i]-n)))/48
    const variance=sum(u.map((z,i)=>(z-m)**2+(v[i]-n)**2))/48
    total+=(2*m*n+6.5025)/(m*m+n*n+6.5025)*(2*covariance+58.5225)/(variance+58.5225)
    count++
  }
  assert.ok(Math.abs(P.metrics(a,b,17,13).ssim-total/count)<1e-10)
})
test('invalid dimensions and kernel are rejected',()=>{
  assert.throws(()=>P.metrics(a,a,6,13))
  assert.throws(()=>P.filter(a,17,13,'Mean',4))
})
