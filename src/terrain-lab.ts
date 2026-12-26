// Teaching sandbox. The case reader and the outlet investigator use D8.route only.
namespace TerrainLab {
  export const examples = [
    {id:'twin-valleys',name:'Twin Valleys',heights:LensCase.heights,source:7},
    {id:'north',name:'Three columns',heights:[[7,0,7],[8,2,8],[9,4,9],[10,6,10]],source:10},
    {id:'diagonal',name:'Diagonal',heights:[[11,11,11],[11,10,6],[11,11,4]],source:4},
    {id:'junction',name:'Junction',heights:Junction.heights,source:1},
    {id:'tie',name:'Equal slopes',heights:[[8,4,8],[8,6,4],[8,8,8]],source:4},
    {id:'pit',name:'Pit',heights:[[6,5,6],[5,1,5],[6,5,6]],source:4},
    {id:'flat',name:'Flat',heights:[[4,4],[4,4]],source:0}
  ] as const;

  // Deliberate misconception: ignore the distance to a diagonal neighbor.
  function rawDrop(cells: readonly D8.Cell[]): D8.Cell[] {
    return cells.map(cell=>{
      const lower=cell.neighbors.filter(n=>n.drop>0);
      if(!lower.length)return cell;
      const receiver=lower.reduce((best,n)=>n.drop>best.drop?n:best);
      return {...cell,receiver,tied:lower.some(n=>n!==receiver&&n.drop===receiver.drop)};
    });
  }

  function run(cells: readonly D8.Cell[]){
    const flow=D8.accumulate(cells);
    const end:number[]=[];
    for(let k=flow.order.length-1;k>=0;k--){
      const i=flow.order[k]!, next=cells[i]!.receiver;
      end[i]=next?end[next.index]!:i;
    }
    return {cells,flow,end};
  }

  export function compare(heights:readonly (readonly number[])[]){
    const slope=run(D8.route(heights));
    const raw=run(rawDrop(slope.cells));
    return {slope,raw,...differences(slope,raw)};
  }

  type Run = ReturnType<typeof run>;
  function differences(before:Run,after:Run){
    const arrows:number[]=[], destinations:number[]=[], counts:number[]=[];
    before.cells.forEach((cell,i)=>{
      if(cell.receiver?.index!==after.cells[i]!.receiver?.index)arrows.push(i);
      if(before.end[i]!==after.end[i])destinations.push(i);
      if(before.flow.counts[i]!==after.flow.counts[i])counts.push(i);
    });
    return {arrows,destinations,counts};
  }

  // Compare one height against the original grid. Never layer edits or mix in raw drop.
  export class Edit {
    private readonly history:{index:number,height:number}[]=[];
    readonly before:Run;
    private state:{index:number,height:number,after:Run,changes:ReturnType<typeof differences>};
    constructor(private readonly grid:readonly (readonly number[])[],index:number){
      this.before=run(D8.route(grid));
      this.state=this.calculate(index,this.original(index));
    }
    original(index:number){
      if(!Number.isInteger(index)||!this.before.cells[index])throw new RangeError('Invalid terrain cell');
      return this.before.cells[index]!.height;
    }
    private calculate(index:number,height:number){
      const initial=this.original(index);
      let after=this.before;
      if(height!==initial){
        const width=this.grid[0]!.length;
        const copy=this.grid.map(row=>[...row]);
        copy[Math.floor(index/width)]![index%width]=height;
        after=run(D8.route(copy));
      }
      return {index,height,after,changes:differences(this.before,after)};
    }
    get current(){return this.state}
    get canUndo(){return this.history.length>0}
    set(index:number,height:number){
      const old=this.state;
      if(old.index===index&&old.height===height)return;
      const next=this.calculate(index,height);
      this.history.push({index:old.index,height:old.height});
      this.state=next;
    }
    undo(){
      const previous=this.history.pop();
      if(previous)this.state=this.calculate(previous.index,previous.height);
    }
    membership(gauge:number){
      this.original(gauge);
      const gained:number[]=[],lost:number[]=[];
      this.before.cells.forEach((_,i)=>{
        const original=D8.reaches(this.before.flow,i,gauge);
        const edited=D8.reaches(this.state.after.flow,i,gauge);
        if(original!==edited)(edited?gained:lost).push(i);
      });
      return {gained,lost};
    }
    divergence(source:number){
      return D8.trace(this.before.cells,source).find(i=>
        this.before.cells[i]!.receiver?.index!==this.state.after.cells[i]!.receiver?.index);
    }
  }

  // Independent single-cell perturbations on the small teaching grids.
  export function sensitivity(grid:readonly (readonly number[])[],anchor:number,step:number){
    if(step!==1 && step!==2)throw new RangeError('Use a step of 1 or 2');
    const editor=new Edit(grid,anchor),before=editor.before;
    const propose=(model:Run)=>D8.rankOutlets(model.flow.counts,grid[0]!.length,anchor,2)[0]!.index;
    const baseline=propose(before);
    const affected=before.cells.map(()=>0);
    const trials=before.cells.flatMap((cell,index)=>[-step,step].map(delta=>{
      editor.set(index,cell.height+delta);
      const {changes,after}=editor.current;
      for(const i of changes.destinations)affected[i]!++;
      const proposal=propose(after);
      const transitions=new Map<number,Map<number,number>>();
      before.end.forEach((from,i)=>{
        const to=after.end[i]!;
        if(!transitions.has(from))transitions.set(from,new Map());
        const row=transitions.get(from)!;
        row.set(to,(row.get(to)??0)+1);
      });
      return {index,delta,after,changes,proposal,transitions,
        success:changes.destinations.length>=4};
    }));
    return {before,anchor,baseline,affected,trials,
      flips:trials.filter(t=>t.proposal!==baseline).length,
      switches:trials.filter(t=>t.changes.destinations.length>0).length,
      arrowOnly:trials.filter(t=>t.changes.arrows.length && !t.changes.destinations.length).length};
  }

  export function profile(cells: readonly D8.Cell[],source:number){
    let distance=0;
    return D8.trace(cells,source).map(index=>{
      const {height,receiver}=cells[index]!;
      const point={index,height,distance};
      distance+=receiver?.distance??0;
      return point;
    });
  }
}
