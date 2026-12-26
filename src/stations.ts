// Goteti (2023), GHI v2301, stations_ghi.txt. Preserve the source columns
// alongside typed measurements. Never reconstruct originals from decimal values.
namespace Stations {
  export const source={
    citation:'Gopi Goteti (2023) · GHI v2301 · stations_ghi.txt',
    archive:'https://zenodo.org/records/7563600',
    dictionary:'https://zenodo.org/api/records/7563600/files/Readme.txt/content',
    license:'https://creativecommons.org/licenses/by/4.0/'
  };
  export const columns=[
    'ghi_stn_id','riv_basin','cwc_state','cwc_site_name','cwc_dist','cwc_type1','cwc_area',
    'cwc_river','cwc_type2','cwc_grid_ref','cwc_lat_orig','cwc_lon_orig','cwc_lat','cwc_lon',
    'ghi_bas_name','ghi_bas_id','hydrosh_pf','ghi_locchk','ghi_rivchk','ghi_lmark',
    'ghi_lmark_lat','ghi_lmark_lon','ghi_lmark_dist','ghi_lat','ghi_lon','ghi_reloc',
    'merit_lat','merit_lon','ghi_area','merit_area','discGC','discGM','ghi_netchk','merit_netchk',
    'qc1','qc2','qc3','qc4','qc5','qc6','qc7','qc8','qc9','qc10','ghi_group'
  ] as const;
  type Field=typeof columns[number];
  export const units={
    cwc_lat:'°',cwc_lon:'°',ghi_lmark_lat:'°',ghi_lmark_lon:'°',ghi_lat:'°',ghi_lon:'°',
    merit_lat:'°',merit_lon:'°',ghi_lmark_dist:'km',ghi_reloc:'km',
    cwc_area:'km²',ghi_area:'km²',merit_area:'km²',discGC:'fraction',discGM:'fraction'
  } as const;
  type Metric=keyof typeof units;
  export interface Station {
    id:string;
    line:number;
    raw:Record<Field,string>;
    values:Record<Metric,number|null>;
    group:'G1'|'G2'|'G3';
  }
  export const comparisonIds=['wfrs_neele','saba_watra'] as const;
  export function compare(row:Station){
    const v=row.values;
    // Local tangent-plane approximation for short offsets, in kilometres.
    const degree=6371*Math.PI/180;
    function offset(lat:number|null,lon:number|null){
      if(lat===null||lon===null||v.cwc_lat===null||v.cwc_lon===null)return null;
      return {east:(lon-v.cwc_lon)*degree*Math.cos(v.cwc_lat*Math.PI/180),
        north:(lat-v.cwc_lat)*degree};
    }
    const difference=v.cwc_area===null||v.ghi_area===null?null:v.ghi_area-v.cwc_area;
    return {row,difference,percent:difference===null||!v.cwc_area?null:100*difference/v.cwc_area,
      landmark:offset(v.ghi_lmark_lat,v.ghi_lmark_lon),
      ghi:offset(v.ghi_lat,v.ghi_lon),merit:offset(v.merit_lat,v.merit_lon)};
  }

  export function parse(text:string){
    const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
    const header=lines[0]!.split('|');
    if(header.length!==columns.length||columns.some(name=>!header.includes(name)))
      throw new Error('Expected the 45 pipe-separated GHI v2301 column names in stations_ghi.txt.');
    const positions=columns.map(name=>header.indexOf(name));
    const rows:Station[]=[];
    const groups={G1:0,G2:0,G3:0};
    const seen=new Set<string>();
    for(let i=1;i<lines.length;i++){
      const line=i+1;
      if(!lines[i]!.trim())continue;
      if(rows.length>=645)throw new Error('GHI v2301 contains at most 645 station records.');
      const fields=lines[i]!.split('|');
      if(fields.length!==columns.length)throw new Error('Line '+line+' needs 45 fields.');
      const raw={} as Station['raw'];
      columns.forEach((key,j)=>raw[key]=fields[positions[j]!]!);
      const id=raw.ghi_stn_id,group=raw.ghi_group;
      if(!/^[a-z0-9]{4}_[a-z0-9]{5}$/.test(id))throw new Error('Invalid ghi_stn_id on line '+line+'.');
      if(seen.has(id))throw new Error('Duplicate station '+id+' on line '+line+'.');
      seen.add(id);
      if(group!=='G1'&&group!=='G2'&&group!=='G3')throw new Error('Invalid ghi_group on line '+line+'.');
      const values={} as Station['values'];
      for(const key of Object.keys(units) as Metric[]){
        const token=raw[key].trim();
        if(!token){values[key]=null;continue}
        const n=Number(token);
        const outside=units[key]==='°'?Math.abs(n)>(key.endsWith('_lat')?90:180):
          units[key]!=='fraction'&&n<0;
        if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)||!Number.isFinite(n)||outside)
          throw new Error('Invalid '+key+' on line '+line+'.');
        values[key]=n;
      }
      groups[group]++;
      rows.push({id,line,raw,values,group});
    }
    if(!rows.length)throw new Error('The table has no station rows.');
    return {rows,groups,screening:rows.filter(row=>row.group!=='G3'),source};
  }
}
