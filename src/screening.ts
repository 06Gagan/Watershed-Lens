namespace Stations {
  export const buckets=['distance','area','both','neither','missing'] as const;
  type Bucket=typeof buckets[number];
  type Limits={km:number,percent:number};
  function validateLimits({km,percent}:Limits){
    if(![0.5,1,2].includes(km)||![5,10,20].includes(percent))
      throw new Error('Unsupported screening limits.');
  }
  export function screen(rows:readonly Station[],limits:Limits){
    validateLimits(limits);
    const counts={distance:0,area:0,both:0,neither:0,missing:0};
    const byId=new Map<string,Bucket>();
    for(const row of rows){
      if(row.group==='G3')continue;
      const {ghi_reloc:d,discGC:a}=row.values;
      // Compare the published fraction before rounding for display.
      const area=a!==null&&Math.abs(a)>limits.percent/100;
      const bucket=d===null||a===null?'missing':d>limits.km?
        (area?'both':'distance'):(area?'area':'neither');
      counts[bucket]++;
      byId.set(row.id,bucket);
    }
    return {counts,byId,flagged:counts.distance+counts.area+counts.both};
  }

  export interface Review extends Limits {
    status:'unresolved'|'reviewed';
    rationale:string;
    next:string;
  }
  const header='ghi_stn_id,ghi_group,ghi_reloc,discGC,limit_km,limit_percent,status,rationale,next_evidence';
  // Quoting alone does not keep a spreadsheet from interpreting a formula.
  function quote(value:string){
    const safe=/^[\s=+@'\-]/.test(value)?"'"+value:value;
    return '"'+safe.replace(/"/g,'""')+'"';
  }
  function note(value:string){
    const text=value.replace(/^'(?=[\s=+@'\-])/,'');
    if(text.length>1000||text.includes('\0'))throw new Error('Invalid note or more than 1,000 characters.');
    return text;
  }
  export function reviewCsv(rows:readonly Station[],reviews:Map<string,Review>){
    const lines=[header];
    for(const row of rows){
      const r=reviews.get(row.id);
      if(!r||row.group==='G3')continue;
      lines.push([row.id,row.group,row.values.ghi_reloc,row.values.discGC,r.km,r.percent,
        r.status,quote(r.rationale),quote(r.next)].join(','));
    }
    return lines.join('\r\n')+'\r\n';
  }

  // Read our fixed CSV dialect, allowing commas, escaped quotes and multiline notes.
  export function readReviews(text:string,rows:readonly Station[]){
    const csv=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    if(!csv.startsWith(header+'\n'))throw new Error('Choose a Lens station review CSV.');
    const eligible=new Map(rows.filter(r=>r.group!=='G3').map(r=>[r.id,r]));
    const result=new Map<string,Review>();
    let i=header.length+1;
    const malformed=()=>new Error('Invalid CSV at record '+(result.size+1)+'.');
    while(i<csv.length){
      const fields:string[]=[];
      for(let k=0;k<9;k++){
        let field='';
        if(csv[i]==='"'){
          i++;
          while(true){
            const end=csv.indexOf('"',i);
            if(end<0)throw malformed();
            field+=csv.slice(i,end);i=end+1;
            if(csv[i]!=='"')break;
            field+='"';i++;
          }
        }else{
          const start=i;
          while(i<csv.length&&csv[i]!==','&&csv[i]!=='\n'){
            if(csv[i]==='"')throw malformed();
            i++;
          }
          field=csv.slice(start,i);
        }
        fields.push(field);
        if(k<8?csv[i]!==',':i<csv.length&&csv[i]!=='\n')throw malformed();
        i++;
      }
      const [id,group,d,a,km,p,status,reason,next]=fields;
      const row=eligible.get(id!);
      if(!row||result.has(row.id))throw new Error('Unknown, excluded or duplicate station in review CSV.');
      if(row.group!==group||String(row.values.ghi_reloc??'')!==d||String(row.values.discGC??'')!==a)
        throw new Error('Screening inputs differ for '+row.id+'.');
      if(status!=='reviewed'&&status!=='unresolved')throw malformed();
      const limits={km:Number(km),percent:Number(p)};
      validateLimits(limits);
      result.set(row.id,{...limits,status,rationale:note(reason!),next:note(next!)});
    }
    if(!result.size)throw new Error('No review rows found.');
    return result;
  }
}
