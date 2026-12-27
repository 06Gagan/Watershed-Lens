const senseButtons=Array.from(el('senseChoices').children);
function stopSense(){
 clearTimeout(senseTimer);senseJob?.terminate();senseJob=null;senseData=null;senseTarget=-1;
 el('senseReport').hidden=true;
}
function senseLocation(i){
 return 'row '+(Math.floor(i/dem.width)+1)+', column '+(i%dem.width+1);
}
function requestSense(){
 if(!dem||!el('senseLab').open||senseTarget===selectedPixel)return;
 stopSense();
 const target=senseTarget=selectedPixel,status=el('senseStatus');
 el('senseDemo').hidden=!sampleGrid||conditioned;
 const label=(conditioned?'Filled':'Original')+' heights · target '+senseLocation(target);
 if(!dem.valid[target]){status.textContent='NoData. Choose a valid target on the main map.';return}
 status.textContent=label+' · Calculating upstream shares…';
 function fail(){stopSense();status.textContent='Comparison failed. Reopen to retry.'}
 senseTimer=setTimeout(()=>{
  try{
   const job=senseJob=launchRouting(conditioned?{...dem,values:flood.filled}:dem,null,false,0,target);
   job.onerror=job.onmessageerror=()=>{if(senseJob===job)fail()};
   job.onmessage=e=>{
    if(senseJob!==job)return;
    job.terminate();senseJob=null;
    const f=senseData=e.data;
    f.label=label;f.full={x:f.x,y:f.y,w:f.w,h:f.h};
    pressed('senseZoom',false);el('senseZoom').hidden=Math.max(f.w,f.h)<=21;
    el('senseReport').hidden=false;configureSense(true);
   };
  }catch{fail()}
 },120);
}
function configureSense(resetSource=false){
 pressed('byPower',!byMethod);pressed('byMethod',byMethod);
 el('sensePower').hidden=!byMethod;
 const f=senseData;if(!f)return;
 const power=el('methodPower'),k=power.selectedIndex;
 f.indices=byMethod?[3,4,k]:[0,1,2];
 f.labels=byMethod?['D8','D∞','MFD p='+power.value]:['p = 1','p = 2','p = 4'];
 f.example=f.examples[byMethod?k+1:0];
 if(resetSource)senseSource=f.example;
 el('senseMax').hidden=f.example===f.target;
 const areas=f.indices.map(j=>f.totals[j]*dem.size*dem.size);
 const unit=Math.max(...areas)>=100000?'km²':'m²';
 const fmt=x=>(x/(unit==='km²'?1e6:1)).toLocaleString('en-US',{maximumSignificantDigits:4})+' '+unit;
 senseButtons.forEach((b,j)=>{
  b.querySelector('span').textContent=f.labels[j];
  b.querySelector('strong').textContent=fmt(areas[j]);
 });
 const spread=Math.max(...areas)-Math.min(...areas);
 el('senseRange').textContent=spread<=1e-12*Math.max(...areas)?
  (byMethod?'Same effective area for all three methods.':'Same effective area at all three powers.'):
  'Effective area varies by '+fmt(spread)+' from lowest to highest.';
 drawSense();
}
function drawSense(){
 const f=senseData;if(!f)return;
 el('shareStatus').textContent='';
 const all=[f.one,f.two,f.four,f.d8,f.dinf],index=f.indices[senseMode];
 const maps=f.indices.map(j=>all[j]),canvas=el('senseMap');
 const reach=f.reaches[index];
 el('senseStatus').textContent=f.label+' · '+reach.toLocaleString('en-US')+' reachable '+(reach===1?'cell':'cells')+
  ' including the target.'+(f.warnings[index]?' Area may be incomplete at an upstream edge or gap.':'');
 el('senseReadout').textContent=f.labels[senseMode]+' · Contributions add up to '+f.totals[index].toLocaleString('en-US',{maximumFractionDigits:3})+
  (f.totals[index]===1?' cell equivalent.':' cell equivalents.')+' Each cell covers '+(dem.size*dem.size).toLocaleString('en-US',{maximumSignificantDigits:6})+' m².';
 senseButtons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===senseMode)));
 showGauges();
 const scale=Math.min(100,Math.max(1,Math.floor(800/Math.max(f.w,f.h))));
 canvas.width=f.w*scale;canvas.height=f.h*scale;
 canvas.style.width=Math.min(100,100*f.w/f.h)+'%';
 const ctx=canvas.getContext('2d');
 if(f.layer!==index){
  const layer=document.createElement('canvas');layer.width=f.w;layer.height=f.h;
  const g=layer.getContext('2d'),img=g.createImageData(f.w,f.h);
  for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){
   const i=(y+f.y)*dem.width+x+f.x,s=maps[senseMode][i],t=Math.sqrt(s);
   img.data.set(!dem.valid[i]?[164,164,164,255]:!s?[244,241,226,255]:
    [169-162*t,230-151*t,216-138*t,255],4*(y*f.w+x));
  }
  g.putImageData(img,0,0);f.image=layer;f.layer=index;
 }
 ctx.imageSmoothingEnabled=false;ctx.drawImage(f.image,0,0,canvas.width,canvas.height);
 const X=i=>(i%dem.width-f.x+.5)*scale,Y=i=>(Math.floor(i/dem.width)-f.y+.5)*scale;
 const r=Math.max(4,Math.max(canvas.width,canvas.height)/75);
 for(const halo of [true,false]){
  const x=X(f.target),y=Y(f.target);
  ctx.lineWidth=r*(halo ? .65 : .32);ctx.strokeStyle=halo?'white':'#111';
  ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x+r,y);ctx.moveTo(x,y-r);ctx.lineTo(x,y+r);ctx.stroke();
  ctx.strokeStyle=halo?'white':'#bd4704';ctx.beginPath();ctx.arc(X(senseSource),Y(senseSource),1.35*r,0,2*Math.PI);ctx.stroke();
 }
 const share=s=>s>0&&s<.0005?'<0.1%':(100*s).toFixed(1)+'%';
 el('senseSource').textContent='Source '+senseLocation(senseSource)+' · '+(dem.valid[senseSource]?
  maps.map((map,k)=>f.labels[k]+' gives '+share(map[senseSource])).join(' · '):'NoData');
}
el('byPower').onclick=()=>{byMethod=false;senseMode=el('methodPower').selectedIndex;configureSense()};
el('byMethod').onclick=()=>{byMethod=true;senseMode=1;configureSense()};
el('methodPower').onchange=()=>{senseMode=2;configureSense()};
el('senseLab').ontoggle=()=>{pinnedGauge=null;stopSense();requestSense()};
el('senseDemo').onclick=()=>selectPixel(192*256+198,true);
function inSenseView(i){
 const f=senseData,x=i%dem.width,y=Math.floor(i/dem.width);
 return x>=f.x&&x<f.x+f.w&&y>=f.y&&y<f.y+f.h;
}
function zoomSense(close){
 const f=senseData;
 Object.assign(f,f.full);
 if(close){
  f.w=Math.min(21,f.w);f.h=Math.min(21,f.h);
  f.x=Math.max(f.x,Math.min(f.full.x+f.full.w-f.w,f.target%dem.width-10));
  f.y=Math.max(f.y,Math.min(f.full.y+f.full.h-f.h,Math.floor(f.target/dem.width)-10));
  if(!inSenseView(senseSource))senseSource=f.target;
 }
 pressed('senseZoom',close);f.layer=-1;drawSense();
}
el('senseZoom').onclick=()=>zoomSense(el('senseZoom').getAttribute('aria-pressed')!=='true');
el('senseMax').onclick=()=>{
 senseSource=senseData.example;
 if(inSenseView(senseSource))drawSense();else zoomSense(false);
};
senseButtons.forEach((b,k)=>b.onclick=()=>{senseMode=k;drawSense()});
el('senseMap').onclick=e=>{
 const f=senseData,box=e.currentTarget.getBoundingClientRect();
 const x=Math.min(f.w-1,Math.floor((e.clientX-box.left)*f.w/box.width));
 const y=Math.min(f.h-1,Math.floor((e.clientY-box.top)*f.h/box.height));
 senseSource=(f.y+y)*dem.width+f.x+x;drawSense();
};
el('senseMap').onkeydown=e=>{
 const f=senseData,d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}[e.key];
 if(!d||!f)return;
 e.preventDefault();e.stopPropagation();
 const x=senseSource%dem.width+d[0],y=Math.floor(senseSource/dem.width)+d[1];
 if(x>=f.x&&x<f.x+f.w&&y>=f.y&&y<f.y+f.h){senseSource=y*dem.width+x;drawSense()}
};
