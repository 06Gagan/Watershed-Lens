let splitJob=null,splitData=null,useAngle=false;
function stopSplit(){
 splitJob?.terminate();splitJob=null;splitData=null;
}
function showSplit(keepTiles=false){
 if(!dem||!el('splitLab').open)return;
 const i=selectedPixel,p=useAngle?'dinf':Number(el('splitPower').value),z=conditioned?flood.filled:dem.values;
 const grid=el('splitGrid'),out=el('splitResult'),balance=el('splitBalance');
 if(!keepTiles)grid.replaceChildren();
 balance.textContent='';
 el('splitCaption').textContent=(conditioned?'Filled':'Original')+' heights · Select an arrow to follow a share. The main map stays in D8.';
 const note=el('facetNote');
 note.hidden=true;
 if(!dem.valid[i]){out.textContent='NoData. Select a valid pixel.';return}
 const {shares,targets,best,angle,flags,tied}=TerrainGrid.split(dem.width,dem.height,z,dem.valid,i,p);
 const arrows=['↑','↗','→','↘','↓','↙','←','↖'],names=['North','Northeast','East','Southeast','South','Southwest','West','Northwest'];
 if(useAngle&&angle!==null){
  note.hidden=false;
  const diagonal=shares.findIndex((s,k)=>s>0&&k%2===1),side=shares.findIndex((s,k)=>s>0&&k%2===0);
  note.textContent='D∞ · '+(angle*180/Math.PI).toFixed(1)+'° counterclockwise from east. ';
  if(side>=0&&diagonal>=0){
   const part=shares[diagonal];
   note.textContent+='From '+names[side].toLowerCase()+' toward '+names[diagonal].toLowerCase()+
    ', '+(part*45).toFixed(1)+'° ÷ 45° ≈ '+(part*100).toFixed(1)+'% to '+names[diagonal].toLowerCase()+'.';
  }else note.textContent+='Aligned with one neighbor. All flow goes '+names[Math.max(side,diagonal)].toLowerCase()+'.';
  if(flags)note.textContent+=' Incomplete neighborhood. Only available slopes were compared.';
  if(tied)note.textContent+=' Equal steepest slopes. Lens prefers a tied D8 edge, then uses clockwise order from north.';
 }
 if(!keepTiles)for(const k of [7,0,1,6,-1,2,5,4,3]){
  const j=targets[k],tile=document.createElement(shares[k]>0?'button':'span');
  if(k===-1){
   tile.className='source';
   if(angle===null)tile.textContent=best<0?'Stop':'Start';
   else{
    tile.innerHTML='<svg viewBox="-24 -24 48 48" aria-hidden="true"><circle r="21" stroke="#83bfb2" fill="none"/><path d="M-15 0 H16 M8 -7 L16 0 L8 7" stroke="white" stroke-width="3" fill="none" stroke-linecap="round"/></svg>';
    tile.firstChild.style.transform='rotate('+(-angle)+'rad)';
   }
  }else if(shares[k]>0){
   const label=shares[k]<.0005?'<0.1%':(shares[k]*100).toFixed(1)+'%';
   tile.style.setProperty('--share',shares[k]*100+'%');
   tile.classList.toggle('winner',best===k);
   tile.setAttribute('aria-label',names[k]+' '+label+(best===k?' · D8 choice':''));
   const arrow=document.createElement('b');arrow.textContent=arrows[k]+(best===k?' D8':'');
   tile.append(arrow,label);
   tile.onclick=()=>{selectPixel(j,true);el('splitLab').querySelector('summary').focus({preventScroll:true})};
  }else tile.textContent=k===best?arrows[k]+' D8 only':'—';
  grid.append(tile);
 }
 const local=best<0?'No lower neighbor. Both models stop here.':'D8 sends 100% '+names[best].toLowerCase()+'.';
 if(splitData){
  const f=splitData,fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:3});
  out.textContent=local+' Contributing area in cell equivalents · D8 '+fmt(f.strict[i])+(useAngle?' · D∞ ':' · MFD ')+fmt(f.counts[i])+
   (f.boundary[i]?'. Area may be incomplete near an upstream edge or gap.':'');
  balance.textContent='Whole grid · '+fmt(f.cells)+' input units · '+fmt(f.total)+' units at '+fmt(f.stops)+' stops.';
  return;
 }
 out.textContent=local+' Computing contributing areas…';
 if(splitJob)return;
 function failed(){stopSplit();out.textContent=local+' Could not compute areas. Reopen to retry.'}
 try{
  const job=splitJob=launchRouting({...dem,values:z},null,false,p);
  job.onmessage=e=>{
   if(job!==splitJob)return;
   job.terminate();splitJob=null;splitData=e.data;showSplit(true);
  };
  job.onerror=job.onmessageerror=()=>{if(job===splitJob)failed()};
 }catch{failed()}
}
el('splitLab').ontoggle=()=>{stopSplit();showSplit()};
el('splitPower').onchange=()=>{stopSplit();showSplit()};
for(const id of ['useMfd','useDinf'])el(id).onclick=()=>{
 useAngle=id==='useDinf';
 pressed('useMfd',!useAngle);pressed('useDinf',useAngle);
 el('powerLabel').hidden=useAngle;
 stopSplit();showSplit();
};
