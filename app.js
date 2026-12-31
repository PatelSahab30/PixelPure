const $ = id => document.getElementById(id)
let w=840, h=420, source=Pure.scene(w,h), selected='Adaptive', results=[], timer
const direct=()=>$('mode').value==='direct'
const options=()=>[direct()?'Direct':$('type').value,+$('level').value,+$('seed').value,+$('kernel').value]

function draw(id, pixels) {
  const c=$(id), ctx=c.getContext('2d')
  c.width=w; c.height=h
  const image=ctx.createImageData(w,h)
  for (let i=0,p=0;i<pixels.length;i+=3,p+=4) {
    image.data[p]=pixels[i]; image.data[p+1]=pixels[i+1]
    image.data[p+2]=pixels[i+2]; image.data[p+3]=255
  }
  ctx.putImageData(image,0,0)
}

function show() {
  if (!results.length) return
  const clean=$('baseline').value==='clean'
  draw('before',clean?source:results[0].pixels)
  draw('after',results.find(r=>r.name===selected).pixels)
  $('left').textContent=clean?'Original':direct()?'Input':'Noisy'
  $('right').textContent=selected
  plotSpectra()
  $('scores').replaceChildren()
  for (const {name,stats,ms} of results) {
    const btn=document.createElement('button')
    btn.setAttribute('aria-pressed',name===selected)
    const value=stats ? (isFinite(stats.psnr)?stats.psnr.toFixed(2)+' dB':'∞ dB') : ms.toFixed(1)+' ms'
    btn.innerHTML=name+'<span>'+value+'</span><small>'+(stats?'SSIM '+stats.ssim.toFixed(4)+'<br>Edge '+stats.edge.toFixed(3):'Filter time')+'</small>'
    btn.onclick=()=>{selected=name;show();$('scores').children[results.findIndex(r=>r.name===name)].focus({preventScroll:true})}
    $('scores').append(btn)
  }
}

let worker,info
function plotSpectra() {
  const a=results[0],b=results.find(r=>r.name===selected)
  let max=0
  for(const r of [a,b]) for(const value of r.fft.bins) max=Math.max(max,value)
  for(const [id,row] of [['A',a],['B',b]]) {
    const c=$('freq'+id),ctx=c.getContext('2d'),{n,bins,ratio}=row.fft
    c.width=c.height=n
    const img=ctx.createImageData(n,n)
    for(let i=0;i<bins.length;i++) {
      const t=(bins[i]/(max||1))**2
      img.data[i*4]=12+228*t*t
      img.data[i*4+1]=30+225*t
      img.data[i*4+2]=45+125*t
      img.data[i*4+3]=255
    }
    ctx.putImageData(img,0,0)
    $('label'+id).textContent=row.name+' · '+ratio.toFixed(2)+'% high'
    c.setAttribute('aria-label',$('label'+id).textContent)
  }
  $('fftNote').textContent=a.fft.n+' × '+a.fft.n+' center crop · Hann window · luminance'
}

function run() {
  const [type,level,seed,k]=options()
  const payload={source,w,h,k,type,level,seed}
  function display(data) {
    results=data.rows; info=data.info
    $('kind').textContent=info.kind
    $('sigma').textContent=info.sigma.toFixed(1)
    $('density').textContent=info.density.toFixed(2)+'%'
    $('strategy').textContent=info.kind==='Impulse'?'Selective median':info.kind==='Gaussian-like'?'Neural residual':'Keep input'
    $('info').textContent=w+' × '+h+' px'
    $('note').textContent=direct()?'No clean reference. Single-run filter times exclude detection and FFT.':
      'Select a card. Higher PSNR, SSIM and Sobel edge similarity indicate closer agreement with the original.'
    $('stage').style.opacity=document.querySelector('.frequency').style.opacity='1'
    $('csv').disabled=$('save').disabled=false
    show()
  }
  try {
    const url=workerURL()
    const active=worker=new Worker(url)
    URL.revokeObjectURL(url)
    active.onmessage=e=>{
      if(worker!==active) return
      active.terminate(); worker=null
      display(e.data)
    }
    active.onerror=()=>{
      if(worker!==active) return
      active.terminate(); worker=null
      display(compute(payload))
    }
    active.postMessage(payload)
  } catch { display(compute(payload)) }
}

function queue() {
  clearTimeout(timer)
  if(worker) worker.terminate()
  worker=null
  results=[]
  $('scores').replaceChildren()
  $('kind').textContent='Analysing…'
  for(const id of ['density','strategy','sigma']) $(id).textContent='—'
  $('stage').style.opacity='.55'
  document.querySelector('.frequency').style.opacity='.55'
  $('sim').disabled=$('baseline').disabled=direct()
  if (direct()) $('baseline').value='input'
  const gaussian=$('type').value==='Gaussian'
  $('unit').textContent=gaussian?'Standard deviation':'Density'
  $('amount').textContent=$('level').value+(gaussian?' σ':'%')
  $('csv').disabled=$('save').disabled=true
  if (!direct() && (!$('seed').validity.valid || !$('seed').value)) {
    $('info').textContent='Enter a whole seed from 0 to 4294967295'
    return
  }
  $('info').textContent='Processing…'
  timer=setTimeout(run,130)
}
for (const id of ['mode','type','level','kernel','seed']) $(id).oninput=queue
$('split').oninput=()=>$('stage').style.setProperty('--cut',$('split').value+'%')
$('baseline').onchange=show
$('reset').onclick=()=>{
  for (const id of ['mode','type','kernel','baseline']) $(id).selectedIndex=0
  $('level').value=12; $('seed').value=42; selected='Adaptive'
  $('split').value=48; $('split').oninput(); queue()
}
$('demo').onclick=()=>{
  w=840; h=420; source=Pure.scene(w,h); $('name').textContent='Sunset ridge'
  $('reset').click()
}
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if (!file) return
  e.target.value=''
  try {
    if (!['image/png','image/jpeg','image/webp'].includes(file.type)|| file.size>20*1024*1024)
      throw Error('Unsupported file')
    const img=await createImageBitmap(file)
    const ratio=Math.min(1,960/img.width,720/img.height)
    const canvas=document.createElement('canvas')
    canvas.width=Math.round(img.width*ratio); canvas.height=Math.round(img.height*ratio)
    if (Math.min(canvas.width,canvas.height)<7) {img.close();throw Error('Too small')}
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='white'; ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height); img.close()
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data
    w=canvas.width; h=canvas.height
    source=new Uint8Array(w*h*3)
    for (let i=0,j=0;i<data.length;i++) if (i%4!==3) source[j++]=data[i]
    $('name').textContent='Local image'
    queue()
  } catch {
    alert('Choose a valid PNG, JPEG or WebP up to 20 MiB and at least 7 pixels per side after resizing.')
  }
}
function download(blob,filename) {
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob); link.download=filename; link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
$('save').onclick=()=>$('after').toBlob(blob=>download(blob,'pixelpure-'+selected+'.png'))
$('csv').onclick=()=>{
  const rows=results.map(({name,ms,stats,fft})=>[w,h,...options(),name,ms,stats?.mse,stats?.psnr,stats?.ssim,
    stats?.edge,fft.ratio,info.kind,info.sigma,info.density].join(','))
  download(new Blob(['width,height,model,level,seed,kernel,method,ms,mse,psnr_db,ssim,edge,hf_pct,detected,haar_sigma,spike_pct\n'+rows.join('\n')],{type:'text/csv'}),'pixelpure.csv')
}
$('reset').click()
