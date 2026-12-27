const elevationButton=document.createElement('button');
elevationButton.id='openElevation';elevationButton.textContent='Elevation';
stationButton.after(elevationButton);pressed('openElevation',false);
let terrainBundle,dem,demTicket=0,selectedPixel=0;
let activeRoute=null,demFlow=null,demZoom=1,demLayer=false,flatView=false,viewX=0,viewY=0;
let flood=null,conditioned=false,depthView=false,sampleGrid=false,fillHistory=[];
const demRelief=document.createElement('canvas');
function cancelRouting(){
 if(!activeRoute)return;
 activeRoute.terminate();activeRoute=null;
 el('demCancel').hidden=true;el('demRun').hidden=false;
 el('demRunStatus').textContent='Calculation canceled. The previous map is still available.';
}
