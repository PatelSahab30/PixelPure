// In-place radix-2 FFT. Strides allow row and column passes on the same grid.
function fft(re,im,start,n,stride) {
  for(let i=1,j=0;i<n;i++) {
    let bit=n>>1
    while(j&bit){j^=bit;bit>>=1}
    j^=bit
    if(i<j) {
      const a=start+i*stride,b=start+j*stride
      ;[re[a],re[b]]=[re[b],re[a]]
      ;[im[a],im[b]]=[im[b],im[a]]
    }
  }
  for(let size=2;size<=n;size*=2) for(let k=0;k<size/2;k++) {
    const t=-2*Math.PI*k/size, c=Math.cos(t), s=Math.sin(t)
    for(let i=k;i<n;i+=size) {
      const a=start+i*stride,b=a+size/2*stride
      const r=c*re[b]-s*im[b],v=c*im[b]+s*re[b]
      re[b]=re[a]-r; im[b]=im[a]-v
      re[a]+=r; im[a]+=v
    }
  }
}

function spectrum(pixels,w,h) {
  const n=2**Math.floor(Math.log2(Math.min(256,w,h)))
  const re=new Float64Array(n*n), im=new Float64Array(n*n)
  const x0=Math.floor((w-n)/2),y0=Math.floor((h-n)/2)
  let mean=0
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const p=((y+y0)*w+x+x0)*3
    mean+=(re[y*n+x]=.299*pixels[p]+.587*pixels[p+1]+.114*pixels[p+2])
  }
  const window=Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(n-1)))
  for(let y=0;y<n;y++) for(let x=0;x<n;x++)
    re[y*n+x]=(re[y*n+x]-mean/(n*n))*window[y]*window[x]*((x+y)%2?-1:1)
  for(let i=0;i<n;i++) fft(re,im,i*n,n,1)
  for(let i=0;i<n;i++) fft(re,im,i,n,n)
  let high=0,total=0
  const bins=new Float32Array(n*n)
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const i=y*n+x,p=re[i]**2+im[i]**2
    if((x-n/2)**2+(y-n/2)**2>=(n/4)**2) high+=p
    total+=p
    bins[i]=Math.log1p(Math.sqrt(p))
  }
  return {n,bins,ratio:total>1e-12?100*high/total:0}
}
if(typeof module!=='undefined') module.exports={fft,spectrum}
