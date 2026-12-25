// Version 1 supports the fixed Twin Valleys lesson. No files or URLs are resolved.
namespace LensCase {
  export const heights = [
    [9,5,8,4,9], [8,4,7,3,8], [7,3,6,2,7], [6,2,5,1,6], [5,1,4,0,5]
  ] as const;
  export const maxBytes = 65536;
  export const engine = 'lens-d8-1';
  const schema = 'watershed-lens/1';
  const model = {
    terrain:'Twin Valleys', heights, coordinates:'zero-based row-major, A1 top left',
    units:'synthetic heights, cell widths, contributing cells including self',
    routing:'strict D8, no fill, first steepest clockwise from north',
    search:'inclusive center distance, limit is squared radius, path includes pin',
    ranking:'nearest then larger count or largest then nearer, final tie row-major',
    fixedGauge:21
  };
  interface Investigation {
    source:number; baseline:number; radius:number; from:number; to:number;
    pin:number; limit:number; minimum:number; rule:string; landmark:number|null;
    facts:(D8.Landmark & {reference:string})[]; skipped:number[];
  }
  interface View {
    tab:string; layer:string; labels:boolean; cell:number; step:number;
    depth:string; scan:number; inspector:boolean;
  }
  function requireValid(ok:unknown, message:string): asserts ok {
    if (!ok) throw new Error(message);
  }
  function keys(value:unknown, names:string) {
    const allowed = names.split(' ');
    requireValid(value && typeof value==='object' && !Array.isArray(value) &&
      Object.keys(value).length===allowed.length &&
      allowed.every(k=>Object.prototype.hasOwnProperty.call(value,k)), 'Missing or unexpected case fields.');
  }
  function plain(value:unknown,max:number) {
    requireValid(typeof value==='string' && value.length<=max &&
      !/[<>\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value),'Use plain text within the length limits, without angle brackets.');
  }
  function cell(i:number) { return Number.isInteger(i) && i>=0 && i<25; }
  const limits = new Set(heights.flat().map((_,i)=>(i%5)**2+Math.floor(i/5)**2));
  function validate(a:Investigation,v:View,notes:string) {
    keys(a,'source baseline radius from to pin limit minimum rule landmark facts skipped');
    keys(v,'tab layer labels cell step depth scan inspector');
    plain(notes,1000);
    requireValid([a.source,a.from,a.to,a.pin,v.cell].every(cell) &&
      [16,21].includes(a.baseline) && [1,2].includes(a.radius) && limits.has(a.limit) &&
      Number.isInteger(a.minimum) && a.minimum>=1 && a.minimum<=25 &&
      ['nearest','largest','downstream'].includes(a.rule),'Invalid cell or search setting.');
    requireValid(Array.isArray(a.facts) && a.facts.length<=25 && Array.isArray(a.skipped) &&
      a.skipped.length<=25,'Invalid evidence list.');
    const seen = new Set<number>();
    for (const f of a.facts) {
      keys(f,'source rule reference');
      requireValid(cell(f.source) && !seen.has(f.source) &&
        ['unknown','required','excluded'].includes(f.rule),'Invalid or duplicate landmark.');
      seen.add(f.source);
      plain(f.reference,160);
    }
    requireValid((a.landmark===null || seen.has(a.landmark)) &&
      new Set(a.skipped).size===a.skipped.length &&
      a.skipped.every(i=>a.facts.some(f=>f.source===i && f.rule==='unknown')),'Invalid skipped or traced landmark.');
    requireValid(['inspect','compare','outlets','rules'].includes(v.tab) &&
      ['Arrows','Elevation','Count','D8 codes'].includes(v.layer) &&
      ['arrow','math','code'].includes(v.depth) && typeof v.labels==='boolean' &&
      typeof v.inspector==='boolean' && Number.isInteger(v.step) && v.step>=0 &&
      Number.isInteger(v.scan) && v.scan>=0,'Invalid view settings.');
  }

  export function capture(a:Investigation,v:View,notes:string) {
    validate(a,v,notes);
    const cells=D8.route(heights), flow=D8.accumulate(cells);
    const path=D8.trace(cells,a.source);
    requireValid(v.step<path.length && v.scan<=cells[v.cell]!.neighbors.length,'Invalid replay step.');
    const sweep=D8.outletSweep(cells,flow,5,a.pin,a.minimum);
    const picks=D8.outletsAt(sweep,a.limit);
    const pool=sweep.pool.slice(0,picks.size);
    const advice=D8.adviseEvidence(flow,pool.map(p=>p.index),a.facts,a.skipped);
    const candidates=advice.rows.map((row,i)=>({
      gauge:row.gauge, count:pool[i]!.count, distance2:pool[i]!.distance2,
      hits:row.hits, failures:row.failures
    }));
    const comparison=D8.compareWatersheds(flow,a.from,a.to);
    const results={
      path, pinPath:sweep.path, nearest:picks.nearest, largest:picks.largest, downstream:picks.downstream,
      candidates, fits:candidates.filter(p=>!p.failures.length).map(p=>p.gauge),
      status:advice.kind, question:advice.kind==='question'?advice.source:null,
      conflict:advice.kind==='conflict'?advice.conflict.map(f=>f.source):[],
      pinePick:D8.rankOutlets(flow.counts,5,21,a.radius)[0]!.index,
      comparison:[comparison.shared.size,comparison.lost.size,comparison.gained.size,comparison.outside.size]
    };
    return {schema,engine,model,analysis:a,view:v,notes,results};
  }
  type Snapshot=ReturnType<typeof capture>;

  // Compare by field, independent of JSON property order. The trusted shape
  // bounds traversal depth. Imported results never drive the map or report.
  function same(expected:unknown, value:unknown):boolean {
    if (!expected || typeof expected!=='object') return expected===value;
    if (!value || typeof value!=='object' || Array.isArray(value)!==Array.isArray(expected)) return false;
    return Object.keys(value).length===Object.keys(expected).length &&
      Object.entries(expected).every(([k,v])=>same(v,(value as Record<string,unknown>)[k]));
  }
  export function replay(text:string) {
    requireValid(text.length<=maxBytes,'Case exceeds the size limit.');
    let saved:Snapshot;
    try {
      saved=JSON.parse(text,(_key,value)=>{
        if (typeof value==='number' && !Number.isFinite(value)) throw new Error();
        if (typeof value==='string' && /[<>]/.test(value)) throw new Error();
        return value;
      });
    } catch { throw new Error('Invalid JSON, markup or numeric value.'); }
    keys(saved,'schema engine model analysis view notes results');
    requireValid(saved.schema===schema,'Unsupported case format.');
    requireValid(same(model,saved.model),'Unsupported terrain or model. Expected the original 5×5 Twin Valleys grid.');
    requireValid(typeof saved.engine==='string' && /^[a-zA-Z0-9.-]{1,48}$/.test(saved.engine),'Invalid engine identifier.');
    const current=capture(saved.analysis,saved.view,saved.notes);
    const changes=Object.entries(current.results).filter(([key,value])=>
      !same(value,saved.results?.[key as keyof Snapshot['results']])).map(([key])=>key);
    requireValid(saved.results && typeof saved.results==='object' && !Array.isArray(saved.results),'Missing saved results.');
    keys(saved.results,Object.keys(current.results).join(' '));
    return {current,changes,previousEngine:saved.engine};
  }

  const label=(i:number|null)=>i===null?'None':'ABCDE'[Math.floor(i/5)]!+(i%5+1);
  // Only fixed labels and calculated fields enter the spreadsheet.
  export function csv(s:Snapshot) {
    const a=s.analysis,r=s.results;
    const lines=[['reported','radius_squared','minimum_count','candidate','distance_squared','count',
      'nearest','largest','first_downstream','consistent','failed_landmarks',
      ...a.facts.map(f=>label(f.source)+'_'+f.rule)]];
    for (const p of r.candidates) {
      lines.push([label(a.pin),String(a.limit),String(a.minimum),label(p.gauge),String(p.distance2),String(p.count),
        ...[r.nearest,r.largest,r.downstream].map(i=>i===p.gauge?'yes':'no'),
        p.failures.length?'no':'yes',p.failures.map(label).join(' '),...p.hits.map(hit=>hit?'yes':'no')]);
    }
    return lines.map(row=>row.join(',')).join('\r\n')+'\r\n';
  }

  export function report(s:Snapshot) {
    const a=s.analysis,r=s.results;
    const route=(path:readonly number[])=>path.map(label).join(' → ');
    const cells=D8.route(heights);
    return [
      'Twin Valleys · Synthetic 5×5 terrain · '+s.engine,
      'Reported gauge '+label(a.pin)+' · radius '+Math.sqrt(a.limit).toFixed(3)+' cell widths (√'+a.limit+') · minimum '+a.minimum+' cells including self',
      'Reported path: '+route(r.pinPath),
      'Nearest '+label(r.nearest)+' · Largest '+label(r.largest)+' · First downstream '+label(r.downstream),
      '', 'Evidence and modeled paths',
      ...a.facts.map(f=>label(f.source)+' · '+f.rule+(a.skipped.includes(f.source)?' (skipped)':'')+
        ' · '+(f.reference||'No source recorded')+'\n'+route(D8.trace(cells,f.source))),
      '', 'Candidate review',
      ...r.candidates.map(p=>label(p.gauge)+' · '+p.count+' cells · '+
        (p.failures.length?'conflicts with '+p.failures.map(label).join(', '):'consistent')),
      !r.candidates.length?'No eligible cell. Check the search settings.':
        r.fits.length?'Remaining: '+r.fits.map(label).join(', '):'No match. Review '+r.conflict.map(label).join(', ')+'.',
      r.question===null?'':'Next question: should '+label(r.question)+' reach the gauge?',
      '', 'Additional checks',
      'Drop: '+route(r.path),
      'Pine search · radius '+a.radius+' · proposal '+label(r.pinePick)+' · reference '+label(a.baseline),
      label(a.from)+' → '+label(a.to)+' · shared / lost / gained / outside: '+r.comparison.join(' / '),
      '', 'Notes',s.notes||'None','', 'Routing method · '+model.routing+'.',
      'A match depends on the evidence and search limits. Counts measure contributing cells, not discharge.'
    ].join('\n');
  }
}
