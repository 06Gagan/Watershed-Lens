// The guide is a read-only observer. Only the real controls can edit the case.
function refreshInvestigation(){
 const guide=el('investigationGuide');
 const rule=el('investigationChoice').value;
 el('returnInvestigation').hidden=!guide.open||!analyzing||!rule||!el('queuePanel').hidden;
 if(!guide.open||!analyzing)return;
 el('investigationSteps').hidden=!rule;
 const prompt=el('investigationPrompt'),locate=el('investigationLocate');
 const answers=el('investigationAnswers'),result=el('investigationResult');
 function step(text,control){
  if(text!==prompt.textContent){
   prompt.textContent=text;
   result.textContent='';
  }
  answers.hidden=!!control;
  locate.hidden=!control;
  if(control)locate.onclick=()=>el(control).focus();
 }
 if(!rule)return step('','rulesView');
 const a=analysisCase;
 const requirements=[
  ['pin',11,'Reported to C2'],
  ['limit',9,'Radius to 3'],
  ['minimum',8,'Min count to 8'],
  ['rule',rule,rule==='largest'?'Largest':'First along flow']
 ];
 const missing=requirements.find(([field,value])=>a[field]!==value);
 if(missing){
  const [field,,label]=missing;
  const instruction=view!=='rules'?'Open Rules. Set Reported to C2, Radius to 3 and Min count to 8.':
   field==='rule'?'Choose '+label+'.':'Set '+label+'.';
  return step('1 of 3 · '+instruction,view!=='rules'?'rulesView':field==='rule'?rule:field);
 }
 const pick=D8.outletsAt(ruleSweep(a),a.limit)[rule];
 if(view!=='compare'||a.from!==a.pin||a.to!==pick){
  const text='2 of 3 · Compare '+address(a.pin)+' → '+address(pick)+'. ';
  if(view==='rules')return step(text+'Open Compare to bring the rule pick across.','compareView');
  if(view!=='compare')return step(text+'Return to Rules first.','rulesView');
  return step(text+'Check From and To.',a.from!==a.pin?'fromGauge':'toGauge');
 }
 if(a.source!==5)return step('2 of 3 · Set Drop source to B1. Keep the two gauges in place.','source');
 step('3 of 3 · Follow the drop from B1. Does it pass the reported point '+address(a.from)+', the rule pick '+address(a.to)+' or both?',null);
}
(()=>{
 const guide=el('investigationGuide'),choice=el('investigationChoice');
 guide.ontoggle=choice.onchange=refreshInvestigation;
 el('returnInvestigation').onclick=()=>{
  el('investigationPrompt').focus({preventScroll:true});
  guide.scrollIntoView({block:'start'});
 };
 for(const button of el('investigationAnswers').querySelectorAll('button')){
  button.onclick=()=>{
   refreshInvestigation();
   if(el('investigationSteps').hidden||el('investigationAnswers').hidden)return;
   const {source,from,to}=analysisCase;
   const path=D8.trace(cells,source);
   const expected=path.includes(from)?(path.includes(to)?'both':'from'):(path.includes(to)?'to':'neither');
   const shared=D8.compareWatersheds(flow,from,to).shared.size;
   el('investigationResult').textContent=button.dataset.reaches!==expected?
    'Try again. Read the drop path in order and check each gauge separately.':
    'Verified · '+path.map(address).join(' → ')+'. '+shared+' shared cells. '+
    (shared?'This downstream pick keeps the reported point’s upstream land and adds more.':'The larger basin misses B1. Area alone would move the gauge to another stream.');
  };
 }
 function clearGuide(){
  choice.value='';
  el('investigationSteps').hidden=true;
  el('investigationPrompt').textContent=el('investigationResult').textContent='';
  guide.open=false;
 }
 el('reset').addEventListener('click',clearGuide);
 el('applyCase').addEventListener('click',clearGuide);
})();
