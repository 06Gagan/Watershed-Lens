const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const context={};
require('node:vm').runInNewContext(fs.readFileSync(require.resolve('../assets/d8.js'),'utf8'),context);
const {columns,parse,compare}=context.Stations;
const sample={ghi_stn_id:'test_river',ghi_group:'G1',cwc_lat_orig:'10_00_00',cwc_lat:'10.00',
  ghi_lmark_dist:'0',ghi_reloc:'0.25',discGC:'-0.01',ghi_lmark:'Town, east'};
function table(records,keys=columns){
  return [keys.join('|'),...records.map(r=>keys.map(k=>r[k]??'').join('|'))].join('\r\n');
}

test('column names survive reordering, blanks differ from zero and groups remain distinct',()=>{
  const data=parse('\uFEFF'+table([sample,{...sample,ghi_stn_id:'test_other',ghi_group:'G3'}],[...columns].reverse()));
  assert.equal(data.rows.length,2);
  assert.equal(data.screening.length,1);
  const {values,raw,line}=data.screening[0];
  assert.equal(line,2);
  assert.equal(raw.cwc_lat_orig,'10_00_00');
  assert.equal(raw.cwc_lat,'10.00');
  assert.equal(values.cwc_area,null);
  assert.equal(values.ghi_lmark_dist,0);
  assert.equal(values.ghi_reloc,0.25);
  assert.equal(values.discGC,-0.01);
  assert.equal(raw.ghi_lmark,'Town, east');
});

test('reject ambiguous rows, invalid coordinates and malformed values',()=>{
  assert.throws(()=>parse(table([sample,sample])),/Duplicate.*line 3/);
  assert.throws(()=>parse(table([sample],columns.slice(1))),/45/);
  assert.throws(()=>parse(table([sample])+'|extra'),/Line 2/);
  assert.throws(()=>parse(table([])),/no station/);
  for(const patch of [{ghi_stn_id:''},{ghi_group:'G0'},{ghi_lat:'91'},{merit_lon:'-181'},
      {ghi_reloc:'-1'},{discGC:'5%'},{ghi_area:'NaN'},{cwc_lat:'10km'}]){
    assert.throws(()=>parse(table([{...sample,...patch}])),/line 2/);
  }
});

test('station offsets use the CWC latitude and never infer missing points or percentages',()=>{
  const data=compare(parse(table([{...sample,cwc_lat:'60',cwc_lon:'20',ghi_lat:'59.99',ghi_lon:'20.02',
    ghi_lmark_lat:'60.1',cwc_area:'0',ghi_area:'12'}])).rows[0]);
  assert.ok(Math.abs(data.ghi.east-1.112)<0.001);
  assert.ok(Math.abs(data.ghi.north+1.112)<0.001);
  assert.equal(data.landmark,null);
  assert.equal(data.merit,null);
  assert.equal(data.percent,null);
  assert.equal(data.difference,12);
  const missing=compare(parse(table([{...sample,ghi_lat:'10',ghi_lon:'21'}])).rows[0]);
  assert.equal(missing.ghi,null);
  assert.equal(missing.difference,null);
});

const {screen,reviewCsv,readReviews}=context.Stations;
const limits={km:1,percent:10};
test('strict thresholds, missing fields, signed discrepancies and group exclusions',()=>{
  const rows=parse(table([
    {...sample,ghi_reloc:'1',discGC:'-0.10'},
    {...sample,ghi_stn_id:'test_bothx',ghi_reloc:'1.01',discGC:'-0.1001'},
    {...sample,ghi_stn_id:'test_blank',discGC:''},
    {...sample,ghi_stn_id:'test_group',ghi_group:'G3'}
  ])).rows;
  const result=screen(rows,limits);
  assert.equal(result.flagged,1);
  assert.deepEqual([...result.byId.values()],['neither','both','missing']);
  assert.throws(()=>screen(rows,{km:0,percent:5}),/limits/);
});

test('review CSV preserves station identity, multiline notes and threshold context',()=>{
  const rows=parse(table([sample,{...sample,ghi_stn_id:'test_other',discGC:''}])).rows;
  const notes=new Map([
    ['test_river',{...limits,status:'unresolved',rationale:'=1+2, "review"\nനദി',next:"'check site"}],
    ['test_other',{km:2,percent:5,status:'reviewed',rationale:'  keep spaces  ',next:''}]
  ]);
  const csv=reviewCsv(rows,notes);
  assert.match(csv,/"'=1/);
  const result=readReviews('\uFEFF'+csv,[...rows].reverse());
  assert.deepEqual(JSON.parse(JSON.stringify([...result])),[...notes]);
  assert.throws(()=>readReviews(csv.replace('test_other','test_river'),rows),/duplicate/);
  assert.throws(()=>readReviews(csv.replace('0.25','0.2'),rows),/differ/);
  assert.throws(()=>readReviews(csv.replace('test_other','test_wrong'),rows),/Unknown/);
  assert.throws(()=>readReviews(csv.slice(0,-3),rows),/Invalid/);
});

test('blind note checks separate missing evidence from a known contradiction',()=>{
  const trial={lat:12,lon:74,landLat:11,landLon:75,quadrant:'SE',limit:1,distance:1};
  assert.equal(context.Pilot.answer(trial),'supports');
  assert.equal(context.Pilot.answer({...trial,landLon:null}),'unresolved');
  assert.equal(context.Pilot.answer({...trial,landLon:null,distance:1.01}),'conflicts');
  assert.equal(context.Pilot.answer({...trial,landLon:73}),'conflicts');
  assert.throws(()=>context.Pilot.prepare([], 'A'),/eight cases/);
});

if(process.env.GHI_TABLE)test('both orders swap stations without revealing published corrections or controls',()=>{
  const {rows}=parse(fs.readFileSync(process.env.GHI_TABLE,'utf8'));
  const {prepare,answer,report}=context.Pilot;
  const a=prepare(rows,'A'),b=prepare(rows,'B');
  assert.equal(new Set(a.map(t=>t.id)).size,8);
  assert.throws(()=>report(a,[],rows),/Finish/);
  const flags=screen(rows,limits).byId;
  a.forEach((t,i)=>{
    assert.equal(t.id,b[i].id);
    assert.notEqual(t.method,b[i].method);
    assert.ok(!['wfrs_neele','saba_watra','brba_altum','goda_ruixx'].includes(t.id));
    assert.deepEqual(Object.keys(t).sort(),['distance','id','landLat','landLon','lat','limit','lon','method','quadrant']);
  });
  for(const method of ['Table','Lens']){
    const cases=Array.from(a).filter(t=>t.method===method);
    assert.deepEqual(cases.map(t=>flags.get(t.id)).sort(),['area','both','distance','neither']);
    assert.deepEqual(cases.map(answer).sort(),['conflicts','conflicts','supports','unresolved']);
  }
  const scripted=a.map((trial,i)=>({decision:answer(trial),confidence:'high',action:'unresolved',reason:'test',seconds:10+i}));
  scripted[4].decision='supports';
  scripted[4].action='check';
  const {summary}=report(a,scripted,rows);
  assert.deepEqual({...summary[0]},{method:'Table',count:4,minutes:52/60,medianCorrectSeconds:12,
    errors:1,falseCertainty:1,unresolved:3,disagreements:1});
  assert.equal(summary[1].errors,0);
  assert.equal(summary[1].medianCorrectSeconds,14);
  const run=(order,plan)=>({format:'station-pilot-1',order,practice:false,interruptions:0,
    cases:plan.map((trial,i)=>({trial,response:{...scripted[i]}}))});
  const first=run('A',a),second=run('B',b);
  second.cases[4].response.decision='conflicts';
  second.cases[4].response.action='defer';
  second.cases[0].response.seconds=8;
  const comparison=context.Pilot.compareRuns([first,second],rows);
  assert.equal(comparison.findings,1);
  assert.equal(comparison.actions,1);
  assert.equal(comparison.matched,7);
  assert.equal(comparison.faster,1);
  assert.throws(()=>context.Pilot.compareRuns([first,first],rows),/one order/);
  assert.throws(()=>context.Pilot.compareRuns([first,{...second,practice:true}],rows),/practice/);
  second.cases[0].response.seconds=-2;
  assert.throws(()=>context.Pilot.compareRuns([first,second],rows),/Invalid response/);
});

// Optional full-table audit without distributing a station file.
if(process.env.GHI_TABLE)test('GHI v2301 full station audit',()=>{
  const data=parse(fs.readFileSync(process.env.GHI_TABLE,'utf8'));
  assert.equal(data.rows.length,645);
  assert.equal(new Set(data.rows.map(r=>r.id)).size,645);
  assert.deepEqual({...data.groups},{G1:213,G2:259,G3:173});
  assert.equal(data.screening.length,472);
  const expected=[
    [38,161,21,252],[48,87,11,326],[53,48,6,365],
    [14,175,7,276],[18,95,3,356],[20,53,1,398],
    [5,181,1,285],[5,97,1,369],[6,54,0,412]
  ];
  for(const km of [0.5,1,2])for(const percent of [5,10,20]){
    const {counts,byId}=screen(data.rows,{km,percent});
    // Totals can conceal two stations swapping classifications.
    assert.equal(byId.size,472);
    for(const {id,group,values} of data.rows){
      if(group==='G3'){assert.ok(!byId.has(id));continue}
      const index=Number(values.ghi_reloc>km)+2*Number(Math.abs(values.discGC)>percent/100);
      assert.equal(byId.get(id),['neither','distance','area','both'][index],id);
    }
    assert.deepEqual([counts.distance,counts.area,counts.both,counts.neither],expected.shift());
    assert.equal(counts.missing,0);
  }
  const result=screen(data.rows,limits);
  assert.equal(result.flagged,116);
  for(const [id,bucket] of Object.entries({wfrs_neele:'neither',saba_watra:'distance',brba_altum:'area',goda_ruixx:'both'}))
    assert.equal(result.byId.get(id),bucket);
  assert.equal(data.rows.filter(r=>r.values.cwc_area===null).length,12);
  assert.equal(data.rows.filter(r=>r.values.merit_area===null).length,2);
  assert.equal(data.rows.filter(r=>r.values.merit_area===0).length,34);
  const [town,dam]=context.Stations.comparisonIds.map(id=>compare(data.rows.find(r=>r.id===id)));
  assert.ok(town.landmark.east<0&&town.ghi.east>0&&town.ghi.north<0);
  assert.ok(dam.landmark.north>0.55&&dam.ghi.north<0&&dam.ghi.east<0);
  assert.equal(town.difference.toFixed(1),'-83.6');
  assert.equal(dam.difference.toFixed(1),'63.4');
  assert.equal(town.percent.toFixed(2),'-1.97');
  assert.equal(dam.percent.toFixed(2),'5.69');
  for(const [id,landmark,move,area] of [['wfrs_neele',3.68,0.32,4234],['saba_watra',1.2,1.07,1114]]){
    const {values}=data.rows.find(r=>r.id===id);
    assert.deepEqual([values.ghi_lmark_dist,values.ghi_reloc,values.cwc_area],[landmark,move,area]);
  }
});
