// Station metadata stays separate from the synthetic terrain and D8 controls.
const stationButton=document.createElement('button');
stationButton.id='openStations';stationButton.textContent='Stations';
el('openTeaching').after(stationButton);
pressed('openStations',false);
stationButton.onclick=()=>{
 switchMap(false);setQueue(false);
 el('valleys').hidden=true;el('stations').hidden=false;
 document.querySelector('footer').hidden=true;
 pressed('openStations',true);pressed('learn',false);pressed('analyze',false);
 closeComparison();
 el('stationHeading').focus({preventScroll:true});window.scrollTo(0,0);
};
el('stationCredit').textContent=Stations.source.citation;
for(const [key,title] of [['archive','Archive'],['dictionary','Field definitions'],['license','CC BY 4.0']]){
 const link=document.createElement('a');
 link.textContent=title;link.href=Stations.source[key];link.target='_blank';link.rel='noopener';
 el('stationCredit').append(' · ',link);
}
el('pairSource').append(...Array.from(el('stationCredit').childNodes,n=>n.cloneNode(true)));
let stationTable=null,stationRead=0;
function closeComparison(){
 el('stations').classList.remove('comparing');
 el('stationPair').hidden=true;
 el('pairCards').replaceChildren();
}
function pairRows(){
 return Stations.comparisonIds.map(id=>stationTable?.rows.find(row=>row.id===id));
}
function drawComparison(models){
 const rows=pairRows();
 if(!rows.every(Boolean))return;
 const cards=rows.map(Stations.compare);
 const other=models?'merit':'landmark',label=models?'MERIT':'Landmark';
 const points=cards.flatMap(card=>[card.ghi,card[other]]).filter(Boolean);
 const xs=[0,...points.map(p=>p.east)],ys=[0,...points.map(p=>p.north)];
 const left=Math.min(...xs),right=Math.max(...xs),top=Math.max(...ys),bottom=Math.min(...ys);
 const scale=Math.min(344/Math.max(.1,right-left),120/Math.max(.1,top-bottom));
 const x=e=>220+(e-(left+right)/2)*scale,y=n=>91-(n-(top+bottom)/2)*scale;
 const ox=x(0),oy=y(0);
 const power=10**Math.floor(Math.log10(110/scale));
 const km=[5,2,1].find(n=>n*power*scale<=110)*power;
 pressed('plotLandmark',!models);pressed('plotModels',models);
 el('plotLegend').replaceChildren();
 for(const [symbol,title,color] of [['●','CWC reported','#243f52'],['◆','GHI relocated','#006d63'],['■',label,'#a04b15']]){
  const entry=document.createElement('strong');
  entry.style.color=color;entry.style.whiteSpace='nowrap';entry.textContent=symbol+' '+title;
  el('plotLegend').append(entry,' · ');
 }
 el('plotLegend').append('Same scale on both plots');
 const fmt=(v,unit='',signed=false)=>v===null?'Unknown':
  (signed&&v>0?'+':'')+v.toLocaleString('en-US',{maximumFractionDigits:2})+unit;
 const size=Math.max(1,...cards.flatMap(({row:{values:v}})=>[v.ghi_area,v.cwc_area,v.merit_area].filter(n=>n!==null)));
 el('pairCards').replaceChildren(...cards.map(card=>{
  const {row,ghi,difference,percent}=card,v=row.values,b=card[other];
  const article=document.createElement('article');
  const add=(tag,text,parent=article)=>{
   const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
  };
  add('small',row.id+' · '+row.group+' · LINE '+row.line);
  add('h2',row.raw.cwc_site_name||row.id);
  add('p',(row.raw.cwc_state||'Unknown')+' · '+(row.raw.cwc_river||'Unknown'));
  const offset=p=>p?fmt(p.east,' km',true)+' east, '+fmt(p.north,' km',true)+' north':'Unknown';
  const line=(p,color)=>p?'<line x1="'+ox+'" y1="'+oy+'" x2="'+x(p.east)+'" y2="'+y(p.north)+'" stroke="'+color+'" stroke-width="2" stroke-dasharray="5 4"/>':'';
  const plot=add('div','');
  const origin=v.cwc_lat!==null&&v.cwc_lon!==null;
  if(origin){
   plot.innerHTML='<svg role="img" viewBox="0 0 440 204" aria-label="Lens offsets from CWC. GHI '+offset(ghi)+'. '+label+' '+offset(b)+'">'+
    '<path d="M12 '+oy+'H428 M'+ox+' 12V170" stroke="#bdcfc9"/>'+
    line(b,'#a04b15')+line(ghi,'#006d63')+
    '<circle cx="'+ox+'" cy="'+oy+'" r="7" stroke="white" stroke-width="2" fill="#243f52"/>'+
    (b?'<rect x="'+(x(b.east)-6)+'" y="'+(y(b.north)-6)+'" width="12" height="12" fill="#a04b15"/>':'')+
    (ghi?'<path transform="translate('+x(ghi.east)+' '+y(ghi.north)+')" d="M0 -8L8 0L0 8L-8 0Z" fill="#006d63"/>':'')+
    '<path d="M20 181v6h'+km*scale+'v-6" fill="none" stroke="#244747" stroke-width="2"/>'+
    '<g font-size="16" fill="#143d3a"><text x="'+(30+km*scale)+'" y="191">'+fmt(km,' km')+'</text><text x="392" y="192">N ↑</text></g></svg>';
   if(!ghi||!b)add('p','A missing coordinate pair is omitted.');
  }else add('p','Missing CWC coordinates. No offset plot available.');
  const direction=(v,neg,pos)=>v===0?'0 km':fmt(Math.abs(v),' km ')+(v<0?neg:pos);
  add('small','LENS · APPROXIMATE OFFSETS');
  for(const [title,p] of [['GHI',ghi],[label,b]]){
   add('p',title+' · '+(p?direction(p.east,'W','E')+', '+direction(p.north,'S','N'):'Unknown'));
  }
  add('small','PUBLISHED DISTANCES FROM CWC');
  const metrics=add('div','');metrics.className='stationMetrics';
  for(const [name,n] of [['To landmark',v.ghi_lmark_dist],['To GHI point',v.ghi_reloc]]){
   add('strong',fmt(n,' km'),add('span',name,metrics));
  }
  add('small','PUBLISHED CATCHMENT AREAS');
  const bars=add('div','');
  for(const [name,n] of [['CWC',v.cwc_area],['GHI',v.ghi_area],['MERIT',v.merit_area]]){
   const line=add('div','',bars);line.className='areaLine';
   add('span',name,line);add('i','',line).style.width=(n===null?0:100*n/size)+'%';
   add('span',fmt(n,' km²'),line);
  }
  add('p','Lens · GHI minus CWC  '+fmt(difference,' km²',true)+' ('+fmt(percent,'%',true)+')').className='areaDelta';
  const detail=add('details','');
  add('summary','Source fields and calculation',detail);
  for(const key of ['cwc_site_name','cwc_state','cwc_river','cwc_lat','cwc_lon','ghi_lmark','ghi_lmark_lat','ghi_lmark_lon','ghi_lmark_dist','ghi_lat','ghi_lon','ghi_reloc','merit_lat','merit_lon','cwc_area','ghi_area','merit_area','discGC']){
   add('p',key+' · '+(row.raw[key].trim()?row.raw[key]+' '+(Stations.units[key]||''):'Unknown'),detail);
  }
  add('p','Lens divides the area difference by cwc_area and multiplies by 100. The published discGC fraction is rounded separately.',detail);
  return article;
 }));
}
el('compareStations').onclick=()=>{
 el('stations').classList.add('comparing');el('stationPair').hidden=false;
 drawComparison(false);el('pairHeading').focus({preventScroll:true});window.scrollTo(0,0);
};
el('backStations').onclick=()=>{closeComparison();el('compareStations').focus()};
el('plotLandmark').onclick=()=>drawComparison(false);
el('plotModels').onclick=()=>drawComparison(true);
function stationRows(id,entries){
 el(id).replaceChildren(...entries.map(([name,value])=>{
  const row=document.createElement('tr'),label=document.createElement('th');
  label.scope='row';label.textContent=name;row.append(label);
  row.insertCell().textContent=value;
  return row;
 }));
}
const reviewLabels={all:'All',flagged:'Flagged',distance:'Distance only',area:'Area only',both:'Both',
 neither:'Unflagged',missing:'Incomplete',unresolved:'Unresolved',reviewed:'Reviewed'};
let screening,filterKey='all',reviews=new Map(),reviewRead=0;
const limits=()=>({km:Number(el('limitKm').value),percent:Number(el('limitPct').value)});
const screeningMode=()=>el('stationScope').value==='screen';
for(const [key,label] of Object.entries(reviewLabels)){
 const button=document.createElement('button');
 button.id='bucket-'+key;button.append(label,document.createElement('b'));
 button.onclick=()=>{filterKey=key;listStations()};
 el('flagCounts').append(button);
}
function reviewTotals(){
 const total=screening.byId.size;
 const counts={all:total,flagged:screening.flagged,...screening.counts,unresolved:0,reviewed:0};
 for(const record of reviews.values())counts[record.status]++;
 for(const [key,n] of Object.entries(counts)){
  const button=el('bucket-'+key);
  button.querySelector('b').textContent=n;
  button.setAttribute('aria-label',reviewLabels[key]+' ('+n+')');
  button.hidden=key==='missing'&&!n;
  pressed(button.id,key===filterKey);
 }
 el('reviewCount').textContent='Review files · '+reviews.size+' notes';
 el('exportReviews').disabled=!reviews.size;
}
function resetReviews(){
 el('stations').classList.remove('screening');
 reviews.clear();reviewRead++;filterKey='all';screening=null;
 el('limitKm').value='1';el('limitPct').value='10';
 el('reviewEditor').open=el('reviewFiles').open=false;
 el('reviewMessage').textContent='';
 el('screenTools').hidden=true;
}
function showReview(row){
 const active=row&&screeningMode();
 el('stationReview').hidden=!active;
 const record=active?reviews.get(row.id):null;
 el('reviewDecision').value=record?.status||'';
 el('reviewReason').value=record?.rationale||'';
 el('reviewNext').value=record?.next||'';
 el('reviewSaved').textContent=record?'Recorded at '+record.km+' km and '+record.percent+'%. Editing uses the current thresholds.':'Typing saves an unresolved note on this page.';
 if(!active){
  el('reviewFlag').textContent=el('reviewReasons').textContent='';
  return;
 }
 const {km,percent}=limits(),{ghi_reloc:d,discGC:a}=row.values;
 const bucket=screening.byId.get(row.id);
 el('reviewFlag').textContent=reviewLabels[bucket];
 const distance=d===null?'unknown':d+' km '+(d>km?'>':'≤')+' '+km+' km';
 const area=a===null?'unknown':(a>0?'+':'')+Number((100*a).toFixed(8))+'% (magnitude '+(Math.abs(a)>percent/100?'>':'≤')+' '+percent+'%)';
 el('reviewReasons').textContent='Relocation · '+distance+'  |  Area · '+area;
}
function recordReview(){
 const id=el('stationPick').value;
 if(!id||!screeningMode())return;
 const rationale=el('reviewReason').value,next=el('reviewNext').value;
 const status=el('reviewDecision').value||((rationale||next)?'unresolved':'');
 el('reviewDecision').value=status;
 if(status)reviews.set(id,{status,rationale,next,...limits()});
 else reviews.delete(id);
 el('reviewSaved').textContent=status?'Saved on this page at '+limits().km+' km and '+limits().percent+'%.':'No review saved.';
 el('reviewMessage').textContent='';
 reviewTotals();
 if(filterKey==='reviewed'||filterKey==='unresolved'){
  if(status!==filterKey)filterKey='all';
  listStations();
 }
}
el('reviewDecision').onchange=()=>{
 if(!el('reviewDecision').value&&reviews.has(el('stationPick').value)){
  if(!confirm('Remove this station’s saved review and notes?')){el('reviewDecision').value=reviews.get(el('stationPick').value).status;return}
  el('reviewReason').value=el('reviewNext').value='';
 }
 recordReview();
};
el('reviewReason').oninput=el('reviewNext').oninput=recordReview;
el('exportReviews').onclick=()=>downloadCase('station-reviews.csv','text/csv;charset=utf-8',Stations.reviewCsv(stationTable.screening,reviews));
el('importReviews').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';
 if(!file)return;
 const ticket=++reviewRead;
 try{
  if(file.size>5*1024*1024)throw new Error('The review CSV exceeds 5 MiB.');
  const bytes=await file.arrayBuffer();
  if(ticket!==reviewRead)return;
  const records=Stations.readReviews(new TextDecoder('utf-8',{fatal:true}).decode(bytes),stationTable.screening);
  for(const [id,value] of records){
   const old=reviews.get(id);
   if(old&&Object.keys(value).some(k=>old[k]!==value[k]))throw new Error('Conflicting review for '+id+'. No changes applied.');
  }
  for(const [id,value] of records)reviews.set(id,value);
  el('reviewMessage').textContent=records.size+(records.size===1?' review':' reviews')+' loaded. Current thresholds are unchanged.';
  listStations();
 }catch(error){el('reviewMessage').textContent=error.message}
};
function showStation(){
 const row=stationTable?.rows.find(r=>r.id===el('stationPick').value);
 showReview(row);
 el('stationRecord').hidden=!row;
 el('stationIntro').hidden=!!stationTable;
 el('sourceFields').open=false;
 if(!row){
  for(const id of ['stationId','stationName','stationContext','stationRaw','stationFacts'])el(id).replaceChildren();
  return;
 }
 const raw=row.raw;
 const field=k=>raw[k].trim()||'Unknown';
 const value=k=>row.values[k]===null?'Unknown':field(k)+' '+Stations.units[k];
 const pair=k=>value(k+'_lat')+', '+value(k+'_lon');
 el('stationId').textContent=row.id+' · '+row.group+' · source line '+row.line;
 el('stationName').textContent=field('cwc_site_name');
 el('stationContext').textContent=field('cwc_river')+' · '+field('cwc_state')+' · '+field('riv_basin');
 stationRows('stationFacts',[
  ['CWC original (D_M_S)',field('cwc_lat_orig')+', '+field('cwc_lon_orig')],
  ['CWC decimal',pair('cwc')],['Landmark',field('ghi_lmark')],['Landmark point',pair('ghi_lmark')],
  ['Landmark distance',value('ghi_lmark_dist')],['GHI point',pair('ghi')],['GHI relocation',value('ghi_reloc')],
  ['MERIT point',pair('merit')],['CWC area',value('cwc_area')],['GHI area',value('ghi_area')],
  ['MERIT area',value('merit_area')],['GHI vs CWC area',value('discGC')],['GHI vs MERIT area',value('discGM')]
 ]);
 stationRows('stationRaw',Stations.columns.map(k=>[k,field(k)]));
}
function listStations(){
 const query=el('stationQuery').value.trim().toLowerCase(),pick=el('stationPick');
 let pool=stationTable.rows;
 el('stations').classList.toggle('screening',screeningMode());
 el('screenTools').hidden=!screeningMode();
 if(screeningMode()){
  screening=Stations.screen(stationTable.screening,limits());
  reviewTotals();
  const total=screening.byId.size;
  el('workload').textContent=screening.flagged+' of '+total+' flagged';
  el('screenBar').replaceChildren(...Stations.buckets.map(key=>{
   const part=document.createElement('span');
   part.style.width=(total?100*screening.counts[key]/total:0)+'%';return part;
  }));
  pool=stationTable.screening.filter(({id})=>{
   const bucket=screening.byId.get(id);
   return filterKey==='all'||filterKey===bucket||reviews.get(id)?.status===filterKey||
    (filterKey==='flagged'&&['distance','area','both'].includes(bucket));
  });
 }
 const matches=pool.filter(({id,raw})=>[id,raw.cwc_site_name,raw.cwc_state,raw.cwc_river].some(v=>v.toLowerCase().includes(query)));
 const previous=pick.value;
 pick.replaceChildren(...matches.map(r=>new Option((r.raw.cwc_site_name||'Unknown')+' · '+r.id,r.id)));
 if(matches.some(r=>r.id===previous))pick.value=previous;
 pick.disabled=!matches.length;
 el('stationMatches').textContent=matches.length+' of '+pool.length+' records match';
 showStation();
}
el('stationQuery').oninput=el('stationScope').onchange=el('limitKm').onchange=el('limitPct').onchange=listStations;
el('stationPick').onchange=showStation;
el('clearStations').onclick=()=>{
 if(reviews.size&&!confirm('Clear this table and its reviews? Export the CSV first to keep notes.'))return;
 resetReviews();
 stationRead++;stationTable=null;
 closeComparison();
 el('stationControls').hidden=true;
 el('stationQuery').value='';el('stationScope').value='all';
 for(const id of ['stationSummary','stationStatus','stationMatches','stationPick'])el(id).replaceChildren();
 showStation();el('stationFile').focus();
};
el('stationFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';
 if(!file)return;
 const ticket=++stationRead;
 try{
  if(file.size>1048576)throw new Error('Choose an extracted text file up to 1 MiB.');
  const bytes=await file.arrayBuffer();
  if(ticket!==stationRead)return;
  const table=Stations.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(reviews.size&&!confirm('Replace this table and its reviews? Export the CSV first to keep notes.'))return;
  resetReviews();
  stationTable=table;
  pilotExposed=true;
  closeComparison();
  const supported=pairRows().every(Boolean);
  el('compareStations').hidden=!supported;el('pairMissing').hidden=supported;
  const {groups,rows,screening}=table;
  el('stationStatus').textContent='';
  el('stationSummary').textContent=file.name+' · '+rows.length+' unique stations · '+screening.length+' in screening. '+
   'G1 '+groups.G1+' · G2 '+groups.G2+' · G3 '+groups.G3+'.'+(rows.length<645?' Partial table.':'');
  el('stationControls').hidden=false;
  el('stationQuery').value='';el('stationScope').value='all';el('stationPick').replaceChildren();
  listStations();
 }catch(error){
  if(ticket===stationRead)el('stationStatus').textContent=(error instanceof TypeError?'Expected UTF-8 text.':error.message)+
   (stationTable?' Previous table retained.':'');
 }
};

// Synthetic inputs only reach the pure classifier, never the import or review state.
function drawPractice(){
 const rows=[[0.2,3],[1,10],[1.2,7],[0.6,-15],[2.4,25],[0.9,18],[1.8,-11],[2,5],[null,8],[0.3,null]]
  .map(([km,pct],i)=>({id:'P'+(i+1),group:'G1',values:{ghi_reloc:km,discGC:pct===null?null:pct/100}}));
 const result=Stations.screen(rows,{km:Number(el('practiceKm').value),percent:Number(el('practicePct').value)});
 const labels={distance:'Move',area:'Area',both:'Both',neither:'None',missing:'Missing'};
 el('practiceResult').textContent=result.flagged+' of '+rows.length+' flagged · '+result.counts.missing+' missing';
 el('practiceRows').replaceChildren(...rows.map(({id,values})=>{
  const tr=document.createElement('tr'),bucket=result.byId.get(id);
  tr.dataset.bucket=bucket;
  for(const content of [id,values.ghi_reloc===null?'—':values.ghi_reloc+' km',
   values.discGC===null?'—':Math.round(values.discGC*100)+'%',labels[bucket]]){
   const td=document.createElement('td');td.textContent=content;tr.append(td);
  }
  return tr;
 }));
}
el('practiceKm').onchange=el('practicePct').onchange=drawPractice;
drawPractice();
