'use client';
import {useState} from 'react';
import {ArrowUpLeft,Target,Users} from 'lucide-react';
import {average,performance,statusOf,periodLabel,type AppState,type KPI,type Objective} from '@/lib/domain';
import {classify} from '@/lib/advanced';
import {codeLabel,actualLabel,targetLabel} from '@/lib/import-display';
import {Badge} from './ui';
import SearchField from './search-field';
import Pagination from './pagination';
export default function StrategyObjectiveCard({objective:o,indicators,data,period,index,onOpen}:{objective:Objective;indicators:KPI[];data:AppState;period:string;index:number;onOpen:(id:string)=>void}){
 const [query,setQuery]=useState(''),[page,setPage]=useState(1);
 const rows=indicators.filter(k=>(k.name+' '+codeLabel(k)).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())),pages=Math.max(1,Math.ceil(rows.length/4)),current=Math.min(page,pages);
 const measured=indicators.filter(k=>performance(k,period,data.settings.cap,data.kpis)!==null).length,score=average(indicators,period,data.settings,data.manual!.aggregation==='weighted');
 return <section className="strategy-goal-card" hidden={data.manual!.advanced!.appearance.objective?.visible===false} style={{borderTopColor:data.manual!.advanced!.appearance.objective?.color,borderRadius:data.manual!.advanced!.appearance.objective?.shape==='square'?0:undefined}}>
 <header className="strategy-goal-heading"><div className="strategy-goal-eyebrow"><span>{o.type??'هدف استراتيجي'} {String(index+1).padStart(2,'0')}</span>{o.pillar&&<span>{o.pillar}</span>}</div><h3>{o.name}</h3>{o.owner&&<p className="strategy-goal-owner"><Users size={14}/>{o.owner}</p>}</header>
 <div className="strategy-goal-summary"><div><span>تحقيق الهدف</span><strong dir="ltr">{measured?score.toFixed(1)+'%':'—'}</strong></div><p>{measured} من {indicators.length} مؤشر تتوفر له نسبة أداء<small>{periodLabel(period)}</small></p></div>
 <div className="strategy-goal-progress" aria-hidden="true"><span style={{width:measured?Math.min(100,Math.max(0,score))+'%':'0%'}}/></div>
 <div className="strategy-goal-list-heading"><h4><Target size={17}/> مؤشرات الأداء <span>{indicators.length}</span></h4><small>اختر المؤشر لعرض التفاصيل</small></div>
 {indicators.length>4&&<SearchField label={'البحث في مؤشرات '+o.name} placeholder="ابحث باسم المؤشر أو رمزه…" value={query} onValueChange={v=>{setQuery(v);setPage(1);}}/>}
 <div className="strategy-indicator-list">{rows.slice((current-1)*4,current*4).map(k=>{const value=performance(k,period,data.settings.cap,data.kpis),rule=classify(data,k,value),status=rule?.bucket??statusOf(value,data.settings);return <button type="button" className="strategy-indicator" key={k.id} onClick={()=>onOpen(k.id)} aria-label={'عرض مؤشر '+k.name}>
 <span className="strategy-indicator-top"><span className="strategy-indicator-code" dir="auto">{codeLabel(k)}</span><ArrowUpLeft size={18}/></span>
 <strong className="strategy-indicator-name">{k.name}</strong>
 <span className="strategy-indicator-bottom"><span className="strategy-indicator-values"><span>الفعلي <b dir="auto">{actualLabel(k,period)}</b></span><span>المستهدف <b dir="auto">{targetLabel(k,period)}</b></span></span><span className="strategy-indicator-performance">{value!==null&&<b dir="ltr">{value.toFixed(1)}%</b>}<Badge status={status} label={value===null?'لا تتوفر نسبة أداء':rule?.name} color={rule?.color}/></span></span>
 </button>;})}{!rows.length&&<p className="strategy-indicator-empty">{indicators.length?'لا توجد مؤشرات تطابق البحث.':'لم تُربط مؤشرات بهذا الهدف بعد.'}</p>}</div>
 {rows.length>4&&<Pagination page={current} pages={pages} total={rows.length} pageSize={4} onPageChange={setPage} unit="مؤشر"/>}
 </section>;
}
