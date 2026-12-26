namespace Teaching {
  function valley(i:number,height:number){
    const rows=LensCase.heights.map(row=>Array.from<number>(row));
    rows[Math.floor(i/5)]![i%5]=height;
    return rows;
  }
  // Fixed seeds. Version the response format when prompts or terrain change.
  export const seeds=[
    {id:'WL1',title:'Twin Valleys · Reed',grid:valley(13,1),source:3,gauge:23,
      setup:'C4 was lowered from 2 to 1. The map shows the new heights.',
      hint:'Compare the heights of C4 and D4. Does a level step count as downhill?',
      why:'C4 and D4 are level. C4 has no lower neighbor, so the route stops before Reed.'},
    {id:'WL2',title:'Twin Valleys · Pine',grid:valley(7,3),source:5,gauge:21,
      setup:'B3 was lowered from 7 to 3. No tie direction has been chosen.',
      hint:'At B2, compare the east and south slopes. Follow each steepest option.',
      why:'B2 can send the drop east or south at slope 1. One route misses Pine. The heights alone leave the outcome unresolved.'},
    {id:'WL3',title:'Transfer · Stone Creek',grid:[[9,3,9],[2,9,2],[9,1,9]],source:1,gauge:7,
      setup:'Use the same rule on a new terrain. No tie direction has been chosen.',
      hint:'Keep following each branch after the first step. Compare where they end.',
      why:'Both diagonal choices at A2 drop 1 over √2. They rejoin at C2, so the first direction is uncertain but the destination is certain.'}
  ];
  export type Seed=typeof seeds[number];
  export const options=['must','might','cannot'];
  export function key(seed:Seed){
    const cells=D8.route(seed.grid);
    const result=D8.uncertainty(cells,seed.gauge);
    // Enumerate only the tiny, curated examples to show reconverging paths too.
    function paths(i:number):number[][]{
      const next=result.choices[i]!;
      if(i===seed.gauge||!next.length)return [[i]];
      return next.flatMap(j=>paths(j).map(path=>[i,...path]));
    }
    return {answer:result.status[seed.source]!,paths:paths(seed.source)};
  }
  export function read(value:unknown){
    if(!value||typeof value!=='object')throw new Error('Invalid response');
    const {format,id,choice,reason,hint,practice}=value as Record<string,unknown>;
    const seed=seeds.find(s=>s.id===id);
    if(format!=='watershed-teaching-1'||!seed||typeof choice!=='string'||!options.includes(choice)||
       typeof reason!=='string'||!reason.trim()||reason.length>600||
       typeof hint!=='boolean'||typeof practice!=='boolean')throw new Error('Invalid teaching response');
    return {format,id:seed.id,choice,reason:reason.trim(),hint,practice};
  }
}
