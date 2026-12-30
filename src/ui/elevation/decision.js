const GeoDecision=(()=>{
 const panel=el('geoDecision'),cards=el('geoRanks'),status=el('geoVerdict');
 const area=el('geoReference'),tolerance=el('geoTolerance');
 let context=null,source=null,trial=false;
 function clear(){
  GeoLab.setMatch(null);
  el('geoPair').onchange=null;
  GeoReport.clear();
  context=null;panel.hidden=true;
  cards.replaceChildren();status.textContent='';
  GeoBasins.clear();
 }
 function reset(reference=null){
  clear();source=null;trial=false;
  area.value=reference??'';tolerance.value=10;
  el('geoTraceLabel').textContent='';
 }
 const addressOf=(i,g)=>'Row '+(1+Math.floor(i/g.width))+' · Column '+(1+i%g.width);
 function invalidate(){
  GeoLab.setMatch(null);
  GeoReport.clear();
  cards.replaceChildren();GeoBasins.clear();
  el('geoPairLabel').hidden=true;
  el('geoPairNames').textContent='';
  el('geoPair').onchange=null;
  status.removeAttribute('data-match');
  status.textContent='Evidence changed. Test all candidates again.';
 }
 function evaluate(){
  if(!context)return;
  invalidate();
  const {g,f,mask,p,r}=context;
  const e={area:area.value===''&&!area.validity.badInput?null:area.valueAsNumber,tolerance:tolerance.valueAsNumber,source};
  try{
   const report=GeoReport.collect(context);
   const a=GeoCandidates.compare(g,f,mask,p,r,e,report.visit);
   if(!a.total){
    panel.hidden=true;
    report.publish(a,e,trial,null);
    return;
   }
   const {nearest,largest,winner}=a;
   GeoLab.setMatch(winner>=0?winner:null);
   el('geoRank').textContent=nearest===largest?'Both rules choose the same pixel.':'The nearest and largest rules choose different pixels.';
   status.toggleAttribute('data-match',winner>=0);
   status.textContent=(trial?'Simulated area · ':'')+a.survivors+' of '+a.total+(a.survivors===1?' remains':' remain')+
    (a.uncertain?' · '+GaugeDisplay.coverage(a.uncertain):'')+'\n'+a.reason;
   for(const i of new Set([nearest,largest,winner])){
    if(i<0)continue;
    const labels=[];
    if(i===nearest)labels.push('A · Nearest');
    if(i===largest)labels.push('B · Largest area');
    if(i===winner)labels.push('Evidence match');
    const row=document.createElement('div'),name=document.createElement('strong');
    name.textContent=labels.join(' / ');
    const {x,y}=TerrainGrid.center(g,Math.floor(i/g.width),i%g.width);
    const detail=document.createElement('span');
    detail.textContent=addressOf(i,g)+' · '+metres(Math.hypot(x-p.east,y-p.north))+' away · '+
     Number((f.counts[i]*g.size*g.size/1e6).toPrecision(6))+' km²';
    const note=document.createElement('span');
    note.textContent=GeoCandidates.check(g,f,i,e)+(f.boundary[i]?' Upstream coverage may be incomplete.':'');
    const button=document.createElement('button');
    button.textContent='Inspect '+addressOf(i,g);
    button.onclick=()=>{selectPixel(i,true);el('demCanvas').focus()};
    row.append(name,detail,note,button);cards.append(row);
   }
   const pair=el('geoPair');
   pair.value='rules';
   el('geoPairLabel').hidden=winner<0||winner===nearest||winner===largest;
   function renderPair(){
    const large=pair.value==='large',rules=pair.value==='rules';
    el('geoPairNames').textContent=(large?'A · Largest':'A · Nearest')+(rules?' / B · Largest':' / B · Evidence match');
    return GeoBasins.show(g,f,large?largest:nearest,rules?largest:winner);
   }
   const overlap=renderPair();
   report.publish(a,e,trial,overlap);
   pair.onchange=()=>{
    const counts=renderPair();
    report.publish(a,e,trial,overlap,pair.value==='rules'?null:{pair:pair.value,...counts});
   };
  }catch(err){status.textContent=err.message}
 }
 function show(g,f,mask,p,r,isExample,settings){
  context={g,f,mask,p,r,isExample,settings};panel.hidden=false;
  el('geoTrial').hidden=!isExample;
  evaluate();
 }
 el('geoTest').onclick=evaluate;
 el('geoTrace').onclick=()=>{
  if(!context.g.valid[selectedPixel]){
   invalidate();status.textContent='Choose an upstream pixel with an elevation.';return;
  }
  source=selectedPixel;
  el('geoTraceLabel').textContent='Upstream · '+addressOf(source,context.g);
  evaluate();
 };
 el('geoForget').onclick=()=>{
  source=null;trial=false;area.value='';tolerance.value=10;
  el('geoTraceLabel').textContent='';evaluate();
 };
 el('geoTrial').onclick=()=>{
  trial=true;area.value=4.2;tolerance.value=1;evaluate();
 };
 area.oninput=()=>{trial=false;invalidate()};
 tolerance.oninput=invalidate;
 return {clear,reset,show};
})();
