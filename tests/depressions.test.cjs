const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const context={};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/d8.js'),'utf8'),context);
const {priorityFlood,route}=context.TerrainGrid;
const source=fs.readFileSync(require.resolve('../src/ui/elevation/depressions.js'),'utf8');
const standalone=vm.runInNewContext(source+'\nscienceDepressions.toString()');
const compare=vm.runInNewContext('('+standalone+')');

function grid(values){
 return {width:3,height:3,size:80,values:Float32Array.from(values),valid:Uint8Array.from(values,Number.isFinite)};
}

test('a protected pit keeps all nine contributors and changes arrows beyond the raised cell',()=>{
 const g=grid([5,5,5,5,1,5,5,5,5]);
 const before=g.values.slice();
 const r=compare(g,4,priorityFlood,route);
 assert.deepEqual(g.values,before);
 assert.equal(r.edge.changed,1);
 assert.equal(r.edge.volume,4*80*80);
 assert.equal(r.edge.maxDepth,4);
 assert.equal(r.edge.closed,9);
 assert.equal(r.edge.targetCells,1);
 assert.equal(r.protected.changed,0);
 assert.equal(r.protected.targetCells,9);
 assert.equal(r.protected.areaKm2,.0576);
 assert.equal(r.protected.boundary,1);
 assert.equal(r.changedHeights,1);
 assert.equal(r.changedRoutes,8);
 assert.equal(r.firstChange,0);
});

test('an open flat still routes through its protected center to lower land',()=>{
 const g=grid([9,9,9,5,5,1,9,9,9]);
 const r=compare(g,4,priorityFlood,route);
 assert.equal(r.edge.resolved,1);
 assert.equal(r.protected.targetNext,5);
 assert.equal(r.firstChange,-1);
 assert.equal(r.changedRoutes,0);
 assert.deepEqual(r.edge,r.protected);
});

test('isolated cells stay unchanged and gaps cannot be protected',()=>{
 const g=grid([NaN,NaN,NaN,NaN,2,NaN,NaN,NaN,NaN]);
 const r=compare(g,4,priorityFlood,route);
 assert.equal(r.edge.unreached,1);
 assert.equal(r.protected.unreached,0);
 assert.equal(r.edge.targetCells,1);
 assert.equal(r.edge.boundary,2);
 assert.equal(r.changedHeights,0);
 assert.equal(r.changedRoutes,0);
 for(const bad of [-1,0,4.5,9])assert.throws(()=>compare(g,bad,priorityFlood,route),/valid pixel/);
});
