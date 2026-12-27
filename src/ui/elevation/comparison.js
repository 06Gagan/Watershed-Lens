const biasButtons=Array.from(el('biasMethods').children);
let biasIndex=0;
function drawBias(){
 const angle=Number(el('biasAngle').value),moves=Number(el('biasSteps').value);
 const trial=TerrainGrid.directionTrial(el('biasShape').value,angle,moves,Number(el('biasPower').value));
 const run=trial.runs[biasIndex],canvas=el('biasCanvas'),ctx=canvas.getContext('2d');
 const size=canvas.width/trial.width,mid=canvas.width/2;
 el('biasDegrees').textContent=angle+'°';el('biasCount').textContent=moves;
 const fmt=n=>(Math.abs(n)<.005?0:n).toFixed(2);
 biasButtons.forEach((button,k)=>{
  button.setAttribute('aria-pressed',String(k===biasIndex));
  button.querySelector('strong').textContent=fmt(trial.runs[k].angle)+'°';
 });
 ctx.fillStyle='#d7ddd5';ctx.fillRect(0,0,canvas.width,canvas.height);
 run.mass.forEach((part,i)=>{
  const t=part**.35;
  ctx.fillStyle='rgb('+(249-236*t)+','+(248-172*t)+','+(239-167*t)+')';
  ctx.fillRect((i%trial.width)*size,Math.floor(i/trial.width)*size,size-1,size-1);
 });
 ctx.save();ctx.translate(mid,mid);
 ctx.strokeStyle='#984212';ctx.lineWidth=5;ctx.setLineDash([11,9]);
 const length=mid/Math.max(trial.east,trial.north);
 ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(length*trial.east,-length*trial.north);ctx.stroke();
 ctx.setLineDash([]);ctx.strokeStyle='#123957';ctx.lineWidth=4;
 ctx.beginPath();for(const pt of run.path)ctx.lineTo(size*pt.x,-size*pt.y);
 ctx.stroke();
 for(const pt of [run.path[0],run.path[moves]]){
  ctx.beginPath();ctx.arc(size*pt.x,-size*pt.y,9,0,Math.PI*2);
  ctx.fillStyle=pt===run.path[0]?'white':'#f4b04d';ctx.fill();ctx.stroke();
 }
 ctx.restore();
 const side=Math.abs(run.offset)<.005?'':run.offset>0?' left':' right';
 el('biasStats').textContent=['D8','D∞','MFD'][biasIndex]+' · Offset '+fmt(Math.abs(run.offset))+side+
  ' · Spread '+fmt(run.spread)+' (cell widths).';
}
el('biasLab').ontoggle=()=>{if(el('biasLab').open)drawBias()};
for(const id of ['biasShape','biasPower','biasAngle','biasSteps'])el(id).oninput=drawBias;
biasButtons.forEach((b,k)=>b.onclick=()=>{biasIndex=k;drawBias()});
function launchRouting(g,anchor=null,flats=false,power=0,target=-1){
 // Copy only the inputs so transfer leaves the interactive elevation map intact.
 const compare=target>=0;
 const fn=compare?TerrainGrid.sensitivity:power?TerrainGrid.fractional:anchor===null?TerrainGrid.route:TerrainGrid.priorityFlood;
 const source=(power||compare?'const split='+TerrainGrid.split.toString()+';':'')+
  (compare?'const fractional='+TerrainGrid.fractional.toString()+';':'')+
  'const compute='+fn.toString()+'; onmessage=({data:g})=>{'+
  'const start=performance.now();const result=compute(g.width,g.height,g.values,g.valid,'+
  (compare?'g.target,fractional,split':power?'g.power,split':'g.anchor===null?g.flats:g.size,g.anchor')+');'+
  'postMessage({...result,elapsed:performance.now()-start},Object.values(result).filter(ArrayBuffer.isView).map(v=>v.buffer));};';
 const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
 let worker;
 try{worker=new Worker(url)}finally{URL.revokeObjectURL(url)}
 try{
  const values=g.values.slice(),valid=g.valid.slice();
  worker.postMessage({values,valid,width:g.width,height:g.height,size:g.size,anchor,flats,power,target},[values.buffer,valid.buffer]);
  return worker;
 }catch(error){worker.terminate();throw error}
}
let senseJob=null,senseData=null,senseTimer,senseTarget=-1,senseMode=0,senseSource=0,byMethod=false;
let pinnedGauge=null;
function nextGauge(){
 const z=conditioned?flood.filled:dem.values;
 const {best,targets}=TerrainGrid.split(dem.width,dem.height,z,dem.valid,senseData.target,'d8');
 return best<0?-1:targets[best];
}
function showGauges(){
 const f=senseData;if(!f||!el('gaugePair').open)return;
 const k=f.indices[senseMode],label=f.labels[senseMode],a=pinnedGauge;
 const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:3});
 el('gaugeNext').disabled=nextGauge()<0;
 el('gaugeClear').hidden=!a;
 el('gaugePin').disabled=a?.target===f.target;
 el('gaugePin').textContent=a?'Replace A':'Pin A';
 el('gaugeMass').textContent=label+' · '+fmt(f.cells)+' units in · '+fmt(f.terminalTotals[k])+
  ' units across '+fmt(f.stops)+' final stops. Balance verified within one part per billion.';
 el('gaugeHint').textContent=a?'A · '+senseLocation(a.target)+(f.target===a.target?
  '. Choose a different pixel for B.':' · B · '+senseLocation(f.target)):
  (el('gaugeNext').disabled?'This pixel has no lower neighbor. Pin it and select another pixel.':'');
 el('gaugeResult').hidden=!a||f.target===a.target;
 if(el('gaugeResult').hidden)return;
 const {first,second,ab,ba,shared,combined,warning}=TerrainGrid.gaugeBalance(a,f,k);
 const percent=100*Math.max(ab,ba);
 const share=percent<.001?'<0.001%':fmt(percent)+'%';
 el('gaugeLink').textContent=label+' · '+(percent>0?(ab?'A → B':'B → A')+' · '+share+
  ' of the upstream reading reaches the other point.':'Neither point sends flow to the other.')+
  ' Values in cell equivalents.';
 const parts=[Math.max(0,first-shared),shared,Math.max(0,second-shared)];
 const partName=['A only','Both','B only'];
 el('gaugeParts').textContent=parts.map((value,i)=>{
  el('gaugeBar').children[i].style.width=value/combined*100+'%';
  return partName[i]+' '+(value>0&&value<.0005?'<0.001':fmt(value));
 }).join(' · ');
 el('gaugeFirst').textContent=fmt(first);
 el('gaugeSecond').textContent=fmt(second);
 el('gaugeShared').textContent=shared>0&&shared<.0005?'<0.001':fmt(shared);
 el('gaugeCombined').textContent=fmt(combined);
 el('gaugeArea').textContent='Effective area reaching either point ≈ '+
  (combined*dem.size*dem.size/1e6).toLocaleString('en-US',{maximumSignificantDigits:5})+' km².'+
  (warning?' Upstream land may be missing at an edge or gap.':'');
}
el('gaugePair').ontoggle=showGauges;
el('gaugePin').onclick=()=>{pinnedGauge=senseData;showGauges()};
el('gaugeClear').onclick=()=>{pinnedGauge=null;showGauges()};
el('gaugeNext').onclick=()=>{
 const next=nextGauge();if(next<0)return;
 pinnedGauge=senseData;selectPixel(next,true);
};
