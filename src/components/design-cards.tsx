'use client';
import {useState} from 'react';
import type {Graph} from '@/lib/advanced';
import {cardFields,defaultLayout,fieldLabel,fieldText,type CardLayout,type CardField} from '@/lib/card-layout';
import type {DesignRecord} from '@/lib/strategy-design';

type Level=Graph['nodes'][number];
export function DesignCard({layout,row,parentName,fields=[]}:{fields?:CardField[];layout:CardLayout;row:Record<string,unknown>;parentName?:string}){
 return <div className="level-card" dir="rtl">
  <div className="level-card-title">{layout.title.map(key=><span key={key}><small>{fieldLabel(key,fields)}</small><strong>{fieldText(key,row,parentName,fields)}</strong></span>)}</div>
  {!!layout.body.length&&<dl>{layout.body.map(key=><div key={key}><dt>{fieldLabel(key,fields)}</dt><dd>{fieldText(key,row,parentName,fields)}</dd></div>)}</dl>}
 </div>;
}

export function CardEditor({graph,records,busy,onSave,fields}:{fields:CardField[];graph:Graph;records:DesignRecord[];busy:boolean;onSave:(g:Graph)=>Promise<unknown>}){
 const [selection,select]=useState(graph.nodes[0]?.id??'');
 const level=graph.nodes.find(n=>n.id===selection)??graph.nodes[0];
 if(!level)return <p>أضف مستوى إلى الرسم أولًا.</p>;
 const layout=level.card??defaultLayout(level.type);
 const sample=records.find(r=>r.nodeId===level.id);
 const change=(next:CardLayout)=>onSave({...graph,nodes:graph.nodes.map(n=>n.id===level.id?{...n,card:next}:n)});
 return <section className="card-workbench"><label>مستوى البطاقة<select value={level.id} disabled={busy} onChange={e=>select(e.target.value)}>{graph.nodes.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
 <div className="card-workbench-grid"><div>{(['title','body'] as const).map(section=><CardFields key={level.id+section} level={level} section={section} fields={fields} layout={layout} busy={busy} change={change}/>)}</div>
 <div><h3>معاينة البطاقة</h3><DesignCard fields={fields} layout={layout} row={sample?{...sample.row,name:sample.name,id:sample.id}:{name:level.name}} parentName={records.find(r=>r.id===sample?.parentId)?.name}/></div></div></section>;
}
function CardFields({level,section,layout,busy,change,fields}:{fields:CardField[];level:Level;section:keyof CardLayout;layout:CardLayout;busy:boolean;change:(next:CardLayout)=>Promise<unknown>}){
 const keys=layout[section],options=[...cardFields(level.type),...fields.filter(f=>!f.element||f.element===level.type).map(f=>'custom:'+f.id)].filter(k=>![...layout.title,...layout.body].includes(k));
 function move(index:number,delta:number){const ordered=[...keys];[ordered[index],ordered[index+delta]]=[ordered[index+delta],ordered[index]];void change({...layout,[section]:ordered});}
 const label=section==='title'?'عنوان البطاقة':'محتوى البطاقة';
 return <fieldset disabled={busy}><legend>{label}</legend>
 {keys.map((k,i)=><div className="card-order" key={k}><span>{fieldLabel(k,fields)}</span><button type="button" aria-label={'تقديم '+fieldLabel(k,fields)} disabled={!i} onClick={()=>move(i,-1)}>↑</button><button type="button" aria-label={'تأخير '+fieldLabel(k,fields)} disabled={i===keys.length-1} onClick={()=>move(i,1)}>↓</button><button type="button" disabled={section==='title'&&keys.length===1} onClick={()=>void change({...layout,[section]:keys.filter(v=>v!==k)})}>إزالة</button></div>)}
 <select aria-label={'إضافة حقل إلى '+label} value="" disabled={!options.length} onChange={e=>void change({...layout,[section]:[...keys,e.target.value]})}><option value="">إضافة حقل…</option>{options.map(k=><option key={k} value={k}>{fieldLabel(k,fields)}</option>)}</select>
 </fieldset>;
}

