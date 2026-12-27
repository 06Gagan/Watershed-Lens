let pilotExposed=false,pilotRows=null,pilotRun=null,pilotTicket=0;
function pilotReady(rows){
 pilotRows=rows;
 el('pilotFiles').disabled=!rows;el('pilotFiles').value='';
 el('runComparison').replaceChildren();
 el('pilotStart').disabled=!rows;
 el('pilotReady').textContent=(rows?'Table ready. ':'Choose stations_ghi.txt. ')+
  (pilotExposed?'Practice only · station data or a trial was already opened on this page.':'Start before opening the regular station list.');
}
el('pilotFiles').onchange=async e=>{
 const files=Array.from(e.target.files),ticket=++pilotTicket;
 const output=el('runComparison');
 output.replaceChildren();
 try{
  if(files.length!==2||files.some(file=>file.size>131072))throw new Error('Select two JSON files up to 128 KiB each.');
  const records=await Promise.all(files.map(async file=>JSON.parse(await file.text())));
  if(ticket!==pilotTicket)return;
  const result=Pilot.compareRuns(records,pilotRows);
  const message=text=>{
   const p=document.createElement('p');p.textContent=text;output.append(p);
  };
  for(const m of result.totals)message(m.method+' · '+m.minutes.toFixed(2)+' minutes across 8 cases · '+m.errors+
    ' errors · '+m.falseCertainty+' confident errors · '+m.unresolved+' unresolved next steps.');
  message('Reviewers differed on '+result.findings+' note checks and '+result.actions+' next steps out of 8.');
  message(result.matched?'Lens was faster on '+result.faster+' of '+result.matched+' stations where both checks were correct.':'No stations with two correct checks.');
  message('Different people reviewed each station. Treat these results as a pilot, not an estimate of accuracy in the field.');
 }catch(error){if(ticket===pilotTicket)output.textContent=error instanceof SyntaxError?'Invalid JSON.':error.message}
};
el('openPilot').onclick=()=>{
 el('pilotFile').value='';
 el('pilotTitle').textContent='Blind station review';
 el('pilotSetup').hidden=false;
 el('pilotTask').hidden=el('pilotResults').hidden=true;
 el('pairRuns').open=false;pilotReady(stationTable?.rows);
 el('pilot').showModal();
 el('pilotTitle').focus();
};
el('pilotFile').onchange=async e=>{
 const ticket=++pilotTicket,file=e.target.files[0];
 pilotReady(null);
 if(!file)return;
 try{
  if(file.size>1048576)throw new Error('Use a station text file up to 1 MiB.');
  const bytes=await file.arrayBuffer();
  if(ticket!==pilotTicket)return;
  const {rows}=Stations.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  Pilot.prepare(rows,'A');
  pilotReady(rows);
 }catch(error){el('pilotReady').textContent=error.message}
};
function exitPilot(){
 if(pilotRun&&!confirm('Exit and discard this run? Save completed results before leaving.'))return;
 pilotTicket++;pilotRows=pilotRun=null;
 el('pilotFile').value='';el('pilotForm').reset();
 for(const id of ['pilotEvidence','pilotPlot','pilotDebrief','pilotTotals'])el(id).replaceChildren();
 el('pilot').close();
}
el('pilotExit').onclick=exitPilot;
el('pilot').oncancel=e=>{e.preventDefault();exitPilot()};
el('pilotStart').onclick=()=>{
 const order=el('pilotOrder').value;
 try{
  const plan=Pilot.prepare(pilotRows,order);
  pilotRun={order,plan,practice:pilotExposed,responses:[],interruptions:0};
  pilotExposed=true;el('pilotSetup').hidden=true;el('pilotTask').hidden=false;
  drawTrial();
 }catch(error){el('pilotReady').textContent=error.message}
};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&pilotRun&&!pilotRun.report)pilotRun.interruptions++;
});
function drawTrial(){
 const i=pilotRun.responses.length,t=pilotRun.plan[i];
 el('pilotTitle').textContent='Case '+(i+1)+' of 8 · '+t.method;
 const directions={NW:'northwest',SW:'southwest',SE:'southeast'};
 el('pilotClaim').textContent='Practice note · The landmark is '+directions[t.quadrant]+' of the reported station and within '+t.limit+' km.';
 stationRows('pilotEvidence',[['Reported CWC',t.lat+', '+t.lon],
  ['Landmark',t.landLat===null?'Coordinates withheld':t.landLat+', '+t.landLon],
  ['Landmark distance',t.distance+' km']]);
 const plot=el('pilotPlot');
 plot.replaceChildren();
 if(t.method==='Lens'&&t.landLat!==null){
  const east=(t.landLon-t.lon)*Math.cos(t.lat*Math.PI/180),north=t.landLat-t.lat;
  const factor=74/Math.max(Math.abs(east),Math.abs(north),1e-9);
  const x=150+factor*east,y=100-factor*north;
  plot.innerHTML='<svg viewBox="0 0 300 200" role="img" aria-label="Landmark '+(north>0?'north':'south')+' and '+(east>0?'east':'west')+' of CWC">'+
   '<path d="M150 12V188M12 100H288" stroke="#92ac9d"/>'+
   '<line x1="150" y1="100" x2="'+x+'" y2="'+y+'" stroke="#175e58" stroke-width="2" stroke-dasharray="4 3"/>'+
   '<circle cx="150" cy="100" r="7" fill="#143d3a"/><rect x="'+(x-6)+'" y="'+(y-6)+'" width="12" height="12" fill="#a44912"/>'+
   '<text x="245" y="25" fill="#143d3a">N ↑</text></svg>';
  const legend=document.createElement('p');
  legend.textContent='● CWC · ■ Landmark · Direction only';
  plot.append(legend);
 }
 el('pilotForm').reset();el('pilotReason').setCustomValidity('');
 el('pilotSubmit').textContent=i===7?'Lock and reveal results':'Lock and continue';
 el('pilotTitle').focus();el('pilot').scrollTop=0;
 pilotRun.started=performance.now();
}
el('pilotReason').oninput=e=>e.target.setCustomValidity('');
el('pilotForm').onsubmit=e=>{
 e.preventDefault();
 const reason=el('pilotReason').value.trim();
 if(!reason){el('pilotReason').setCustomValidity('Explain your decision.');el('pilotReason').reportValidity();return}
 pilotRun.responses.push({decision:el('pilotDecision').value,confidence:el('pilotConfidence').value,
  action:el('pilotAction').value,reason,seconds:(performance.now()-pilotRun.started)/1000});
 if(pilotRun.responses.length<8){drawTrial();return}
 const report=Pilot.report(pilotRun.plan,pilotRun.responses,pilotRows);
 pilotRun.report=report;
 el('pilotTask').hidden=true;el('pilotResults').hidden=false;
 el('pilotTitle').textContent='Review results · Order '+pilotRun.order;
 el('pilotLabel').textContent=(pilotRun.practice?'Practice':'First run on this page')+' · '+pilotRun.interruptions+' tab interruptions · Elapsed time includes pauses.';
 const metric=(name,fn)=>[name,...report.summary.map(fn)];
 stationRows('pilotTotals',[
  metric('Total minutes',s=>s.minutes.toFixed(2)),
  metric('Median seconds on correct notes',s=>s.medianCorrectSeconds===null?'No correct notes':s.medianCorrectSeconds.toFixed(1)),
  metric('Note errors',s=>s.errors+' / '+s.count),
  metric('Confident errors',s=>s.falseCertainty+' / '+s.count),
  metric('Unresolved next steps',s=>100*s.unresolved/s.count+'%'),
  metric('Flag disagreements',s=>s.count===s.unresolved?'No decisions':s.disagreements+' / '+(s.count-s.unresolved))
 ]);
 for(const [i,c] of report.cases.entries()){
  const row=pilotRows.find(r=>r.id===c.trial.id),v=row.values;
  const details=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('p');
  title.textContent=(i+1)+' · '+row.raw.cwc_site_name+' · '+c.trial.method+' · '+(c.wrong?'Check reasoning':'Correct note check');
  const t=c.trial;
  const explanation=t.landLat===null?'Landmark coordinates were withheld. Distance alone cannot establish direction.':
   'Claim '+t.quadrant+' within '+t.limit+' km. Observed '+(t.landLat>t.lat?'N':'S')+(t.landLon>t.lon?'E':'W')+' at '+t.distance+' km.';
  body.textContent=explanation+' Finding '+c.response.decision+' · Key '+c.expected+' · '+c.response.confidence+' confidence. Next step '+c.response.action+
   '. '+c.response.reason+' | '+row.id+' · GHI relocation '+v.ghi_reloc+' km · Area '+Number((100*v.discGC).toFixed(4))+'% · Flag '+c.bucket+'.';
  details.append(title,body);el('pilotDebrief').append(details);
 }
 el('pilotTitle').focus();el('pilot').scrollTop=0;
};
el('pilotSave').onclick=()=>{
 const {order,practice,interruptions,report}=pilotRun;
 downloadCase('station-pilot-'+order+'.json','application/json',JSON.stringify({
  format:'station-pilot-1',source:Stations.source,order,practice,interruptions,
  screen:{km:1,percent:10},...report
 },null,2));
};
