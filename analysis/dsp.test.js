const test=require('node:test')
const assert=require('node:assert/strict')
const D=require('../dsp'),P=require('../engine')
const {fft,spectrum}=require('../spectrum')
const flat=new Uint8Array(64*64*3).fill(128)
test('FFT matches direct DFT of a non-symmetric vector',()=>{
  const input=[3,0,-5,9,2,4,12,3],re=input.slice(),im=Array(8).fill(0)
  fft(re,im,0,8,1)
  for(let k=0;k<8;k++) for(const [a,fn] of [[re,Math.cos],[im,Math.sin]]) {
    const ref=input.reduce((s,x,i)=>s+x*fn(-2*Math.PI*k*i/8),0)
    assert.ok(Math.abs(ref-a[k])<1e-9)
  }
})
test('2D FFT separates low and high horizontal and vertical frequencies',()=>{
  for(const frequency of [3,24]) for(const axis of [0,1]) {
    const wave=flat.map((_,i)=>128+100*Math.sin(2*Math.PI*frequency*Math.floor(i/(axis?192:3))/64))
    const {ratio}=spectrum(wave,64,64)
    assert.ok(frequency===3?ratio<1:ratio>99)
  }
  assert.equal(spectrum(flat,64,64).ratio,0)
})
test('blind estimates respond to the pixels',()=>{
  const g=D.detect(P.corrupt(flat,'Gaussian',25,17),64,64)
  assert.equal(g.kind,'Gaussian-like')
  assert.ok(Math.abs(g.sigma-25)<3)
  assert.equal(D.detect(P.corrupt(flat,'Impulse',10,17),64,64).kind,'Impulse')
})
test('adaptive suppresses spikes and preserves other pixels',()=>{
  const input=P.corrupt(flat,'Impulse',10,42)
  const {rows}=D.evaluate(input,64,64,3,flat)
  assert.ok(rows[6].stats.psnr>rows[0].stats.psnr)
  for(let i=0;i<input.length;i++) if(input[i]===128) assert.equal(rows[6].pixels[i],128)
})
test('neural inference improves noisy smooth image and agrees with adaptive branch',()=>{
  const {rows}=D.evaluate(P.corrupt(flat,'Gaussian',25,7),64,64,3,flat)
  assert.ok(rows[5].stats.psnr>rows[0].stats.psnr+3)
  assert.deepEqual(rows[6].pixels,rows[5].pixels)
})
test('direct mode has no reference scores and leaves a flat input unchanged',()=>{
  const {rows}=D.evaluate(flat,64,64,3,null)
  assert.ok(rows.every(r=>r.stats===null))
  assert.deepEqual(rows[6].pixels,flat)
})
test('Sobel similarity handles zero maps and penalizes lost edges',()=>{
  const a=D.edges(flat,64,64),b=D.edges(P.scene(64,64),64,64)
  assert.equal(D.edgeScore(a,a),1)
  assert.equal(D.edgeScore(b,b),1)
  assert.equal(D.edgeScore(a,b),0)
})
