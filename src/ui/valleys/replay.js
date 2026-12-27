function syncReferences(){
 for(const i of ids){
  const input=el('ref'+i),fact=analysisCase.facts.find(f=>f.source===i);
  input.parentElement.hidden=!fact;
  if(input.value!==(fact?.reference??''))input.value=fact?.reference??'';
 }
}
function hideReport(){
 el('previewReport').hidden=true;
 el('previewReport').textContent='';
}
function caseStatus(message,warn=false){
 el('caseStatus').textContent=message;
 el('caseStatus').classList.toggle('warn',warn);
}
function currentSnapshot(){
 const cell=Number(el('cell').value);
 return LensCase.capture(analysisCase,{
  tab:view,layer:analysisLayer,labels:el('labels').checked,cell,step:traceView.step,
  depth:lessonLens.analysis,scan:lessonLens.cell===cell?lessonLens.step:0,
  inspector:el('inspection').open
 },el('caseNotes').value);
}
function downloadCase(name,type,text){
 const url=URL.createObjectURL(new Blob([text],{type}));
 const a=document.createElement('a');
 a.href=url;a.download=name;
 document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function withSnapshot(action){
 try{action(currentSnapshot())}catch(error){caseStatus(error.message,true)}
}
el('caseNotes').oninput=hideReport;
el('saveCase').onclick=()=>withSnapshot(s=>{
 downloadCase('watershed-'+address(s.analysis.pin)+'.json','application/json',JSON.stringify(s,null,2));
});
el('saveTable').onclick=()=>withSnapshot(s=>{
 downloadCase('candidates-'+address(s.analysis.pin)+'.csv','text/csv;charset=utf-8',LensCase.csv(s));
});
el('seeReport').onclick=()=>withSnapshot(s=>{
 el('previewReport').textContent=LensCase.report(s);
 el('previewReport').hidden=false;
});
el('printCase').onclick=()=>withSnapshot(s=>{
 el('printReport').textContent='Watershed Lens · Investigation report\n\n'+LensCase.report(s);
 document.body.classList.add('printing');
 window.print();
});
window.addEventListener('afterprint',()=>{
 document.body.classList.remove('printing');el('printReport').textContent='';
});
let pending=null, readId=0;
function clearPending(){
 readId++;pending=null;el('pendingCase').hidden=true;
 el('pendingText').textContent='';el('readCase').value='';
}
el('cancelCase').onclick=()=>{clearPending();caseStatus('Import cancelled. Current analysis unchanged.')};
el('readCase').onchange=async()=>{
 const file=el('readCase').files[0];
 clearPending();
 if(!file)return;
 const token=readId;
 caseStatus('Checking the case…');
 try{
  if(file.size>LensCase.maxBytes)throw new Error('Case exceeds 64 KiB.');
  const text=await file.text();
  if(token!==readId)return;
  const {current,changes,previousEngine}=LensCase.replay(text);
  const warnings=[];
  if(previousEngine!==LensCase.engine)warnings.push('Engine changed from '+previousEngine+' to '+LensCase.engine+'.');
  if(changes.length)warnings.push('Recalculated results differ for '+changes.join(', ')+'.');
  const message=warnings.length?warnings.join(' ')+' Only recalculated results will be used.':'Saved results match the new calculation.';
  pending={current,message,warn:!!warnings.length};
  caseStatus(message,pending.warn);
  el('pendingText').textContent='Twin Valleys · reported '+address(current.analysis.pin)+' · '+
   current.results.fits.length+' possible gauges. Replacing analysis also replaces notes and sources. Save any work you want to keep first.';
  el('pendingCase').hidden=false;
 }catch(error){
  if(token===readId)caseStatus('Cannot open case. '+error.message+' Current analysis unchanged.',true);
 }
};
el('applyCase').onclick=()=>{
 if(!pending)return;
 const {current,message,warn}=pending;
 const {analysis,view:v,notes}=current;
 clearPending();
 analysisCase=Object.freeze(analysis);
 lastSweep=undefined;
 traceView.step=v.step;
 analysisLayer=el('layer').value=v.layer;
 el('labels').checked=v.labels;
 el('cell').value=String(v.cell);
 moveFocus(v.cell);
 el('baseline').value=String(analysis.baseline);
 el('caseNotes').value=notes;
 Object.assign(lessonLens,{cell:v.cell,step:v.scan,analysis:v.depth});
 buildCompass(v.cell);
 setView(v.tab);
 el('inspection').open=v.tab==='inspect'&&v.inspector;
 draw();
 caseStatus('Replayed '+address(analysis.pin)+'. '+message,warn);
 el('caseTools').querySelector('summary').focus();
};
