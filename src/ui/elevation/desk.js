const ProjectDesk=(()=>{
 const panel=el('projectDesk'),title=el('deskName'),a=el('deskA'),b=el('deskB');
 const status=el('deskStatus'),label=el('deskLabel'),question=el('deskQuestion');
 let entries=[],live=null,dirty=false,revision=0,previousA=0;
 // One validated project per browser origin. Permission to write lasts only for this tab's current project.
 const key='watershed-lens/project-recovery-1';
 const auto=el('deskAuto'),restore=el('deskRestore'),forget=el('deskForget');
 const confirmSave=el('deskConfirmSave');
 let writing=false,known=null,downloadRevision=-1;
 function warn(event){event.preventDefault();event.returnValue=true}
 function protection(){
  let backed=false;
  if(known!==null){
   try{backed=JSON.stringify(InvestigationFiles.make(title.value,entries))===known}
   catch{/* Invalid edits are never covered by an older recovery copy. */}
  }
  const exposed=dirty&&!backed,count=el('deskCount');
  const requested=downloadRevision===revision;
  confirmSave.hidden=!requested;
  if(exposed)window.addEventListener('beforeunload',warn);
  else window.removeEventListener('beforeunload',warn);
  count.toggleAttribute('data-risk',exposed);
  count.textContent=entries.length+' of '+InvestigationFiles.maxEntries+' reports · '+
   (requested?'Download requested. Check your downloads before confirming. '+
     (exposed?'Keep this tab open until you have a copy.':backed?'Browser copy up to date.':''):
    exposed?'Only in this tab. Save project JSON or enable browser recovery before leaving.':
    backed?'Recovery copy up to date in this browser.':
    entries.length?'You confirmed the project JSON was saved.':'Add a report to begin.');
 }
 function recoveryNote(state,message){
  protection();
  el('deskRecoveryState').textContent=state;
  el('deskRecoveryNote').textContent=message;
  auto.setAttribute('aria-pressed',String(writing));
  restore.disabled=forget.disabled=known===null;
 }
 function unavailable(){
  writing=false;known=null;
  recoveryNote('unavailable','Browser storage unavailable. Download JSON to keep changes.');
 }
 function pause(message=''){
  writing=false;
  try{known=localStorage.getItem(key)}catch{return unavailable()}
  recoveryNote(known===null?'off':'copy available',message||
   (known===null?'No saved copy.':'Autosave off. Restore the saved copy or forget it.'));
 }
 function persist(){
  if(!writing)return protection();
  let raw;
  try{raw=JSON.stringify(InvestigationFiles.make(title.value,entries))}
  catch(e){return recoveryNote('changes pending',e.message+' Last copy unchanged.')}
  try{
   if(localStorage.getItem(key)!==known)return pause('Storage changed elsewhere. Autosave stopped to protect both projects.');
   localStorage.setItem(key,raw);
   known=raw;recoveryNote('autosave on','Current project saved in this browser.');
  }catch{pause('Autosave stopped. Check available space and download JSON.')}
 }
 auto.onclick=()=>{
  if(writing)return pause();
  pause();
  if(known!==null&&!confirm('Replace the browser recovery copy with this project and autosave future changes?'))return;
  writing=true;persist();
 };
 restore.onclick=()=>{
  let data;
  try{
   if(localStorage.getItem(key)!==known)return pause('Storage changed elsewhere. Review the latest copy before restoring.');
  }catch{return unavailable()}
  try{data=InvestigationFiles.parse(known)}
  catch{return pause('Invalid recovery copy. Current project unchanged. You can forget the damaged copy.')}
  if(!confirm('Restore “'+data.name+'” ('+data.entries.length+' reports)? This replaces the project in this tab.'))return;
  revision++;dirty=true;entries=data.entries;title.value=data.name;label.value=question.value='';
  render();pause('Restored. Autosave off. Your terrain is unchanged.');say('Restored project from this browser.');
 };
 forget.onclick=()=>{
  if(!confirm('Delete the browser recovery copy and stop autosave? The current project stays open.'))return;
  try{
   if(localStorage.getItem(key)!==known)return pause('Storage changed elsewhere. Review the latest copy before deleting.');
   localStorage.removeItem(key);
   pause('Browser copy deleted. Current project unchanged.');
  }catch{pause('Could not delete the browser copy. Check browser permissions.')}
 };
 window.addEventListener('storage',event=>{
  if(event.key===key||event.key===null)pause('Storage changed elsewhere. Autosave off. Your project stays open.');
 });
 pause();
 function say(text,error=false){
  status.textContent=text;status.toggleAttribute('data-error',error);
 }
 function current(report){
  live=report;
  el('projectJump').hidden=!live;
  el('deskLive').textContent=live?describe(live):'Run a search in Locate a gauge, or load a saved file above.';
  el('deskAdd').disabled=!live||entries.length>=InvestigationFiles.maxEntries;
 }
 function describe(r){
  return (r.stationId||r.origin)+' · '+r.grid.source+' · '+r.radiusM+' m radius · '+r.total+' candidates · '+r.outcome+
   (r.comparison?' · '+GaugeDisplay.selected(r):'');
 }
 function item(tag,text){
  const part=document.createElement(tag);part.textContent=text;return part;
 }
 function row({label,a,b,change}){
  const box=document.createElement('div'),pair=document.createElement('span');
  pair.append(item('em','A · '+a),item('em','B · '+b));
  box.append(item('strong',label),pair,item('b',change));return box;
 }
 function list(id,items){
  el(id).replaceChildren(...items.map(t=>item('li',t)));
 }
 function preview(){
  const out=el('deskPreview'),button=el('deskDownload'),error=el('deskReportError');
  out.textContent='';button.disabled=true;error.textContent='';
  if(!entries[a.value]||!el('deskReport').open)return;
  try{
   const {name}=InvestigationFiles.make(title.value,[]);
   out.textContent=InvestigationBrief.create(name,entries[a.value],entries[b.value]??null);
   out.scrollTop=0;button.disabled=false;
  }catch(e){error.textContent=e.message}
 }
 el('deskReport').ontoggle=preview;
 // Firefox can leave most of the scrollable report below the fold on Tab.
 el('deskPreview').onfocus=event=>{
  const node=event.currentTarget,rect=node.getBoundingClientRect();
  if(node.matches(':focus-visible')&&(rect.top<5||rect.bottom>innerHeight-5))
   node.scrollIntoView({block:'center',behavior:'instant'});
 };
 el('deskDownload').onclick=()=>{
  preview();
  if(!el('deskDownload').disabled)
   downloadCase('watershed-investigation.txt','text/plain;charset=utf-8',el('deskPreview').textContent);
 };
 function findings(left,right){
  const flags=InvestigationFlags.scan(left.report,right?.report??null);
  el('deskFlagCount').textContent=(flags.length?flags.length+(flags.length===1?' check':' checks')+' to review.':'No automatic flags.')+
   ' These checks cannot confirm a field location.';
  el('deskFlags').replaceChildren(...flags.map(({level,title,evidence,action},i)=>{
   const block=document.createElement('details');
   block.open=i===0;block.dataset.level=level;
   block.append(item('summary',level+' · '+title),item('p',evidence),item('strong','Next step'),item('p',action));
   return block;
  }));
 }
 function select(){
  el('deskAnswer').hidden=true;
  const left=entries[a.value],right=entries[b.value];
  el('deskReview').hidden=!left;
  if(!left)el('deskReport').open=false;
  preview();
  if(!left){el('deskFlags').replaceChildren();return}
  findings(left,right);
  el('deskEdit').value=left.label;
  el('deskFocus').textContent='A · '+describe(left.report);
  el('deskPair').hidden=!right;
  if(right){
   const data=DatasetComparison.compare(left.report,right.report);
   el('deskSummary').textContent=data.summary;
   list('deskWarnings',data.warnings);
   el('deskTop').replaceChildren(...data.rows.slice(0,4).map(row));
   el('deskRows').replaceChildren(...data.rows.slice(4).map(row));
  }
 }
 function render(first=0,second=1){
  current(live);
  protection();
  const options=()=>entries.map(({label},i)=>new Option((i+1)+' · '+label,String(i)));
  a.replaceChildren(...options());b.replaceChildren(new Option('No comparison',''),...options());
  previousA=first;a.value=String(first);
  b.value=entries[second]&&first!==second?String(second):'';
  for(const option of b.options)option.disabled=option.value===a.value&&!!entries.length;
  select();
 }
 function saveEntries(next,first,second){
  const data=InvestigationFiles.make(title.value,next);
  entries=data.entries;title.value=data.name;
  revision++;dirty=true;render(first,second);persist();
 }
 function act(fn){try{fn()}catch(e){say(e.message,true)}}
 a.onchange=()=>render(Number(a.value),a.value===b.value?previousA:b.value);
 b.onchange=select;
 title.oninput=()=>{revision++;dirty=true;preview();persist();say('Project name changed. Download JSON for a portable copy.')};
 el('projectJump').onclick=()=>{
  panel.open=true;label.focus();panel.scrollIntoView({block:'start'});
 };
 el('deskAdd').onclick=()=>act(()=>{
  if(!live)return;
  const name=label.value.trim()||(InvestigationFiles.defaultLabel(live).slice(0,45)+' · '+live.radiusM+' m');
  saveEntries([...entries,{label:name,report:live}],entries.length?Number(a.value):0,entries.length);
  label.value='';say('Added '+name+'. The saved report stays fixed when you change the map.');
 });
 el('deskRename').onclick=()=>act(()=>{
  const next=entries.slice();
  next[a.value]={...next[a.value],label:el('deskEdit').value};
  saveEntries(next,Number(a.value),b.value);say('Report renamed.');
 });
 el('deskRemove').onclick=()=>act(()=>{
  if(!confirm('Remove '+entries[a.value].label+' from this project?'))return;
  saveEntries(entries.filter((_,i)=>i!==Number(a.value)),0,1);say('Report removed.');
 });
 el('deskNew').onclick=()=>{
  if((dirty||entries.length)&&!confirm('Start a new project? Unsaved reports in this tab will be cleared.'))return;
  revision++;entries=[];dirty=false;title.value='Gauge investigation';label.value=question.value='';
  pause();render();say('New project started. The map is unchanged.');
 };
 el('deskSave').onclick=()=>act(()=>{
  const data=InvestigationFiles.make(title.value,entries);
  downloadCase('watershed-project.json','application/json',JSON.stringify(data));
  // A click only requests a download. The browser may cancel it without telling us.
  downloadRevision=revision;protection();say('If the file is missing, retry Save project JSON or enable browser recovery.');
 });
 confirmSave.onclick=()=>{
  if(downloadRevision!==revision)return;
  dirty=false;downloadRevision=-1;protection();
  say('You confirmed this version was saved. Save again after editing.');
  el('deskSave').focus();
 };
 el('deskFile').onchange=async event=>{
  const file=event.target.files[0];event.target.value='';if(!file)return;
  const token=++revision;
  protection();
  say('Reading project file…');
  try{
   if(file.size>InvestigationFiles.maxBytes)throw Error('Select a JSON file up to 4 MiB.');
   const bytes=await file.arrayBuffer();
   if(token!==revision)return;
   let input;
   try{input=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
   catch{throw Error('Save the JSON file in UTF-8 and try again.')}
   const incoming=InvestigationFiles.parse(input);
   const n=entries.length;
   if(!n&&!dirty)title.value=incoming.name;
   saveEntries([...entries,...incoming.entries],n?Number(a.value):0,n||1);
   say('Imported '+incoming.entries.length+' reports. The current terrain is unchanged.');
  }catch(e){if(token===revision)say('Import failed. '+e.message,true)}
 };
 function answer(){
  const left=entries[a.value],right=entries[b.value];
  if(!left||!question.value.trim())return;
  const reply=InvestigationAdvisor.ask(question.value.trim(),left.report,right?.report??null);
  el('deskReply').textContent=reply.answer;list('deskEvidence',reply.evidence);
  el('deskLimit').textContent=reply.limit;el('deskAnswer').hidden=false;
 }
 el('deskAsk').onsubmit=e=>{e.preventDefault();answer()};
 question.oninput=()=>{el('deskAnswer').hidden=true};
 for(const q of ['Why this result?','How much land overlaps?','What evidence should I collect next?','Compare the two reports']){
  const btn=item('button',q);
  btn.onclick=()=>{question.value=q;answer()};
  el('deskPrompts').append(btn);
 }
 render();return {current};
})();
