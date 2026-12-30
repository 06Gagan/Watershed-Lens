function draw(){
 placeLessonMap();
 refreshInvestigation();
 hideReport();
 if(analyzing)syncReferences();
 const manual=analyzing&&view==='compare';
 const testing=analyzing&&view==='rules';
 const outletView=view==='outlets';
 el('ruleTools').hidden=!testing||!el('queuePanel').hidden;
 el('pairTools').hidden=!manual||!el('queuePanel').hidden;
 el('sourceTools').hidden=!analyzing||testing||!el('queuePanel').hidden;
 el('searchControls').hidden=!analyzing||!outletView||!el('queuePanel').hidden;
 if(!el('queuePanel').hidden){drawQueue();return}
 const checking=!analyzing&&stage===reflection;
 const rain=!analyzing&&stage===1;
 const slopes=!analyzing&&stage===2;
 const preview=!analyzing&&stage===3&&!shown&&previewRadius;
 const searching=analyzing?outletView:stage===3||stage===4;
 el('inspection').hidden=analyzing?view!=='inspect':predicting();
 el('targets').hidden=predicting();
 if(predicting()){
  el('slopeBars').replaceChildren();el('slopeRule').textContent='';el('slopeTitle').textContent='';
  el('equation').replaceChildren();el('neighbors').replaceChildren();
  el('scanResult').replaceChildren();el('arrowStory').replaceChildren();
 }
 el('tools').hidden=checking;
 el('labels').closest('label').hidden=testing;
 el('notes').hidden=predicting();
 const trace=analyzing||(shown&&stage!==2)||stage===4;
 const comparing=manual||searching&&trace||checking&&shown;
 el('comparison').hidden=!comparing;
 const r=analyzing?analysisCase.radius:stage===4?2:!shown?1:radius;
 const search=testing?renderRules(analysisCase):null;
 const source=testing?analysisCase.pin:activeSource(analysisCase,analyzing,checking);
 const path=search?.witness??search?.path??D8.trace(cells,source),wide=searching&&r===2,rank=searches[r-1];
 const chosen=manual?analysisCase.to:checking?reflectionCase.to:rank[0].index;
 const from=manual?analysisCase.from:checking?reflectionCase.from:analyzing?analysisCase.baseline:21;
 const kinds=comparing?showChange(from,chosen,source):null;
 if(manual)explainPair(from,chosen,source,kinds);
 if(analyzing){
  el('source').value=String(source);
  el('useCell').textContent='Start at '+address(Number(el('cell').value));
  el('pathInfo').textContent=(search?.witness?'Landmark path · ':testing?'Reported point path · ':'Drop path · ')+path.map(address).join(' → ')+' ('+outletName(path.at(-1))+')';
 }
 const layer=checking?'Arrows':el('layer').value;
 if(!analyzing&&stage===0){
  el('prompt').textContent=layer==='Arrows'?lessons[0][1]:
   'A drop lands at the top left. Switch Map to Arrows to follow its path. Which bridge will it pass?';
 }
 const slopeCue='From B3, compare one step right to B4 with a diagonal down and right to C4.';
 const rainCue=layer==='Arrows'?'Trace arrows from A1, A3 and A5. Which reach Pine?':'Switch to Arrows to trace from A1, A3 and A5.';
 el('description').textContent=slopes?slopeCue+(shown?' B3 drains east to B4.':''):
  rain?'Rain falls on every square. Columns 2 and 4 flow down to the Pine and Reed bridges respectively. Columns 1 and 3 flow right. Column 5 flows left.':checking
  ?'The blue drop starts at E1. Follow its arrow and compare the two points on Pine stream.'
  :'The blue drop starts at '+address(source)+'. Five rows repeat the same pattern. Leftmost land drains right into Pine stream. Middle land drains right into Reed stream. Rightmost land drains left into Reed. Both streams flow down to separate bridges.'+
   (searching?' The search is centered on Pine. Radius '+r+'. The boundary counts.':'')+
   (preview?' The dotted preview extends two steps from Pine to Reed. Pine count '+flow.counts[21]+', Reed count '+flow.counts[23]+'.':'');
 for(const i of ids){
  const value=!analyzing&&stage===2&&!shown&&i===7?'predict the direction':layer==='Count'?'count '+flow.counts[i]:layer==='Elevation'?'height '+cells[i].height:
   layer==='D8 codes'&&cells[i].receiver?'D8 code '+cells[i].receiver.code+', '+cells[i].receiver.direction+' to '+address(next(i)):
   next(i)<0?'stop':'flows to '+address(next(i));
  el('targets').children[i].setAttribute('aria-label',(testing?'Set reported point to ':'Inspect ')+address(i)+', '+value+(kinds?', '+kinds[i]:'')+
   (testing&&search.rejected.has(i)?', rejected by evidence':testing&&search.eligible.has(i)?', eligible':''));
 }
 if(analyzing&&outletView){
  pressed('r1',r===1);pressed('r2',r===2);
  el('proposal').textContent='Suggested '+address(chosen)+' · '+rank[0].count+' contributing cells. Reed (E4) is two cells away, '+(wide?'exactly on the boundary.':'outside this search.');
  el('ranking').innerHTML=rank.map(p=>'<li>'+address(p.index)+' · '+p.count+' cells · distance '+(p.distance2===2?'√2':Math.sqrt(p.distance2))+'</li>').join('');
 }
 const description=testing?'Reported point '+address(source)+'. '+el('pathInfo').textContent+'. '+el('ruleSummary').textContent+'. '+el('factSummary').textContent:
  predicting()&&!slopes?ids.map(i=>address(i)+' '+(next(i)<0?'stop':'to '+address(next(i)))).join(', '):el('description').textContent+
  (manual?' Compare '+address(from)+' to '+address(chosen)+'. '+el('evidence').textContent:'');
 let out='<title id="mapdesc">Two valleys. '+description+'</title><defs><clipPath id="land"><rect x="20" y="20" width="400" height="400"/></clipPath><pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 9L9 0" stroke="#9b5a17" opacity=".45" stroke-width="2"/></pattern><pattern id="gain" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 0L9 9" stroke="#733c8a" opacity=".45" stroke-width="2"/></pattern></defs>';
 for(const i of ids){
  const west=pine.has(i),highlight=(!analyzing&&stage===1&&shown)||searching;
  let fill=highlight?(west?'#97d8bd':wide?'#ffdb98':'#edf0d8'):['#e8eac9','#cae4df','#f3e5be','#cae4df','#e8eac9'][i%5];
  if(kinds)fill={shared:'#97d8bd',lost:'#ffdb98',gained:'#ebd9fa',outside:'#e5e8e2'}[kinds[i]];
  if(testing)fill=search.rejected.has(i)?'#ffdb98':search.eligible.has(i)?'#97d8bd':'#e5e8e2';
  out+='<rect x="'+(x(i)-39)+'" y="'+(y(i)-39)+'" width="78" height="78" rx="8" fill="'+fill+'"/>';
 }
 if(kinds)for(const i of ids){
  const pattern={lost:'hatch',gained:'gain'}[kinds[i]];
  if(pattern)out+='<rect x="'+(x(i)-39)+'" y="'+(y(i)-39)+'" width="78" height="78" rx="8" fill="url(#'+pattern+')"/>';
 }
 for(const cx of [140,300])out+='<path d="M'+cx+' 28V380" stroke="#5bb5cc" stroke-width="25" stroke-linecap="round" opacity=".7"/>';
 if(trace&&path.length>1)out+='<polyline points="'+path.map(i=>x(i)+','+y(i)).join(' ')+'" stroke="#fff" stroke-width="14" fill="none" stroke-linejoin="round"/>';
 if(searching)out+='<circle clip-path="url(#land)" cx="140" cy="380" r="'+r*80+'" stroke="#823e18" stroke-width="4" stroke-dasharray="9 6" fill="none"/>';
 if(preview)out+='<circle id="outerRadius" clip-path="url(#land)" cx="140" cy="380" r="160" stroke="#61337f" stroke-width="5" stroke-dasharray="1 10" stroke-linecap="round" fill="none"/>';
 if(testing){
  out+='<circle clip-path="url(#land)" cx="'+x(source)+'" cy="'+y(source)+'" r="'+Math.sqrt(analysisCase.limit)*80+'" stroke="#823e18" stroke-width="4" stroke-dasharray="9 6" fill="none"/>';
  out+='<rect x="'+(x(source)-35)+'" y="'+(y(source)-35)+'" width="70" height="70" rx="6" fill="none" stroke="#0750ae" stroke-width="4"/>';
  if(search.witness)out+='<circle cx="'+(x(path[0])-22)+'" cy="'+(y(path[0])-22)+'" r="8" fill="#733318" stroke="white" stroke-width="2"/>';
  for(const i of search.eligible)out+='<text x="'+(x(i)-33)+'" y="'+(y(i)+31)+'" fill="#143d3a" font-size="19" font-weight="bold">'+(search.rejected.has(i)?'✕':'✓')+'</text>';
 }
 for(const i of ids){
  if(!analyzing&&stage===2&&!shown&&i===7)continue;
  if(layer!=='Arrows'){
   const number=layer==='Count'?flow.counts[i]:layer==='D8 codes'?(cells[i].receiver?.code??'•'):cells[i].height;
   const halo=preview?' stroke="white" stroke-width="4" paint-order="stroke"':'';
   out+='<text x="'+x(i)+'" y="'+(y(i)+8)+'" font-size="24" font-weight="bold" text-anchor="middle" fill="#143d3a"'+halo+'>'+number+'</text>';
   continue;
  }
  if(next(i)<0)continue;
  out+='<path transform="translate('+x(i)+' '+y(i)+') rotate('+cells[i].receiver.rotation+')" d="M-15 0H15 M4 -10L15 0L4 10" stroke="'+(trace&&path.includes(i)?'#943415':'#204542')+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
 }
 for(const i of [21,23]){
  if(searching&&!preview&&i===chosen)out+='<circle cx="'+x(i)+'" cy="380" r="33" fill="none" stroke="#923d13" stroke-width="5"/>';
  if(layer==='Arrows')out+='<g transform="translate('+x(i)+' 380)"><rect x="-28" y="-12" width="56" height="24" rx="4" fill="#fff4d8" stroke="#523c28" stroke-width="4"/><path stroke="#523c28" stroke-width="2" d="M-14 -11V11M0 -11V11M14 -11V11"/></g>';
  out+='<text x="'+x(i)+'" y="447" font-size="19" text-anchor="middle" font-weight="bold" fill="#103c3a">'+(i===21?'Pine':'Reed')+(searching&&trace?' · '+flow.counts[i]:'')+'</text>';
 }
 // Move the drop below the bridge when it shares Pine's cell with the flag.
 const dropPosition=searching&&source===21?'translate(140 402) scale(.65) translate(-36 -42)':
  'translate('+(x(source)-60)+' '+(y(source)-60)+')';
 if(!testing&&!slopes&&(!rain||shown))out+='<path id="drop" transform="'+dropPosition+'" d="M36 26Q13 56 36 58Q59 56 36 26" fill="#0750ae" stroke="white" stroke-width="3"/>';
 if(testing&&search.selected!==null)out+='<circle id="ruleRing" cx="'+x(search.selected)+'" cy="'+y(search.selected)+'" r="29" fill="none" stroke="#923d13" stroke-width="5"/>';
 if(searching)out+='<path d="M108 402V352H129L120 359L129 366H108" fill="#164e47" stroke="white" stroke-width="2"/>';
 // Keep the lesson landmarks visible in either gauge order, without changing Cell IDs.
 const anchors=manual&&source===reflectionCase.source&&[from,chosen].includes(reflectionCase.from)&&[from,chosen].includes(reflectionCase.to)
  ?[source,from,chosen]:rain?[0,2,4]:slopes?[7,8,13]:!analyzing&&stage===0?[source]:[];
 for(const i of checking||testing||el('labels').checked?ids:anchors)
  out+='<text x="'+(x(i)+14)+'" y="'+(y(i)-17)+'" font-size="15" font-weight="700" text-anchor="middle" fill="#173c39" stroke="white" stroke-width="3" paint-order="stroke">'+address(i)+'</text>';
 if(kinds)for(const i of ids){
  const mark={shared:'=',lost:'−',gained:'+',outside:'·'}[kinds[i]];
  out+='<text data-group="'+kinds[i]+'" x="'+(x(i)+23)+'" y="'+(y(i)+30)+'" text-anchor="middle" font-size="21" font-weight="bold" fill="#143d3a" stroke="white" stroke-width="3" paint-order="stroke">'+mark+'</text>';
 }
 if(comparing&&(manual||from!==21))out+='<rect x="'+(x(from)-34)+'" y="'+(y(from)-34)+'" width="68" height="68" rx="6" stroke="#143d3a" stroke-width="3" fill="none"/>';
 if(manual)out+='<circle cx="'+x(chosen)+'" cy="'+y(chosen)+'" r="29" fill="none" stroke="#923d13" stroke-width="4"/>';
 if(slopes){
  for(const i of [8,13])out+='<rect x="'+(x(i)-35)+'" y="'+(y(i)-35)+'" width="70" height="70" rx="8" stroke="#145b55" stroke-dasharray="6 4" stroke-width="2" fill="none"/>';
  out+='<rect x="185" y="105" width="70" height="70" rx="8" stroke="#943415" stroke-width="3" fill="none"/><text x="220" y="148" font-size="22" text-anchor="middle">'+(shown?'':'?')+'</text>';
 }
 if(analyzing&&view==='inspect'){
  const step=traceView.step,point=path[step],cell=cells[point];
  el('traceStep').max=path.length-1;
  el('traceStep').value=step;
  el('traceStep').disabled=el('traceStart').disabled=path.length===1;
  el('traceTitle').textContent='Follow '+address(source);
  el('traceStart').textContent='Back to '+address(source);
  out+='<circle cx="'+x(point)+'" cy="'+y(point)+'" r="31" stroke="#0750ae" stroke-width="4" fill="none"/>';
  el('traceLabel').textContent=address(point)+' · height '+cell.height;
  const slope=n=>address(n.index)+' = '+n.drop+' ÷ '+lengthLabel(n)+' ≈ '+n.slope.toFixed(2);
  el('traceWhy').textContent=cell.receiver
   ?'Next '+address(cell.receiver.index)+'. '+(point===0?'Slopes to '+cell.neighbors.filter(n=>n.index===1||n.index===6).map(slope).join(' and ')+'.':slope(cell.receiver)+'.')
   :(path.length===1?'The drop starts at ':'The path ends at ')+outletName(point)+' ('+address(point)+'). No lower neighbor.';
 }
 const inspecting=!el('inspection').hidden&&el('inspection').open;
 el('map').classList.toggle('inspect',inspecting);
 if(inspecting){
  const i=Number(el('cell').value);
  const candidate=inspect(i);
  if(candidate)out+='<rect id="checkedNeighbor" x="'+(x(candidate.index)-34)+'" y="'+(y(candidate.index)-34)+'" width="68" height="68" rx="8" stroke="#944018" stroke-width="4" stroke-dasharray="7 4" fill="none"/>';
  out+='<rect x="'+(x(i)-37)+'" y="'+(y(i)-37)+'" width="74" height="74" rx="8" stroke="#61337f" stroke-width="4" fill="none"/>';
 }
 el('map').innerHTML=out;
 el('legend').textContent=searching?'Flag = actual gauge at Pine. Dashed line = search limit. Solid ring = suggestion.'+(comparing&&from!==21?' Square = D2 comparison point.':''):stage===1&&shown?'The shaded left pair of columns feeds Pine. The white path shows one drop.':'Blue lines mark streams. The drop starts at A1.';
 if(checking)el('legend').textContent='The drop starts at E1. Compare D2 with E2, one step downstream.';
 if(preview)el('legend').textContent='Dashes = current search, one step. Dots = preview, two steps. Points on the line count.';
 if(testing)el('legend').textContent='Square = reported point. Dashed circle = search radius. ✓ = possible. ✕ = rejected. Ring = original rule’s pick. White line = '+(search.witness?'path from the marked landmark.':'reported point path.');
 if(rain&&!shown)el('legend').textContent=rainCue;
 if(slopes)el('legend').textContent=slopeCue;
 if(manual)el('legend').textContent='Square = '+address(from)+'. Ring = '+address(chosen)+'. Lost and gained describe the change from square to ring.';
 if(analyzing&&view==='inspect'){
  const route=path.length===1?'The drop stays at '+address(source)+' ('+outletName(source)+')':
   'White line = path from '+address(source)+' to '+outletName(path.at(-1));
  el('legend').textContent=route+'. Select a square to inspect it. Use “'+el('useCell').textContent+'” to trace from that square.';
 }
 if(layer==='Count')el('legend').textContent+=' Counts include the cell itself.';
 if(layer==='Elevation')el('legend').textContent+=' Numbers show terrain height.';
 if(layer==='D8 codes')el('legend').textContent+=' Esri D8 directions · → 1 · ↘ 2 · ↓ 4 · ↙ 8 · ← 16 · ↖ 32 · ↑ 64 · ↗ 128 · • stop.';
}
