function createDSP(P, layers) {
  const extreme=(a,i)=> (a[i]===0 || a[i]===255) && a[i]===a[i+1] && a[i]===a[i+2]
  function detect(a,w,h) {
    // Median absolute diagonal Haar detail on green, ignoring flat saturated regions.
    const hist=new Uint32Array(511)
    let spikes=0, samples=0
    for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++) {
      const i=3*(y*w+x), s=3*w
      if(extreme(a,i)) {
        let different=0
        for(const j of [i-3,i+3,i-s,i+s,i-s-3,i-s+3,i+s-3,i+s+3])
          if(Math.abs(a[j+1]-a[i+1])>24) different++
        if(different>=5) spikes++
      }
      const j=i+1
      hist[Math.abs(a[j]-a[j+3]-a[j+s]+a[j+s+3])]++
      samples++
    }
    let m=0, count=hist[0]
    while(count<samples/2) count+=hist[++m]
    const density=100*spikes/samples, sigma=m/(2*.67449)
    const kind=density>=.5?'Impulse':sigma>=2?'Gaussian-like':'Low detail noise'
    return {kind,density,sigma}
  }

  function neural(src,w,h,info) {
    const output=new Uint8Array(src.length), patch=new Uint8Array(9)
    const buffers=[6,16,8,1].map(n=>new Float64Array(n))
    const f=buffers[0], impulse=info.kind==='Impulse'
    f[3]=impulse?0:Math.min(50,info.sigma)/64
    f[4]=Number(impulse)
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) for(let c=0;c<3;c++) {
      const i=(y*w+x)*3+c
      let sum=0,sq=0,n=0
      for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
        const j=Math.min(h-1,Math.max(0,y+dy))*w+Math.min(w-1,Math.max(0,x+dx))
        const v=src[j*3+c]
        patch[n++]=v; sum+=v; sq+=v*v
      }
      const mean=sum/9
      f[0]=(src[i]-mean)/64
      f[1]=(patch.sort()[4]-mean)/64
      f[2]=Math.sqrt(Math.max(0,sq/9-mean*mean))/64
      f[5]=(mean-128)/64
      for(let l=0;l<layers.length;l++) {
        const {w:matrix,b}=layers[l], prev=buffers[l]
        for(let j=0;j<b.length;j++) {
          let v=b[j]
          for(let t=0;t<prev.length;t++) v+=prev[t]*matrix[j][t]
          buffers[l+1][j]=l===2?v:Math.max(0,v)
        }
      }
      output[i]=Math.min(255,Math.max(0,Math.round(mean+64*buffers[3][0])))
    }
    return output
  }

  function adaptive(input,median,nn,info) {
    if(info.kind==='Gaussian-like') return nn.slice()
    const out=input.slice()
    if(info.kind==='Impulse') {
      for(let i=0;i<out.length;i+=3) if(extreme(input,i))
        for(let c=0;c<3;c++) out[i+c]=median[i+c]
    }
    return out
  }

  function luma(a) {
    const v=new Float32Array(a.length/3)
    for(let i=0;i<v.length;i++) v[i]=.299*a[3*i]+.587*a[3*i+1]+.114*a[3*i+2]
    return v
  }

  function edges(a,w,h) {
    const v=luma(a), g=new Float32Array(v.length)
    for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++) {
      const i=y*w+x
      const dx=v[i-w+1]+2*v[i+1]+v[i+w+1]-v[i-w-1]-2*v[i-1]-v[i+w-1]
      const dy=v[i+w-1]+2*v[i+w]+v[i+w+1]-v[i-w-1]-2*v[i-w]-v[i-w+1]
      g[i]=Math.hypot(dx,dy)
    }
    return g
  }

  function edgeScore(ref,test) {
    let common=0,total=0
    for(let i=0;i<ref.length;i++) {
      common+=2*ref[i]*test[i]
      total+=ref[i]**2+test[i]**2
    }
    return total?common/total:1
  }

  function evaluate(input,w,h,k,reference) {
    const info=detect(input,w,h), ref=reference && edges(reference,w,h)
    const rows=[]
    for(const name of ['Input',...P.methods,'Neural','Adaptive']) {
      const start=performance.now()
      let pixels
      if(name==='Input') pixels=input
      else if(name==='Neural') pixels=neural(input,w,h,info)
      else if(name==='Adaptive') pixels=adaptive(input,rows[2].pixels,rows[5].pixels,info)
      else pixels=P.filter(input,w,h,name,k)
      let ms=performance.now()-start
      if(name==='Adaptive') ms+=info.kind==='Impulse'?rows[2].ms:info.kind==='Gaussian-like'?rows[5].ms:0
      const stats=reference?{...P.metrics(reference,pixels,w,h),edge:edgeScore(ref,edges(pixels,w,h))}:null
      rows.push({name,pixels,ms,stats})
    }
    return {rows,info}
  }
  return {detect,neural,adaptive,edges,edgeScore,evaluate,luma}
}
if(typeof module!=='undefined') module.exports=createDSP(require('./engine'),require('./weights'))
