// Packed 8-bit RGB throughout. The browser and benchmark run the same functions.
function createPure() {
  const byte = x => Math.min(255, Math.max(0, Math.round(x)))
  const methods = ['Mean', 'Median', 'Gaussian', 'Bilateral']

  function random(seed) {
    let state = seed >>> 0
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0
      return (state + 0.5) / 4294967296
    }
  }

  function corrupt(src, type, level, seed) {
    const out = src.slice(), rng = random(seed)
    if (type === 'Impulse') {
      const n = src.length / 3
      const ids = Uint32Array.from({length:n}, (_,i) => i)
      // Partial Fisher-Yates shuffle. Each selected location occurs exactly once.
      for (let i=0; i<Math.round(n*level/100); i++) {
        const j = i + Math.floor(rng()*(n-i))
        const p = ids[j]*3
        ids[j] = ids[i]
        out.fill(i%2 ? 0 : 255, p, p+3)
      }
    } else if (type === 'Gaussian') {
      for (let i=0; i<src.length; i+=2) {
        const r = level*Math.sqrt(-2*Math.log(rng())), a = 2*Math.PI*rng()
        out[i] = byte(src[i]+r*Math.cos(a))
        if (i+1<src.length) out[i+1] = byte(src[i+1]+r*Math.sin(a))
      }
    } else throw new Error('Unknown noise')
    return out
  }

  function filter(src,w,h,method,k) {
    if (src.length!==w*h*3 || !methods.includes(method) || ![3,5,7].includes(k))
      throw new Error('Invalid filter arguments')
    const r = k>>1, out = new Uint8Array(src.length)
    const spatial = [], range = Float64Array.from({length:3*255*255+1},
      (_,d) => Math.exp(-d/(2*55*55)))
    const bins = Array.from({length:3},()=>new Uint8Array(k*k))
    for (let y=-r;y<=r;y++) for (let x=-r;x<=r;x++)
      spatial.push(Math.exp(-(x*x+y*y)/(2*(k/3)**2)))
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const i = (y*w+x)*3
      let R=0,G=0,B=0,sum=0,n=0
      for (let dy=-r;dy<=r;dy++) {
        const row = Math.min(h-1,Math.max(0,y+dy))*w
        for (let dx=-r;dx<=r;dx++,n++) {
          const j = (row+Math.min(w-1,Math.max(0,x+dx)))*3
          if (method==='Median') {
            for (let c=0;c<3;c++) bins[c][n]=src[j+c]
            continue
          }
          let wt = method==='Mean' ? 1 : spatial[n]
          if (method==='Bilateral') {
            const d = (src[i]-src[j])**2+(src[i+1]-src[j+1])**2+(src[i+2]-src[j+2])**2
            wt *= range[d]
          }
          R+=wt*src[j]; G+=wt*src[j+1]; B+=wt*src[j+2]; sum+=wt
        }
      }
      if (method==='Median') {
        for (let c=0;c<3;c++) out[i+c]=bins[c].sort()[n>>1]
      } else {
        out[i]=byte(R/sum); out[i+1]=byte(G/sum); out[i+2]=byte(B/sum)
      }
    }
    return out
  }

  function metrics(a,b,w,h) {
    if (w<7 || h<7 || a.length!==w*h*3 || b.length!==a.length)
      throw new Error('Expected matching RGB images at least 7 by 7')
    let error=0, score=0
    // Running column sums for valid 7x7 windows, using O(width) memory.
    const cols = new Float64Array(w*5)
    for (let c=0;c<3;c++) {
      cols.fill(0)
      for (let y=0;y<h;y++) {
        let sx=0,sy=0,xx=0,yy=0,xy=0
        for (let x=0;x<w;x++) {
          const i=(y*w+x)*3+c, j=i-21*w, p=x*5
          const u=a[i],v=b[i],s=y<7?0:a[j],t=y<7?0:b[j]
          error+=(u-v)**2
          cols[p]+=u-s; cols[p+1]+=v-t
          cols[p+2]+=u*u-s*s; cols[p+3]+=v*v-t*t; cols[p+4]+=u*v-s*t
          sx+=cols[p]; sy+=cols[p+1]; xx+=cols[p+2]; yy+=cols[p+3]; xy+=cols[p+4]
          if (x>=7) {
            sx-=cols[p-35]; sy-=cols[p-34]; xx-=cols[p-33]; yy-=cols[p-32]; xy-=cols[p-31]
          }
          if (x<6 || y<6) continue
          const m=sx/49,n=sy/49
          const cov=(xy-sx*n)/48, variance=(xx+yy-sx*m-sy*n)/48
          score+=(2*m*n+6.5025)*(2*cov+58.5225)/((m*m+n*n+6.5025)*(variance+58.5225))
        }
      }
    }
    const mse=error/a.length
    return {mse, psnr:10*Math.log10(65025/mse), ssim:score/(3*(w-6)*(h-6))}
  }

  // Procedural test target with smooth ramps, oblique edges and narrow reflections.
  function scene(w,h) {
    const rgb=new Uint8Array(w*h*3), rng=random(77)
    const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const u=x/w,v=y/h, d=Math.hypot((u-.62)*w/h,v-.37)
      let color=mix([59,52,118],[255,144,107],Math.min(1,v*1.9))
      color=mix(color,[255,202,108],Math.exp(-d*4))
      if (d<.215) color=[255,233,154]
      if (v<.27 && rng()<.001) color=[255,250,222]
      for (let j=0;j<4;j++) {
        const ridge=.31+j*.093+.22*Math.sin(u*3.9-.55+j*.21)
          +.048*Math.sin(16*u+2*j)+.021*Math.sin(38*u+j)+.008*Math.cos(122*u)
        if (v>ridge) color=[[178,92,122],[112,62,119],[54,47,94],[22,33,62]][j]
      }
      if (v>.68) {
        const f=(v-.68)/.32
        const ripple=Math.sin(Math.floor(y/2)*342.47)
        const glow=Math.exp(-Math.abs(u-.62+.04*ripple)*(16-f*5))
        color=mix([37,40,82],[255,132,99],(.32+.68*glow)*(1-.52*f))
        if (Math.sin(40*u+43*ripple)>.55 && glow>.34 && y%3===0) color=[255,206,134]
        if (v>.69+Math.min(u,1-u)*1.1+.025*Math.sin(30*u)) color=[14,26,50]
      }
      rgb.set(color.map(byte),3*(y*w+x))
    }
    return rgb
  }
  return {methods,corrupt,filter,metrics,scene}
}
const Pure=createPure()
if (typeof module!=='undefined') module.exports=Pure
