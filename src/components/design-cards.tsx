'use client';
import {useState} from 'react';
import {isConstantType,type Graph} from '@/lib/advanced';
import {cardFields,defaultLayout,fieldLabel,fieldText,type CardLayout,type CardField} from '@/lib/card-layout';
import type {DesignRecord} from '@/lib/strategy-design';
import type {AppState} from '@/lib/domain';
import {kpiCardOf} from '@/lib/kpi-card';
import {KpiCardSettings,KpiCardPreview,RequiredSwitch} from './kpi-card-designer';
import {inputFields,customFieldsFor} from '@/lib/input-rules';

type Level=Graph['nodes'][number];
export function DesignCard({layout,row,parentName,fields=[]}:{fields?:CardField[];layout:CardLayout;row:Record<string,unknown>;parentName?:string}){
 return <div className="level-card" dir="rtl">
  <div className="level-card-title">{layout.title.map(key=><span key={key}><small>{fieldLabel(key,fields)}</small><strong>{fieldText(key,row,parentName,fields)}</strong></span>)}</div>
  {!!layout.body.length&&<dl>{layout.body.map(key=><div key={key}><dt>{fieldLabel(key,fields)}</dt><dd>{fieldText(key,row,parentName,fields)}</dd></div>)}</dl>}
 </div>;
}

export function CardEditor({graph,records,busy,onSave,fields,data,strategyId}:{data:AppState;strategyId:string;fields:CardField[];graph:Graph;records:DesignRecord[];busy:boolean;onSave:(g:Graph)=>Promise<unknown>}){
 // Vision, mission and values are fixed statements above the drawing, not card levels.
 const levels=graph.nodes.filter(n=>!isConstantType(n.type));
 const [selection,select]=useState(levels[0]?.id??''),[view,setView]=useState<'kpi'|'preview'|'inputs'|'layout'>('kpi');
 const level=levels.find(n=>n.id===selection)??levels[0];
 if(!level)return <p>أضف مستوى إلى الرسم أولًا.</p>;
 const layout=level.card??defaultLayout(level.type);
 const sample=records.find(r=>r.nodeId===level.id);
 const change=(next:CardLayout)=>onSave({...graph,nodes:graph.nodes.map(n=>n.id===level.id?{...n,card:next}:n)});
 const isKpi=level.type==='kpi',kpiCard=kpiCardOf(level.kpiCard);
 // Keep the chosen tab meaningful when switching between KPI and other levels.
 const current=isKpi?(view==='inputs'?'kpi':view):(view==='kpi'||view==='preview'?'inputs':view);
 return <section className="card-workbench"><label>مستوى البطاقة<select value={level.id} disabled={busy} onChange={e=>select(e.target.value)}>{levels.map(n=><option key={n.id} value={n.id}>{n.name}{n.type==='kpi'?' — بطاقة مؤشر أداء':''}</option>)}</select></label>
 <div className="tabs kpi-card-tabs">{(isKpi?[['kpi','بطاقة مؤشر الأداء'],['preview','معاينة نموذج الإنشاء'],['layout','بطاقة العرض في المخطط']] as const:[['inputs','حقول الإدخال'],['layout','بطاقة العرض في المخطط']] as const).map(([v,l])=><button type="button" key={v} className={current===v?'active':''} onClick={()=>setView(v)}>{l}</button>)}</div>
 {current==='inputs'?<InputRules level={level} custom={customFieldsFor(data,strategyId)} busy={busy} onChange={rules=>onSave({...graph,nodes:graph.nodes.map(n=>n.id===level.id?{...n,inputRules:rules}:n)})}/>
 :isKpi&&current==='kpi'?<KpiCardSettings key={level.id} config={kpiCard} busy={busy} onChange={next=>onSave({...graph,nodes:graph.nodes.map(n=>n.id===level.id?{...n,kpiCard:next}:n)})}/>
 :isKpi&&current==='preview'?<KpiCardPreview key={level.id+JSON.stringify(level.kpiCard??{})} config={kpiCard} data={data} strategyId={strategyId} records={records} levelName={level.name}/>
 :<div className="card-workbench-grid"><div>{(['title','body'] as const).map(section=><CardFields key={level.id+section} level={level} section={section} fields={fields} layout={layout} busy={busy} change={change}/>)}</div>
 <div><h3>معاينة البطاقة</h3><DesignCard fields={fields} layout={layout} row={sample?{...sample.row,name:sample.name,id:sample.id}:{name:level.name}} parentName={records.find(r=>r.id===sample?.parentId)?.name}/></div></div>}</section>;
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

function InputRules({level,custom,busy,onChange}:{level:Level;custom:ReturnType<typeof customFieldsFor>;busy:boolean;onChange:(rules:Record<string,boolean>)=>Promise<unknown>}){
 const fields=inputFields(level,custom);
 return <fieldset className="input-rules" disabled={busy}><legend>حقول الإدخال — {level.name}</legend><p className="form-hint">حدد لكل حقل هل إدخاله إلزامي أو اختياري عند إضافة أو تعديل عناصر هذا المستوى. يُحفظ في مسودة الرسم ويُطبق بعد الاعتماد، ويتحقق منه الخادم أيضًا. الاسم إلزامي دائمًا.</p>
 <div className="input-rule-list">{fields.map(f=><div key={f.key} className="input-rule"><span><strong>{f.label}</strong>{f.custom&&<small className="subtle">حقل إضافي</small>}</span>{f.locked?<span className="subtle">إلزامي دائمًا</span>:<RequiredSwitch label={f.label} checked={f.required} onChange={required=>onChange({...level.inputRules,[f.key]:required})}/>}</div>)}</div></fieldset>;
}
