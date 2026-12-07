'use client';
import {withModel} from '@/lib/manual';
import {resolveFields} from '@/lib/advanced';
import {activeStrategyGraph} from '@/lib/strategy-design';
import {cardCustomFields,stageLabels} from '@/lib/kpi-card';
import {Empty} from './ui';
import {type AppState,type KPI} from '@/lib/domain';
export default function KpiExtras({data,k,tab,onOpen,onAchievement}:{data:AppState;k:KPI;tab:string;onOpen:(id:string)=>void;onAchievement:()=>void}){
 if(tab==='stakeholders')return <><h3>أصحاب المصلحة</h3><p className="manual-prose">{k.stakeholders||'لم يُحدد أصحاب مصلحة بعد.'}</p><div className="detail-facts"><div><small>القطاع</small><strong>{k.sector}</strong></div><div><small>الإدارات N2 / N3</small><strong>{k.department||'غير محدد'}</strong></div><div><small>مالك المؤشر</small><strong>{k.owner}</strong></div><div><small>مسؤول التحديث</small><strong>{k.officer}</strong></div></div></>;
 if(tab==='children')return <>{k.children?.map(child=><button className="access-row full-row" onClick={()=>onOpen(child.id)} key={child.id}><strong>{data.kpis.find(k=>k.id===child.id)?.name??'مؤشر غير موجود'}</strong><span>الوزن: {child.weight} ←</span></button>)}{!k.children?.length&&<Empty text="لا توجد مؤشرات فرعية" hint="يحدد المشرف مؤشرات المستوى الأدنى في بطاقة المؤشر المركب."/>}</>;
 if(tab==='attachments'){const files=[...(k.files??[]),...k.readings.flatMap(r=>r.attachment?[r.attachment]:[])];return <>{files.map((a,i)=><a className="access-row" key={i} href={a.data} download={a.name}><strong>{a.name}</strong><span>تنزيل المرفق</span></a>)}{!files.length&&<Empty text="لا توجد مرفقات" hint="أرفق مستندًا عند تحديث المؤشر أو تعديل بطاقته."/>}</>;}
 if(tab==='achievements')return <><div className="section-bar"><h3>الإنجازات</h3><button className="button primary" onClick={onAchievement}>توثيق إنجاز</button></div>{k.achievements?.map((a,i)=><article className="note-card" key={i}><div><strong>{a.title}</strong><p>{a.description}</p><small>{a.date.slice(0,10)}</small>{a.attachment&&<a className="attachment" download={a.attachment.name} href={a.attachment.data}>{a.attachment.name}</a>}</div></article>)}{!k.achievements?.length&&<Empty text="لم تُوثق إنجازات بعد" hint="سجل الإنجاز ووصفه ومستنداته من هنا."/>}</>;
 if(tab==='custom')return <div className="detail-facts">{cardCustomFields(activeStrategyGraph(data,k.strategyId)?.nodes.find(n=>n.id===k.nodeId)?.kpiCard).map(f=><div key={f.id}><small>{stageLabels[f.stage]} / {f.label}</small><strong>{k.values?.['card:'+f.id]||'—'}</strong></div>)}{resolveFields(withModel(data,k.strategyId),'kpi').filter(f=>f.visible).map(f=><div key={f.id}><small>{f.section} / {f.name}</small>{f.type==='مرفقات'?JSON.parse(k.values?.[f.id]||'[]').map((a:{name:string;data:string},i:number)=><a key={i} href={a.data} download={a.name}>{a.name}</a>):<strong>{k.values?.[f.id]||'—'}</strong>}{f.bilingual&&<strong dir="ltr">{k.values?.[f.id+'-en']||'—'}</strong>}</div>)}</div>;
 return null;
}
