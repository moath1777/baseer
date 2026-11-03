import dataset from './import-data.json' with {type:'json'};
import {seed,type AppState,type KPI,type Objective} from '../src/lib/domain.ts';
import {upgrade} from '../src/lib/manual.ts';
import {preserveImportReferences} from '../src/lib/import-preserve.ts';
import type {ImportManifest,WorkTask,CascadeUnit,ImportedIndicator} from '../src/lib/import-types.ts';

export const IMPORT_ID=dataset.manifest.id;
const blank=(v:string)=>!v||['N/A','لا يوجد'].includes(v);
export function importedWorkspace(previous?:AppState):AppState{
 const state=upgrade(seed());
 state.kpis=[];state.objectives=[];state.programs=[];state.requests=[];state.audit=[];
 state.users=previous?previous.users.filter(u=>u.identity||!u.email.endsWith('@example.com')):[{id:'local-admin',name:'مشرف المساحة المحلي',email:'',role:'admin',group:'Admin',active:true}];
 if(previous){state.settings={...previous.settings};state.manual=structuredClone(previous.manual);state.groups=structuredClone(previous.groups);state.model=structuredClone(previous.model);state.audit=previous.audit;}
 const userIds=new Set(state.users.map(u=>u.id));state.groups?.forEach(g=>{g.memberIds=g.memberIds.filter(id=>userIds.has(id));if(g.name==='Admin'&&!previous)g.memberIds=['local-admin'];});
 const demo=seed();if(state.settings.vision===demo.settings.vision)state.settings.vision='';if(state.settings.mission===demo.settings.mission)state.settings.mission='';if(JSON.stringify(state.manual!.principles)===JSON.stringify(upgrade(seed()).manual!.principles))state.manual!.principles=[];state.manual!.elements=[];
 state.manual!.strategies=[{id:'STR-1',name:'استراتيجية برنامج تطوير وزارة الحرس الوطني',organization:'البرنامج',track:'استراتيجي'},{id:'STR-2',name:'استراتيجية وزارة الحرس الوطني',organization:'الوزارة',track:'استراتيجي'}];
 state.manual!.elementAccess={};state.importManifest=dataset.manifest as ImportManifest;
 state.workTasks=structuredClone(dataset.workTasks) as WorkTask[];state.cascadeUnits=structuredClone(dataset.cascades) as CascadeUnit[];
 const map=new Map<string,Objective>();
 function objective(key:string,name:string,type:string,strategyId:string,sector:string,parentId?:string){
  const existing=map.get(key);if(existing)return existing.id;
  const id='OBJ-IMP-'+(map.size+1).toString().padStart(3,'0');const row:Objective={id,name,type,strategyId,pillar:sector,owner:'',parentId};map.set(key,row);return id;
 }
 const omitted=new Set(['اسم الوكالة / الوحدة التنظيمية','اسم المؤشر','كود المؤشر','القطاع','الإدارة المالكة','مستوى المؤشر','نوع المؤشر','تصنيف المؤشر','مالك المؤشر','وصف المؤشر','معادلة المؤشر','طريقة الاحتساب في نظام (بصير)','طريقة احتساب المؤشر','معدل تكرار المؤشر','وحدة قياس المؤشر','قطبية المؤشر','مصدر البيانات','مالك البيانات','خط الأساس','سنة خط الأساس','حالة القياس العامة','حالة قياس عام 2025','نتيجة قياس عام 2025']);
 for(const raw of dataset.catalog){
  const strategyId=raw.catalog==='program'?'STR-1':'STR-2';const sector=raw.organization;let parentId='';
  if(!blank(raw.objectiveName))parentId=objective(strategyId+'|root|'+raw.objectiveCode+'|'+raw.objectiveName,raw.objectiveName,'هدف استراتيجي',strategyId,'');
  if(!blank(raw.benefit))parentId=objective(strategyId+'|benefit|'+parentId+'|'+raw.benefit,raw.benefit,'فائدة',strategyId,sector,parentId||undefined);
  if(!blank(raw.unitObjective))parentId=objective(strategyId+'|unit|'+sector+'|'+parentId+'|'+raw.unitObjective,raw.unitObjective,'هدف تشغيلي',strategyId,sector,parentId||undefined);
  const targets:Record<string,number>={};const annualTargets:Record<string,number|null>={};
  for(const [period,value] of Object.entries(raw.targets)){if(/^\d{4}$/.test(period)){annualTargets[period]=value;if(typeof value==='number')targets[period+'-Y']=value;}else if(typeof value==='number')targets[period]=value;}
  const current=raw.catalog==='program'?targets['2026-Q4']:annualTargets['2026'];
  const imported:ImportedIndicator={officialCode:raw.officialCode,catalog:raw.catalog as 'ministry'|'program',level:raw.level,classification:raw.classification,formulaText:raw.formulaText,aggregationText:raw.aggregationText,baselineText:raw.baselineText,baselineValue:raw.baseline,baselineYear:raw.baselineYear,targetTexts:raw.targetTexts as Record<string,string>,annualTargets,measurementStatus:raw.measurementStatus,generalStatus:raw.generalStatus,resultText2025:raw.resultText2025,polarityText:raw.polarity,issues:[...raw.issues],sources:raw.sources,details:Object.fromEntries(Object.entries(raw.fields).filter(([key])=>!omitted.has(key)&&!/^KPT\d/.test(key)&&!/^مستهدف الربع/.test(key)))};
  const k:KPI={id:raw.id,name:raw.name,objective:parentId,sector,owner:raw.owner,officer:'',kind:raw.kind,indicatorType:raw.classification||raw.kind,unit:['نسبة','نسبة مئوية'].includes(raw.unit)?'%':raw.unit==='أيام'?'يوم':raw.unit,polarity:['سلبي','سلبية'].includes(raw.polarity)?'negative':['إيجابي','موجبة'].includes(raw.polarity)?'positive':raw.polarity==='ثنائي القطبية'?'dual':'unspecified',formula:'direct',target:typeof current==='number'?current:0,baseline:raw.baseline??0,frequency:raw.frequency,description:raw.description,readings:[],plans:[],comments:[],strategyId,source:raw.dataSource,department:raw.owner,stakeholders:raw.dataOwner,targets,imported,start:raw.catalog==='program'?'2026-01-01':'2025-01-01',years:raw.catalog==='program'?1:10};
  if(raw.result2025!==null)k.readings.push({period:'2025-Y',value:raw.result2025,target:annualTargets['2025']??0,note:raw.measurementNote||'نتيجة سنوية من ملف القياس؛ تاريخ الاعتماد غير وارد في المصدر.',date:''});
  state.kpis.push(k);
 }
 state.objectives=[...map.values()];
 if(previous){const demoIds=new Set(seed().kpis.map(k=>k.id));state.kpis.push(...previous.kpis.filter(k=>!demoIds.has(k.id)&&!state.kpis.some(n=>n.id===k.id)));const demoObjectives=new Set(seed().objectives.map(o=>o.id));state.objectives.push(...previous.objectives.filter(o=>!demoObjectives.has(o.id)&&!state.objectives.some(n=>n.id===o.id)));const demoPrograms=new Set(seed().programs.map(p=>p.id));state.programs=previous.programs.filter(p=>!demoPrograms.has(p.id));state.requests=previous.requests.filter(r=>!seed().requests.some(d=>d.id===r.id)&&state.kpis.some(k=>k.id===r.kpiId));}

 if(previous){state.manual!.elements=structuredClone(previous.manual?.elements??[]);preserveImportReferences(state,previous);}
 const names=[...new Set([...state.kpis.map(k=>k.sector),...state.cascadeUnits.map(c=>c.name)])].filter(Boolean);
 const list=state.manual!.lists.find(l=>l.id==='sectors');if(list)list.items=names.map((name,i)=>({id:'sector-import-'+i,name,english:'',color:'#28755d'}));
 return state;
}
