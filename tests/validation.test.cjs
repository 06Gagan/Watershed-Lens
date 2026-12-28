const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const context={el:()=>({})};
const audit=vm.runInNewContext(fs.readFileSync(require.resolve('../src/ui/elevation/validation.js'),'utf8')+'\nScienceValidation.audit',context);
const route=vm.runInNewContext(fs.readFileSync(require.resolve('../assets/d8.js'),'utf8')+'\nTerrainGrid.route');
const valid=Uint8Array.of(1,1,1,1,1,1,1,1,0),g={width:3,height:3,valid};
const flow=()=>route(3,3,Float32Array.of(9,8,7,6,5,4,3,2,0),valid);
test('trace audit checks all reachable outlets including incomplete catchments',()=>{
 const f=flow();
 for(let i=0;i<8;i++)assert.ok(audit(g,f,i).ok);
 assert.equal(audit(g,f,7).flags,3);
 f.counts[7]--;
 assert.equal(audit(g,f,7).ok,false);
});
test('audit detects cyclic, missing and inconsistent receivers',()=>{
 const f=flow();
 f.next[7]=6;f.next[6]=7;
 assert.throws(()=>audit(g,f,7),/cycle/);
 f.next[7]=8;
 assert.throws(()=>audit(g,f,7),/neighborhood/);
 const a=flow();a.boundary[7]=0;
 assert.equal(audit(g,a,7).ok,false);
});
