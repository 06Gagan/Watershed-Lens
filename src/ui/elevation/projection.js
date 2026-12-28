// EPSG:32610. The terrain bundle supplies Proj4js only after Elevation loads.
const GeoProjection=(()=>{
 let transform;
 function utm(){
  if(typeof proj4!=='function')throw new Error('Load the elevation grid before converting coordinates.');
  return transform??=proj4('EPSG:4326','+proj=utm +zone=10 +datum=WGS84 +units=m');
 }
 function check(lat,lon,tolerance=0){
  if(!Number.isFinite(lat)||!Number.isFinite(lon)||
     lat<0-tolerance||lat>84+tolerance||lon< -126-tolerance||lon> -120+tolerance)
   throw new RangeError('UTM zone 10N requires latitude 0 to 84 and longitude −126 to −120 degrees.');
 }
 return {
  forward(lat,lon){
   check(lat,lon);
   // Proj4js uses longitude first. The form reads latitude first.
   const [east,north]=utm().forward([lon,lat]);
   return {east,north};
  },
  inverse(east,north){
   if(!Number.isFinite(east)||!Number.isFinite(north)||
      east<100000||east>900000||north<0||north>9400000)
    throw new RangeError('Check the UTM zone 10N easting and northing in metres.');
   const [lon,lat]=utm().inverse([east,north]);
   // Allow floating point round-off at zone edges, then return valid degrees.
   check(lat,lon,1e-10);
   return {lat:Math.max(0,Math.min(84,lat)),lon:Math.max(-126,Math.min(-120,lon))};
  }
 };
})();
