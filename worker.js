// Build a local worker from the same pure functions exercised in Node tests.
// A Blob keeps the extracted ZIP usable on file:// without a localhost server.
function compute({source,w,h,k,type,level,seed}) {
  const P=createPure(), D=createDSP(P,Weights)
  const input=type==='Direct'?source:P.corrupt(source,type,level,seed)
  const data=D.evaluate(input,w,h,k,type==='Direct'?null:source)
  for(const row of data.rows) row.fft=spectrum(row.pixels,w,h)
  return data
}

function workerURL() {
  const code=[createPure,createDSP,fft,spectrum,compute].map(fn=>fn.toString()).join('\n')
  const handler=`
    onmessage=event=>{
      const data=compute(event.data)
      postMessage(data,data.rows.flatMap(r=>[r.pixels.buffer,r.fft.bins.buffer]))
    }`
  const script='const Weights='+JSON.stringify(Weights)+';\n'+code+'\n'+handler
  return URL.createObjectURL(new Blob([script],{type:'text/javascript'}))
}
