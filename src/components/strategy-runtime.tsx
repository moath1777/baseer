'use client';
import {existingCardFields} from '@/lib/card-layout';
import {useState} from 'react';
import type {AppState} from '@/lib/domain';
import {isConstantType,type Graph} from '@/lib/advanced';
import {canBeRoot,designRecords,recordParents} from '@/lib/strategy-design';
import {DesignCard} from './design-cards';
import {defaultLayout} from '@/lib/card-layout';
import ModelGraph from './model-graph';
import Pagination from './pagination';
type Props={data:AppState;strategyId:string;onKpi:(id:string)=>void;onAdd?:(level:Graph['nodes'][number])=>void};
export default function StrategyRuntime({data,strategyId,onKpi,onAdd}:Props){
 const [selected,setSelected]=useState(''),[page,setPage]=useState(1);
 const design=data.manual?.strategyDesigns?.[strategyId];
 if(!design)return null;
 if(!design.approved)return <p className="import-notes">هذه الاستراتيجية مسودة. اعتمد الرسم من منشئ الاستراتيجية لبدء إدخال البيانات.</p>;
 const {graph,version,origin}=design.approved;
 // Vision, mission and values are fixed statements above the drawing, not levels to pick or add to.
 const levels=graph.nodes.filter(n=>!isConstantType(n.type));
 const level=levels.find(n=>n.id===selected)??levels[0];
 const records=designRecords(data,strategyId),names=new Map(records.map(r=>[r.id,r.name]));
 const counts=Object.fromEntries(graph.nodes.map(n=>[n.id,records.filter(r=>r.nodeId===n.id).length]));
 const rows=records.filter(r=>r.nodeId===level?.id),pages=Math.max(1,Math.ceil(rows.length/12)),current=Math.min(page,pages);
 const select=(id:string)=>{setSelected(id);setPage(1);};
 const addReason=!level?'':level.integrated?'تصل بيانات هذا المستوى من مصدر متكامل.':level.multiple===false&&rows.length?'يسمح هذا المستوى بعنصر واحد وقد أُضيف بالفعل.':!canBeRoot(graph,level.id)&&!recordParents(data,strategyId,level.id).length?'أضف عنصرًا رئيسيًا متاحًا من المستوى المرتبط أولًا.':'';
 const diagram=<ModelGraph key={strategyId} graph={graph} counts={counts} onSelectNode={select}/>;
 const title=origin==='admin'?'الرسم المعتمد للاستراتيجية — النسخة '+version:'الرسم الحالي للاستراتيجية — نسخة موروثة';
 const content=<div className="settings-content runtime-levels"><div className="section-bar"><label>المستوى في المخطط<select value={level?.id??''} onChange={e=>select(e.target.value)}>{levels.map(n=><option key={n.id} value={n.id}>{n.name} ({counts[n.id]})</option>)}</select></label>
 {level&&onAdd&&<button className="button primary" type="button" disabled={!!addReason} onClick={()=>onAdd(level)}>إضافة عنصر إلى «{level.name}»</button>}</div>{onAdd&&addReason&&<p className="form-hint">{addReason}</p>}
 {level&&<div className="runtime-card-list">{rows.slice((current-1)*12,current*12).map(r=><article key={r.key}><DesignCard fields={existingCardFields(data,strategyId)} layout={level.card??defaultLayout(level.type)} row={{...r.row,id:r.id,name:r.name}} parentName={names.get(r.parentId??'')}/>{r.kind==='kpi'&&<button type="button" className="text-button" onClick={()=>onKpi(r.id)}>فتح المؤشر</button>}</article>)}</div>}{!rows.length&&<p className="form-hint">لا توجد عناصر مسجلة في هذا المستوى.</p>}
 {pages>1&&<Pagination total={rows.length} page={current} pages={pages} pageSize={12} onPageChange={setPage} unit="عنصر"/>}</div>;
 return onAdd?<section className="panel"><div className="settings-content"><h3>مستويات الاستراتيجية</h3><details><summary>{title}</summary>{diagram}</details></div>{content}</section>:<details className="strategy-runtime panel"><summary>{title}</summary>{diagram}{content}</details>;
}
