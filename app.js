const $ = id => document.getElementById(id)
let w=840, h=420, source=Pure.scene(w,h), selected='Median', results=[], timer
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
  $('scores').replaceChildren()
  for (const {name,stats,ms} of results) {
    const btn=document.createElement('button')
    btn.setAttribute('aria-pressed',name===selected)
    const value=stats ? (isFinite(stats.psnr)?stats.psnr.toFixed(2)+' dB':'∞ dB') : ms.toFixed(1)+' ms'
    btn.innerHTML=name+'<span>'+value+'</span><small>'+(stats?'SSIM '+stats.ssim.toFixed(4):'Filter time')+'</small>'
    btn.onclick=()=>{selected=name;show();$('scores').children[results.findIndex(r=>r.name===name)].focus({preventScroll:true})}
    $('scores').append(btn)
  }
}

function run() {
  const [type,level,seed,k]=options()
  const input=direct()?source:Pure.corrupt(source,type,level,seed)
  results=['Input',...Pure.methods].map(name=>{
    const start=performance.now()
    const pixels=name==='Input'?input:Pure.filter(input,w,h,name,k)
    const ms=performance.now()-start
    return {name,pixels,ms,stats:direct()?null:Pure.metrics(source,pixels,w,h)}
  })
  $('info').textContent=w+' × '+h+' px'
  $('note').textContent=direct()?'No clean reference. Times are single browser runs. Select a card to preview.':
    'Select a card to preview. Higher PSNR (dB) and SSIM indicate a closer match to the original.'
  $('csv').disabled=$('save').disabled=false
  show()
}

function queue() {
  clearTimeout(timer)
  $('sim').disabled=$('baseline').disabled=direct()
  if (direct()) $('baseline').value='input'
  const gaussian=$('type').value==='Gaussian'
  $('unit').textContent=gaussian?'Standard deviation':'Density'
  $('amount').textContent=$('level').value+(gaussian?' σ':'%')
  $('csv').disabled=$('save').disabled=true
  if (!$('seed').validity.valid || !$('seed').value) {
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
  $('level').value=12; $('seed').value=42; selected='Median'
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
  const rows=results.map(({name,ms,stats})=>[w,h,...options(),name,ms,stats?.mse,stats?.psnr,stats?.ssim].join(','))
  download(new Blob(['width,height,model,level,seed,kernel,method,ms,mse,psnr_db,ssim\n'+rows.join('\n')],{type:'text/csv'}),'pixelpure.csv')
}
$('reset').click()
