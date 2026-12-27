// A local crossing ends at the first cell on the rim. No cropped edge is
// treated as a physical outlet or used to make a downhill decision.
namespace Scenario {
  type Board={heights:number[],start:number,goal:number,budget:number,locked:number[]};
  export type Case=Board&({version:1}|{version:2|3,seed:number|null,grading:'reach'|'minimum'});
  export const inside=(i:number)=>Number.isInteger(i)&&i>=6&&i<=18&&i%5!==0&&i%5!==4;
  export const rim=(i:number)=>Number.isInteger(i)&&i>=0&&i<25&&!inside(i);
  export const editable=(c:Case,i:number)=>inside(i)&&i!==c.start&&!c.locked.includes(i);
  const valid=new Uint8Array(25).fill(1);

  export function windowAt(width:number,height:number,z:ArrayLike<number>,mask:ArrayLike<number>,center:number):Case{
    const r=Math.floor(center/width),col=center%width;
    if(!Number.isInteger(center)||r<2||col<2||r>=height-2||col>=width-2)
      throw new Error('Pick a pixel at least two cells inside the grid.');
    const heights=Array.from({length:25},(_,i)=>{
      const j=center+(Math.floor(i/5)-2)*width+i%5-2;
      if(!mask[j]||!Number.isFinite(z[j]))throw new Error('Choose a 5 × 5 window without missing heights.');
      return z[j]!;
    });
    return {version:1,heights,start:12,goal:23,budget:3,locked:[]};
  }

  function validate(c:Case){
    if(!c||(c.version!==1&&c.version!==2&&c.version!==3)||
      (c.version!==1&&((c.grading!=='reach'&&c.grading!=='minimum')||
        (c.seed!==null&&(!Number.isInteger(c.seed)||c.seed<1||c.seed>999999))))||
      !Array.isArray(c.heights)||c.heights.length!==25||
      !c.heights.every(x=>Number.isFinite(x)&&Math.fround(x)===x)||
      !inside(c.start)||!rim(c.goal)||!Number.isInteger(c.budget)||c.budget<1||c.budget>10||
      !Array.isArray(c.locked)||c.locked.length>8||new Set(c.locked).size!==c.locked.length||
      !c.locked.every(i=>inside(i)&&i!==c.start))
      throw new Error('Invalid scenario. Check the 25 heights, start, goal, locks and budget.');
  }

  function trace(c:Case,z:Float32Array){
    let i=c.start;
    const path=[i];
    while(inside(i)){
      const {targets,best}=TerrainGrid.split(5,5,z,valid,i,'d8');
      if(best<0)break;
      i=targets[best]!;path.push(i);
    }
    return path;
  }

  export type Edit={cell:number,delta:number};
  const costOf=(edit:Edit)=>Math.abs(edit.delta);

  type Plan=Edit&{second?:Edit,cost:number,path:number[]};

  // An off-path cell can only divert the current trace by becoming a
  // downhill neighbor. Keep uncertain cases (including slope ties) for D8.
  function mayDivert(path:number[],z:Float32Array,j:number,delta:number){
    if(path.includes(j))return true;
    if(delta>0)return false;
    const lowered=Math.fround(z[j]!+delta);
    for(const i of path)if(inside(i)&&lowered<z[i]!&&
      Math.abs(i%5-j%5)<=1&&Math.abs(Math.floor(i/5)-Math.floor(j/5))<=1)return true;
    return false;
  }

  function validateError(error:number){
    if(!Number.isFinite(error)||error<0||error>1)
      throw new Error('Use an elevation error between 0 and 1 m.');
  }

  // For each step make the intended neighbor as high as possible and
  // all competitors as low as possible. For fixed neighbor heights each
  // signed slope difference is affine in the shared source elevation.
  // Both source endpoints therefore suffice, including diagonal steps.
  function stability(c:Case,z:Float32Array,path:number[],error:number){
    const low=Float32Array.from(z,h=>h-error);
    for(let k=0;k+1<path.length;k++){
      const at=path[k]!,expected=path[k+1]!;
      const worst=low.slice();
      worst[expected]=z[expected]!+error;
      for(const sign of [-1,1]){
        worst[at]=z[at]!+sign*error;
        const {best,targets}=TerrainGrid.split(5,5,worst,valid,at,'d8');
        const next=best<0?null:targets[best]!;
        if(next!==expected){
          const example=trace(c,worst);
          return {stable:false as const,at,expected,next,example,sourceSign:sign,
            stillReaches:example[example.length-1]===c.goal};
        }
      }
    }
    return {stable:true as const};
  }

  // Generation needs every reachable goal, so only a single-goal search
  // may use the cost of a solution to prune more expensive branches.
  function scan(c:Case,allGoals=false,error?:number){
    const z=new Float32Array(c.heights),before=trace(c,z);
    const cells=Array.from({length:25},(_,i)=>i).filter(i=>editable(c,i));
    const goals=new Set<number>(),optimal:Plan[]=[],branches:Plan[]=[];
    let checked=0,byCost=0,byRoute=0,best=Infinity;

    function record(plan:Plan){
      checked++;
      const end=plan.path[plan.path.length-1]!;
      if(!rim(end)||end===before[before.length-1])return;
      if(allGoals){goals.add(end);return}
      if(end!==c.goal||plan.cost>best)return;
      if(error!==undefined&&!stability(c,z,plan.path,error).stable)return;
      if(plan.cost<best){best=plan.cost;optimal.length=0}
      optimal.push(plan);
    }

    // Keep all singles, even expensive ones. A feasible single proves a
    // second cell is optional even if the cheapest solution uses two.
    for(let size=1;size<=c.budget;size++)for(const cell of cells){
      for(const delta of [-size,size]){
        z[cell]=c.heights[cell]!+delta;
        const plan={cell,delta,cost:size,path:trace(c,z)};
        record(plan);
        z[cell]=c.heights[cell]!;
        if(c.version===3&&size<c.budget)branches.push(plan);
      }
    }
    const singleWorks=optimal.length>0;
    for(const first of branches){
      const {cell,delta,cost}=first;
      z[cell]=c.heights[cell]!+delta;
      for(const j of cells)if(j>cell){
        const remaining=c.budget-cost;
        for(let d=1;d<=remaining;d++){
          // All larger magnitudes in this branch are also too expensive.
          if(cost+d>best){byCost+=2*(remaining-d+1);break}
          for(const change of [-d,d]){
            // An edit leaving the nominal route unchanged may protect it
            // from errors. Retain those pairs when the first edit succeeds.
            const protect=error!==undefined&&first.path[first.path.length-1]===c.goal;
            if(!protect&&!mayDivert(first.path,z,j,change)){byRoute++;continue}
            z[j]=c.heights[j]!+change;
            record({cell,delta,second:{cell:j,delta:change},cost:cost+d,path:trace(c,z)});
            z[j]=c.heights[j]!;
          }
        }
      }
      z[cell]=c.heights[cell]!;
    }
    return {before,checked,byCost,byRoute,total:checked+byCost+byRoute,goals,
      already:before[before.length-1]===c.goal,minimum:best===Infinity?null:best,
      requiresPair:optimal.length>0&&!singleWorks,optimal};
  }

  export function solve(c:Case){
    validate(c);
    const {goals,...result}=scan(c);
    return result;
  }

  export function robust(c:Case,error:number){
    validate(c);
    validateError(error);
    const {optimal,minimum,checked}=scan(c,false,error);
    return {optimal,minimum,checked};
  }

  export function stress(c:Case,edit:Edit&{second?:Edit},error:number){
    validateError(error);
    const {z}=editedGrid(c,edit.cell,edit.delta,edit.second);
    const path=trace(c,z);
    if(path[path.length-1]!==c.goal)throw new Error('First reach the goal on the recorded heights.');
    return stability(c,z,path,error);
  }

  export function generate(c:Case,seed:number){
    validate(c);
    if(!Number.isInteger(seed)||seed<1||seed>999999)throw new Error('Use a whole seed from 1 to 999999.');
    const pairs:{start:number,goal:number}[]=[];
    for(let start=6;start<=18;start++)if(inside(start)&&!c.locked.includes(start)){
      const {goals}=scan({...c,start},true);
      for(const goal of [...goals].sort((a,b)=>a-b))pairs.push({start,goal});
    }
    if(!pairs.length)throw new Error('No solvable pairs. Increase the budget, unlock cells or try another window.');
    const index=(seed-1)%pairs.length;
    const challenge:Case={version:c.version===3?3:2,seed,grading:c.version===1?'reach':c.grading,
      heights:c.heights.slice(),locked:c.locked.slice(),budget:c.budget,...pairs[index]!};
    return {challenge,index,count:pairs.length};
  }

  function editedGrid(c:Case,cell:number,delta:number,second?:Edit){
    validate(c);
    if(second&&(c.version!==3||second.cell===cell))
      throw new Error('A second edit needs a different cell and a two-cell challenge.');
    const z=new Float32Array(c.heights);
    let cost=0;
    for(const edit of second?[{cell,delta},second]:[{cell,delta}]){
      if(!editable(c,edit.cell)||!Number.isInteger(edit.delta)||edit.delta===0||Math.abs(edit.delta)>c.budget)
        throw new Error('Pick an unlocked interior cell and a nonzero whole-metre edit within budget.');
      z[edit.cell]=z[edit.cell]!+edit.delta;
      cost+=costOf(edit);
    }
    if(cost>c.budget)throw new Error('The combined change exceeds the budget.');
    return {z,cost};
  }

  export function attempt(c:Case,cell:number,delta:number,second?:Edit){
    const {z,cost}=editedGrid(c,cell,delta,second);
    const path=trace(c,z);
    return {cell,delta,second,cost,path,success:path[path.length-1]===c.goal};
  }

  // Inspect only the submitted trial. The search never builds explanations.
  function explain(c:Case,before:number[],trial:ReturnType<typeof attempt>){
    const {cell,delta,second,path}=trial;
    const original=new Float32Array(c.heights),{z}=editedGrid(c,cell,delta,second);
    const edits=second?[{cell,delta},second]:[{cell,delta}];
    // A missing successor means that the drop stopped inside the window.
    const pivot=before.find((i,k)=>inside(i)&&before[k+1]!==path[k+1]);
    const nearby=(i:number,j:number)=>Math.abs(i%5-j%5)<=1&&
      Math.abs(Math.floor(i/5)-Math.floor(j/5))<=1;
    const affected=before.find(i=>inside(i)&&edits.some(e=>nearby(i,e.cell)));
    const at=pivot??affected??c.start;
    function decision(grid:Float32Array){
      const {targets,best,tied}=TerrainGrid.split(5,5,grid,valid,at,'d8');
      return {next:best<0?null:targets[best]!,tied};
    }
    const neighbors=[-5,-4,1,6,5,4,-1,-6].map((offset,k)=>{
      const target=at+offset,distance=k%2?Math.SQRT2:1;
      function measure(grid:Float32Array){
        const drop=grid[at]!-grid[target]!;
        return {drop,slope:drop/distance};
      }
      return {target,distance,before:measure(original),after:measure(z)};
    });
    const alone=second?edits.map(e=>attempt(c,e.cell,e.delta)):[];
    return {at,changed:pivot!==undefined,nearby:affected!==undefined,
      before:decision(original),after:decision(z),neighbors,alone};
  }

  export function grade(c:Case,cell:number,delta:number,second?:Edit){
    const trial=attempt(c,cell,delta,second);
    const {minimum,before}=solve(c);
    if(minimum===null)throw new Error('Choose a solvable challenge first.');
    const optimal=trial.success&&trial.cost===minimum;
    return {...trial,explanation:explain(c,before,trial),optimal,accepted:trial.success&&(c.version===1||c.grading==='reach'||optimal)};
  }

  export function read(text:string):Case{
    if(text.length>8192)throw new Error('Scenario exceeds 8 KiB.');
    const data=JSON.parse(text);
    const keys=data?.version!==1?'budget,goal,grading,heights,locked,seed,start,version':'budget,goal,heights,locked,start,version';
    if(!data||Object.keys(data).sort().join(',')!==keys)
      throw new Error('Expected a Watershed Lens scenario file.');
    if(solve(data).minimum===null)throw new Error('The file needs a solvable goal that requires an edit.');
    if(data.version!==1&&data.seed!==null){
      const {challenge}=generate(data,data.seed);
      if(data.start!==challenge.start||data.goal!==challenge.goal)
        throw new Error('The saved seed does not reproduce the start and goal.');
    }
    return data;
  }
}
