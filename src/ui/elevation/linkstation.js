const GeoStation=(()=>{
 // GeoJSON longitude and latitude from the USGS monitoring-location item linked in the panel.
 const dutton={id:'USGS-425327122100600',lat:42.8908722222222,lon:-122.168380555556,area:null};
 function project(g,{id,lat,lon,area}){
  if(typeof id!=='string'||!id.trim())throw Error('Enter a station ID.');
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||lat< -80||lat>84||Math.abs(lon)>180)
   throw Error('Check latitude and longitude in WGS 84 decimal degrees within UTM coverage.');
  if(area!==null&&(!Number.isFinite(area)||area<=0))throw Error('Use a positive reported area or leave it blank.');
  const zone=g.epsg%100,south=g.epsg>=32701;
  const outside='Station outside this grid. Load overlapping terrain in Elevation.';
  // Avoid projecting a point on the far side of the world onto the local UTM sheet.
  const offset=Math.abs((lon-(6*zone-183)+540)%360-180);
  if(offset>=90||lat*(south?-1:1)<0)throw Error(outside);
  const [east,north]=proj4('EPSG:4326','+proj=utm +zone='+zone+(south?' +south':'')+' +datum=WGS84 +units=m',[lon,lat]);
  if(!(east>=g.west&&east<g.east&&north>g.south&&north<=g.north))throw Error(outside);
  const col=Math.floor((east-g.west)/g.size),row=Math.floor((g.north-north)/g.size);
  if(!g.valid[row*g.width+col])throw Error('Station falls on NoData. Check terrain coverage.');
  return {id:id.trim(),east,north,area};
 }
 function selected(){
  const row=stationTable?.rows.find(r=>r.id===el('stationPick').value);
  if(!row)throw Error('Import a GHI table in Stations and select a record first.');
  return {id:row.id,lat:row.values.cwc_lat,lon:row.values.cwc_lon,area:row.values.cwc_area};
 }
 function reset(grid){
  const choice=el('linkChoice'),form=el('linkForm'),status=el('linkStatus');
  function update(){
   el('linkDutton').hidden=choice.value!=='dutton';
   el('linkGhi').hidden=choice.value!=='selected';
   el('linkManual').hidden=choice.value!=='manual';
   status.textContent='';
   if(choice.value==='selected'){
    try{status.textContent='Current selection · '+selected().id}
    catch(e){status.textContent=e.message}
   }
  }
  form.reset();
  choice.value='dutton';
  choice.onchange=update;
  form.oninput=update;
  el('linkStation').ontoggle=update;
  el('openElevation').addEventListener('click',refreshSelection);
  update();
  form.onsubmit=e=>{
   e.preventDefault();
   try{
    const area=el('linkArea');
    const record=choice.value==='dutton'?dutton:choice.value==='selected'?selected():{
     id:el('linkId').value,lat:el('linkLat').valueAsNumber,lon:el('linkLon').valueAsNumber,
     area:area.value===''&&!area.validity.badInput?null:area.valueAsNumber
    };
    const station=project(grid,record);
    GeoLab.link(station);
    status.textContent='Transferred '+station.id+' · '+(station.area===null?'area unknown':station.area+' km² reported')+'.';
   }catch(error){status.textContent=error.message+' Search unchanged.'}
  };
 }
 function refreshSelection(){
  if(el('linkChoice').value==='selected')el('linkChoice').onchange();
 }
 return {reset,project,dutton};
})();
