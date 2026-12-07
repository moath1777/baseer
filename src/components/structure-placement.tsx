'use client';
import {strategyOptionLabel} from '@/lib/strategies';
import {useState,useEffect} from 'react';
import type {AppState} from '@/lib/domain';
import {activeStrategyGraph,strategyNodes,recordParents,canBeRoot} from '@/lib/strategy-design';
import {Field} from './ui';
export default function StructurePlacement({data,kind,initialStrategy,initialNode,initialParent,onLevel}:{initialNode?:string;initialParent?:string;data:AppState;kind:'objective'|'initiative';initialStrategy:string;onLevel?:(level?:ReturnType<typeof strategyNodes>[number])=>void}){
 const [strategy,setStrategy]=useState(initialStrategy==='all'?data.manual!.strategies[0]?.id??'':initialStrategy),[nodeId,setNodeId]=useState(initialNode??''),[parent,setParent]=useState(initialParent??'');
 const graph=activeStrategyGraph(data,strategy),nodes=strategyNodes(data,strategy,kind).filter(n=>!n.integrated&&(kind!=='objective'||graph&&canBeRoot(graph,n.id))),node=nodes.find(n=>n.id===nodeId)??nodes[0],parents=node?recordParents(data,strategy,node.id):[];
 // Lets the surrounding form apply this level's mandatory/optional inputs.
 useEffect(()=>{onLevel?.(node);},[node?.id,strategy]);// eslint-disable-line react-hooks/exhaustive-deps
 return <><Field label="الاستراتيجية"><select name="strategyId" required value={strategy} onChange={e=>{setStrategy(e.target.value);setNodeId('');setParent('');}}>{data.manual!.strategies.map(s=><option key={s.id} value={s.id}>{strategyOptionLabel(data,s.id)}</option>)}</select></Field><Field label="المستوى من الرسم المعتمد"><select name="nodeId" required value={node?.id??''} onChange={e=>{setNodeId(e.target.value);setParent('');}}><option value="">اختر المستوى</option>{nodes.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</select></Field>{<Field label="العنصر الرئيسي حسب الرسم"><select name="parentId" required={!!graph&&!!node&&!canBeRoot(graph,node.id)} value={parent} onChange={e=>setParent(e.target.value)}><option value="">{graph&&node&&canBeRoot(graph,node.id)?'بدون ارتباط — مسموح في الرسم':'اختر العنصر الرئيسي'}</option>{parents.map(p=><option key={p.key} value={p.id}>{p.name}</option>)}</select></Field>}{node&&graph?.edges.find(e=>e.from===parents.find(p=>p.id===parent)?.nodeId&&e.to===node.id)?.weighted===true&&<Field label="الوزن"><input name="weight" type="number" step="any" min="0.01" defaultValue={1} required/></Field>}{!graph&&<p className="form-error">اعتمد رسم الاستراتيجية أولًا من منشئ الاستراتيجية.</p>}</>;
}
