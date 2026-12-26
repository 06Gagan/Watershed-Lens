namespace Pilot {
  // One pair per screening stratum. These notes are exercises, not observations.
  const pairs=[
    ['goda_kapsi','narm_dahiw','SE',1],
    ['cauv_chunc','goda_saiga','SW',1],
    ['narm_maalp','penn_rayac','SW',3],
    ['goda_cherr','sube_jaypu','SW',2]
  ] as const;
  const sequence=[0,3,4,7,2,5,6,1];
  export type Answer='supports'|'conflicts'|'unresolved';
  export interface Response {
    decision:Answer;
    confidence:'low'|'medium'|'high';
    action:'check'|'defer'|'unresolved';
    reason:string;
    seconds:number;
  }
  export function prepare(rows:readonly Stations.Station[],order:'A'|'B'){
    const plan=sequence.map((n,i)=>{
      const [one,two,quadrant,limit]=pairs[Math.floor(n/2)]!;
      const row=rows.find(r=>r.id===(n%2?two:one));
      if(!row||row.group==='G3')throw new Error('Load the full GHI v2301 table to include all eight cases.');
      const v=row.values;
      const hidden=n===4||n===5;
      if(v.cwc_lat===null||v.cwc_lon===null||v.ghi_lmark_dist===null||
        v.ghi_lmark_lat===null||v.ghi_lmark_lon===null||v.ghi_reloc===null||v.discGC===null)
        throw new Error('The pilot requires complete source measurements.');
      // Explicit allowlist. No names, correction fields, groups or derived flags.
      return {method:(i%2===0)===(order==='A')?'Table':'Lens',id:row.id,
        lat:v.cwc_lat,lon:v.cwc_lon,landLat:hidden?null:v.ghi_lmark_lat,
        landLon:hidden?null:v.ghi_lmark_lon,distance:v.ghi_lmark_dist,quadrant,limit};
    });
    return plan;
  }
  type Trial=ReturnType<typeof prepare>[number];
  export function answer(t:Trial):Answer{
    if(t.distance>t.limit)return 'conflicts';
    if(t.landLat===null||t.landLon===null)return 'unresolved';
    const north=t.landLat-t.lat,east=t.landLon-t.lon;
    return north!==0&&east!==0&&(north>0?'N':'S')+(east>0?'E':'W')===t.quadrant?'supports':'conflicts';
  }
  export function report(plan:Trial[],responses:Response[],rows:readonly Stations.Station[]){
    if(plan.length!==8||responses.length!==8)throw new Error('Finish all eight decisions before revealing results.');
    const flags=Stations.screen(rows,{km:1,percent:10}).byId;
    const cases=plan.map((trial,i)=>{
      const response=responses[i]!,expected=answer(trial);
      const wrong=response.decision!==expected;
      const bucket=flags.get(trial.id);
      return {trial,response,expected,bucket,wrong,
        falseCertainty:wrong&&response.decision!=='unresolved'&&response.confidence==='high',
        disagreement:response.action==='unresolved'?null:(response.action==='check')!==(bucket!=='neither')};
    });
    const summary=['Table','Lens'].map(method=>{
      const set=cases.filter(c=>c.trial.method===method);
      const times=set.filter(c=>!c.wrong).map(c=>c.response.seconds).sort((a,b)=>a-b);
      const mid=Math.floor(times.length/2);
      return {method,count:set.length,minutes:set.reduce((s,c)=>s+c.response.seconds,0)/60,
        medianCorrectSeconds:!times.length?null:times.length%2?times[mid]!:(times[mid-1]!+times[mid]!)/2,
        errors:set.filter(c=>c.wrong).length,falseCertainty:set.filter(c=>c.falseCertainty).length,
        unresolved:set.filter(c=>c.response.action==='unresolved').length,
        disagreements:set.filter(c=>c.disagreement===true).length};
    });
    return {cases,summary};
  }

  // Recompute from the active dataset. Never trust scores supplied in a file.
  export function compareRuns(files:unknown[],rows:readonly Stations.Station[]){
    const orders=new Set<string>();
    const runs=files.map(file=>{
      if(!file||typeof file!=='object')throw new Error('Invalid run.');
      const {format,order,practice,interruptions,cases}=file as Record<string,unknown>;
      if(format!=='station-pilot-1'||(order!=='A'&&order!=='B')||orders.has(order)||
        !Array.isArray(cases)||cases.length!==8)throw new Error('Choose one order A and one order B run.');
      if(practice!==false||interruptions!==0)throw new Error('Exclude practice and interrupted runs from timed comparisons.');
      orders.add(order);
      const plan=prepare(rows,order);
      const responses=plan.map((trial,i)=>{
        const item=cases[i],r=item?.response;
        if(!item?.trial||Object.entries(trial).some(([key,value])=>item.trial[key]!==value)||
          !r||!['supports','conflicts','unresolved'].includes(r.decision)||
          !['high','medium','low'].includes(r.confidence)||!['check','defer','unresolved'].includes(r.action)||
          typeof r.reason!=='string'||!r.reason.trim()||r.reason.length>600||
          !Number.isFinite(r.seconds)||r.seconds<0)throw new Error('Invalid response or station evidence mismatch.');
        return r as Response;
      });
      return report(plan,responses,rows);
    });
    if(runs.length!==2)throw new Error('Two runs required.');
    let findings=0,actions=0,matched=0,faster=0;
    runs[0]!.cases.forEach((a,i)=>{
      const b=runs[1]!.cases[i]!;
      if(a.response.decision!==b.response.decision)findings++;
      if(a.response.action!==b.response.action)actions++;
      if(!a.wrong&&!b.wrong){
        matched++;
        const [lens,table]=a.trial.method==='Lens'?[a,b]:[b,a];
        if(lens.response.seconds<table.response.seconds)faster++;
      }
    });
    const totals=['Table','Lens'].map((method,i)=>{
      const a=runs[0]!.summary[i]!,b=runs[1]!.summary[i]!;
      return {method,minutes:a.minutes+b.minutes,errors:a.errors+b.errors,
        falseCertainty:a.falseCertainty+b.falseCertainty,unresolved:a.unresolved+b.unresolved};
    });
    return {findings,actions,matched,faster,totals};
  }
}
