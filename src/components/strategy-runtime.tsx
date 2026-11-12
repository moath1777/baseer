'use client';
import {useState} from 'react';
import type {AppState} from '@/lib/domain';
import {designRecords} from '@/lib/strategy-design';
import ModelGraph from './model-graph';
export default function StrategyRuntime({data,strategyId,onKpi}:{data:AppState;strategyId:string;onKpi:(id:string)=>void}){
 const [node,setNode]=useState('');const d=data.manual?.strategyDesigns?.[strategyId];if(!d)return null;if(!d.approved)return <div className="import-notes">لم يعتمد رسم هذه الاستراتيجية بعد. افتح منشئ الاستراتيجية لاعتماد مستوياتها وعلاقاتها قبل إنشاء بياناتها.</div>;
 const records=designRecords(data,strategyId),counts=Object.fromEntries(d.approved.graph.nodes.map(n=>[n.id,records.filter(r=>r.nodeId===n.id).length]));
 return <details className="strategy-runtime panel"><summary>{d.approved.origin==='admin'?'الرسم المعتمد للاستراتيجية — النسخة '+d.approved.version:'الرسم الحالي للاستراتيجية — نسخة موروثة'}</summary><div className="settings-content"><p className="form-hint">اختر مستوى لعرض عناصره الفعلية. العلاقات ومستويات الإضافة تتبع هذه النسخة المستخدمة، ولا تتأثر بتعديل مسودة الرسم.</p><ModelGraph key={strategyId} graph={d.approved.graph} counts={counts} onSelectNode={setNode}/>{node&&<div className="runtime-records"><h3>{d.approved.graph.nodes.find(n=>n.id===node)?.name}</h3>{records.filter(r=>r.nodeId===node).map(r=><div className="access-row" key={r.key}><span>{r.name}</span>{r.kind==='kpi'&&<button type="button" className="button secondary" onClick={()=>onKpi(r.id)}>فتح المؤشر</button>}</div>)}{!records.some(r=>r.nodeId===node)&&<p className="form-hint">لا توجد عناصر مسجلة في هذا المستوى.</p>}</div>}</div></details>;
}
