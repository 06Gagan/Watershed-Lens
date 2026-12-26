// One local script for file:// browsers. The sample is the actual TIFF bytes.
const fs=require('node:fs');
const path=require('node:path');
function bundle(){
  const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8').replace(/\r\n/g,'\n');
  const pkg=JSON.parse(read('node_modules/geotiff/package.json'));
  const projection=JSON.parse(read('node_modules/proj4/package.json'));
  const notices=['geotiff',...Object.keys(pkg.dependencies),'proj4',...Object.keys(projection.dependencies)].map(name=>{
    const dir='node_modules/'+name+'/';
    const file=fs.readdirSync(path.join(__dirname,'..',dir)).find(s=>/^licen[sc]e(\.md)?$/i.test(s));
    if(!file&&name!=='lerc')throw new Error('Missing license for '+name);
    return name+'\n'+(file?read(dir+file):'Copyright 2015-2021 Esri. Apache License 2.0 reproduced under web-worker below.');
  }).join('\n\n').replace(/[ \t]+$/gm,'');
  const sample=fs.readFileSync(path.join(__dirname,'../fixtures/crater-lake.tif')).toString('base64');
  return '/*! GeoTIFF.js '+pkg.version+' · bundled dependencies\n'+notices.replaceAll('*/','* /')+
    '\n*/\n'+read('node_modules/geotiff/dist-browser/geotiff.js').replace(/^\/\/# sourceMappingURL=.*$/gm,'')+
    '\n/*! Proj4js '+projection.version+' */\n'+read('node_modules/proj4/dist/proj4.js')+
    '\nwindow.craterSample="'+sample+'";\n';
}
module.exports=bundle;
if(require.main===module)fs.writeFileSync(path.join(__dirname,'../assets/terrain.js'),bundle());
