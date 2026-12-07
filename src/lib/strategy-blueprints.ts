/**
 * Professional drawings for the two strategies imported from Excel (excel-2026-11-03-v1).
 * The levels follow the hierarchy found in the source files, not a generic template:
 *  - Ministry (STR-2): strategic objective SO1–SO8 → benefit → ministry strategic KPI,
 *    and the organisational-unit objective → unit KPI (the 211 indicators cascaded to units).
 *  - Programme (STR-1): strategic goal SG-xx and strategic enabler EN-xx → operational objective
 *    → programme strategic KPI / operational KPI.
 * The drawing is proposed as a draft with bindings for every record; it changes nothing that is in
 * use until an admin approves it from «منشئ الاستراتيجية».
 */
import type {AppState} from './domain.ts';
import {validGraph,isConstantType,type Graph} from './advanced.ts';
import {designRecords,graphDataIssues,type DesignRecord} from './strategy-design.ts';

type Node=Graph['nodes'][number];
export const BLUEPRINT_ID='excel-2026-11-03-v1/structure-1';
const node=(id:string,name:string,english:string,type:Node['type'],x:number,y:number,extra:Partial<Node>={}):Node=>({id,name,english,type,x,y,multiple:true,...extra});
const edge=(from:string,to:string)=>({id:'e-'+from+'-'+to,from,to});

/** Programme enablers in the source (codes EN-01..EN-03); used only when no KPI carries the code. */
const enablerNames=['مأسسة الأعمال والاجراءات التشغيلية في البرنامج','استدامة القدرات البشرية','تعزيز البنية التحتية الرقمية والأتمتة'];

function ministryGraph():Graph{
 return {nodes:[
  node('m-objective','الهدف الاستراتيجي للوزارة','Ministry strategic objective','objective',640,60,{objectiveKind:'هدف استراتيجي'}),
  node('m-initiative','المبادرة الاستراتيجية','Strategic initiative','initiative',1020,60),
  node('m-benefit','الفائدة الاستراتيجية','Strategic benefit','objective',640,260,{objectiveKind:'فائدة'}),
  node('m-unit-objective','هدف الوحدة التنظيمية','Organisational unit objective','objective',260,260,{objectiveKind:'هدف تشغيلي'}),
  node('m-kpi','مؤشر استراتيجي للوزارة','Ministry strategic KPI','kpi',640,460),
  node('m-unit-kpi','مؤشر الوحدة التنظيمية','Organisational unit KPI','kpi',260,460),
 ],edges:[
  edge('m-objective','m-benefit'),edge('m-objective','m-unit-objective'),edge('m-objective','m-initiative'),
  edge('m-benefit','m-unit-objective'),edge('m-benefit','m-kpi'),edge('m-benefit','m-unit-kpi'),
  edge('m-unit-objective','m-unit-kpi'),edge('m-unit-objective','m-kpi'),
  edge('m-kpi','m-unit-kpi'),
 ]};
}
function programGraph():Graph{
 return {nodes:[
  node('p-goal','الهدف الاستراتيجي للبرنامج','Programme strategic goal','objective',640,60,{objectiveKind:'هدف استراتيجي'}),
  node('p-enabler','الممكّن الاستراتيجي','Strategic enabler','objective',260,60,{objectiveKind:'هدف استراتيجي'}),
  node('p-initiative','مبادرة التحول','Transformation initiative','initiative',1020,60),
  node('p-operational','الهدف التشغيلي للبرنامج','Programme operational objective','objective',450,260,{objectiveKind:'هدف تشغيلي'}),
  node('p-kpi','مؤشر استراتيجي للبرنامج','Programme strategic KPI','kpi',640,460),
  node('p-operational-kpi','مؤشر تشغيلي للبرنامج','Programme operational KPI','kpi',260,460),
 ],edges:[
  edge('p-goal','p-operational'),edge('p-enabler','p-operational'),edge('p-goal','p-initiative'),
  edge('p-goal','p-kpi'),edge('p-enabler','p-kpi'),
  edge('p-operational','p-operational-kpi'),edge('p-goal','p-operational-kpi'),edge('p-enabler','p-operational-kpi'),
  edge('p-kpi','p-operational-kpi'),
 ]};
}

/** Strategy code (SO4, EN-01…) of each objective, read from the indicators beneath it. */
function objectiveCodes(s:AppState){
 const codes=new Map<string,string>(),parent=new Map(s.objectives.map(o=>[o.id,o.parentId]));
 for(const k of s.kpis){const code=String(k.imported?.details?.['رمز الهدف الاستراتيجي']??'').trim();if(!code)continue;let id:string|undefined=k.objective;const seen=new Set<string>();while(id&&!seen.has(id)){seen.add(id);if(!codes.has(id))codes.set(id,code);id=parent.get(id);}}
 return codes;
}
function bindRecord(r:DesignRecord,ministry:boolean,codes:Map<string,string>,parentNode:(r:DesignRecord)=>string|undefined):string|undefined{
 if(r.kind==='initiative')return ministry?'m-initiative':'p-initiative';
 if(r.kind==='objective'){const type=r.row.type??'هدف استراتيجي';
  if(ministry)return type==='فائدة'?'m-benefit':type==='هدف تشغيلي'?'m-unit-objective':type==='هدف استراتيجي'?'m-objective':undefined;
  if(type==='هدف تشغيلي'||type==='فائدة')return 'p-operational';
  if(type!=='هدف استراتيجي')return undefined;
  const code=codes.get(r.id)??'';return code.startsWith('EN')||!code&&enablerNames.includes(r.name.trim())?'p-enabler':'p-goal';}
 if(r.kind==='kpi'){const level=r.row.imported?.level as string|undefined;
  if(level)return ministry?(level==='استراتيجية وزارة الحرس الوطني'?'m-kpi':'m-unit-kpi'):(level==='استراتيجي'?'p-kpi':'p-operational-kpi');
  // Indicators added by hand: follow the parent level, then the indicator's own kind.
  const from=parentNode(r);if(from==='m-unit-objective')return 'm-unit-kpi';if(from==='p-operational')return 'p-operational-kpi';
  const strategic=String(r.row.kind??r.row.indicatorType??'').includes('استراتيجي');
  return ministry?(strategic?'m-kpi':'m-unit-kpi'):(strategic?'p-kpi':'p-operational-kpi');}
 return undefined;
}

/** The proposed drawing and record bindings for one imported strategy, or null when it does not apply cleanly. */
export function strategyBlueprint(s:AppState,strategyId:string){
 const strategy=s.manual?.strategies.find(v=>v.id===strategyId),d=s.manual?.strategyDesigns?.[strategyId];
 if(!strategy||!d||!s.importManifest)return null;
 const ministry=strategyId==='STR-2'||strategy.organization==='الوزارة';
 if(!ministry&&!(strategyId==='STR-1'||strategy.organization==='البرنامج'))return null;
 const graph=ministry?ministryGraph():programGraph();
 // Keep the fixed statements (vision, mission, values) exactly as they are.
 graph.nodes.unshift(...(d.draft.nodes.filter(n=>isConstantType(n.type)).map(n=>structuredClone(n))));
 const records=designRecords(s,strategyId),codes=objectiveCodes(s),bindings:Record<string,string>={};
 const byId=new Map(records.map(r=>[r.id,r]));
 // Objectives first, so indicators can follow their parent's new level.
 for(const r of [...records.filter(r=>r.kind!=='kpi'),...records.filter(r=>r.kind==='kpi')]){
  const target=bindRecord(r,ministry,codes,v=>{const p=v.parentId?byId.get(v.parentId):undefined;return p?bindings[p.key]:undefined;});
  if(!target)return null;bindings[r.key]=target;
 }
 // Levels holding records without a parent in the source must allow root records.
 for(const r of records)if(!r.parentId){const n=graph.nodes.find(n=>n.id===bindings[r.key]);if(n)n.allowRoot=true;}
 // Carry over the cards, KPI card and input rules set on the level most of these records used.
 const old=d.draft;for(const n of graph.nodes){if(isConstantType(n.type))continue;const votes=new Map<string,number>();for(const r of records)if(bindings[r.key]===n.id&&r.nodeId)votes.set(r.nodeId,(votes.get(r.nodeId)??0)+1);const fromId=[...votes].sort((a,b)=>b[1]-a[1])[0]?.[0],from=old.nodes.find(v=>v.id===fromId&&v.type===n.type)??old.nodes.find(v=>v.type===n.type&&(n.type!=='objective'||v.objectiveKind===n.objectiveKind));if(!from)continue;if(from.card)n.card=structuredClone(from.card);if(from.kpiCard)n.kpiCard=structuredClone(from.kpiCard);if(from.inputRules)n.inputRules=structuredClone(from.inputRules);}
 if(validGraph(graph)!==null||graphDataIssues(s,strategyId,graph,bindings).length)return null;
 return {graph,bindings};
}

/**
 * One-time proposal: strategies still on the inherited (legacy) drawing get the professional
 * structure as their draft. An admin-approved design is never touched.
 */
export function ensureStrategyBlueprints(s:AppState){
 const designs=s.manual?.strategyDesigns;if(!designs||!s.importManifest)return s;
 for(const strategy of s.manual!.strategies){const d=designs[strategy.id];if(!d||d.blueprint||d.approved?.origin!=='legacy')continue;
  const plan=strategyBlueprint(s,strategy.id);if(!plan)continue;
  d.draft=plan.graph;d.bindings=plan.bindings;d.parentBindings={};d.blueprint=BLUEPRINT_ID;}
 return s;
}
