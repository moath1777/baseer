import type {AppState,Objective} from './domain.ts';
import {validGraph,isConstantType,type Graph,type ElementType} from './advanced.ts';
import {missingInputs,customFieldsFor} from './input-rules.ts';

export type StrategyDesign={legacyBackup?:Graph;/** Set once the professional structure for imported data has been proposed (see strategy-blueprints). */blueprint?:string;draft:Graph;bindings:Record<string,string>;parentBindings?:Record<string,string>;approved?:{graph:Graph;version:number;at:string;by:string;origin:'legacy'|'admin'};contentNodes?:Record<string,string>;contentParents?:Record<string,string>;content:{vision:string;mission:string;values:string[]}};
export type DesignRecord={key:string;id:string;name:string;kind:ElementType;nodeId?:string;parentId?:string;row:any};
export function defaultStrategyGraph():Graph{
 const nodes:Graph['nodes']=[
  {id:'vision',name:'الرؤية',english:'Vision',type:'vision',x:60,y:40,multiple:false},
  {id:'mission',name:'الرسالة',english:'Mission',type:'mission',x:420,y:40,multiple:false},
  {id:'values',name:'القيم',english:'Values',type:'values',x:780,y:40,multiple:false},
  {id:'focus',name:'المحور',english:'Focus area',type:'focus',x:60,y:230,multiple:true},
  {id:'strategic',name:'الهدف الاستراتيجي',english:'Strategic objective',type:'objective',objectiveKind:'هدف استراتيجي',x:420,y:230,multiple:true},
  {id:'benefit',name:'الفائدة',english:'Benefit',type:'objective',objectiveKind:'فائدة',x:420,y:430,multiple:true},
  {id:'operational',name:'الهدف التشغيلي',english:'Operational objective',type:'objective',objectiveKind:'هدف تشغيلي',x:420,y:630,multiple:true},
  {id:'kpi',name:'مؤشر الأداء',english:'KPI',type:'kpi',x:800,y:630,multiple:true},
  {id:'initiative',name:'المبادرة / البرنامج',english:'Initiative / program',type:'initiative',x:800,y:230,multiple:true},
 ];
 const pairs=[['focus','strategic'],['strategic','benefit'],['strategic','operational'],['benefit','operational'],['strategic','kpi'],['benefit','kpi'],['operational','kpi'],['strategic','initiative']];
 return {nodes,edges:pairs.map(([from,to],i)=>({id:'edge-'+i,from,to}))};
}
export function designRecords(s:AppState,strategyId:string):DesignRecord[]{const rows:DesignRecord[]=[
 ...s.objectives.filter(o=>(o.strategyId??'STR-1')===strategyId).map(o=>({key:'objective:'+o.id,id:o.id,name:o.name,kind:'objective' as const,nodeId:o.nodeId,parentId:o.parentId??o.modelParentId,row:o})),
 ...s.kpis.filter(k=>(k.strategyId??'STR-1')===strategyId).map(k=>({key:'kpi:'+k.id,id:k.id,name:k.name,kind:'kpi' as const,nodeId:k.nodeId,parentId:k.objective||k.modelParentId||undefined,row:k})),
 ...s.programs.filter(p=>(p.strategyId??'STR-1')===strategyId).map(p=>({key:'program:'+p.id,id:p.id,name:p.name,kind:'initiative' as const,nodeId:p.nodeId,parentId:p.parentId,row:p})),
 ...(s.manual?.elements??[]).filter(e=>e.strategyId===strategyId).map(e=>({key:'element:'+e.id,id:e.id,name:e.name,kind:(s.manual?.strategyDesigns?.[strategyId]?.approved?.graph.nodes.find(n=>n.id===e.nodeId)?.type??s.manual?.advanced?.graph.nodes.find(n=>n.id===e.nodeId)?.type??'custom') as ElementType,nodeId:e.nodeId,parentId:e.parentId,row:e})),
 ];const active=s.manual?.strategyDesigns?.[strategyId]?.approved;
 // Vision, mission and values are fixed statements (StrategyDesign.content), not records bound to drawing levels.
return rows.map(r=>active?.origin==='legacy'&&!r.nodeId?{...r,nodeId:inferredNode(active.graph,r)?.id}:r);}
export function newStrategyDesign():StrategyDesign{return {draft:defaultStrategyGraph(),bindings:{},content:{vision:'',mission:'',values:[]}};}
function inferredNode(g:Graph,r:DesignRecord){return g.nodes.find(n=>n.id===r.nodeId&&n.type===r.kind)??(r.kind==='objective'?g.nodes.find(n=>n.type==='objective'&&(n.objectiveKind??'هدف استراتيجي')===(r.row.type??'هدف استراتيجي')):undefined)??g.nodes.find(n=>n.type===r.kind);}
/** One-time isolation of existing drawings and bindings; never overwrite a saved design. */
export function ensureStrategyDesigns(s:AppState){if(!s.manual)return s;const m=s.manual;m.strategyDesigns??={};
 for(const strategy of m.strategies){const existing=m.strategyDesigns[strategy.id];if(existing){if(existing.approved?.origin==='legacy'){const refs=designRecords(s,strategy.id),before=JSON.stringify(existing.approved.graph),sameDraft=JSON.stringify(existing.draft)===before;for(const r of refs)if(!r.row.nodeId){const n=inferredNode(existing.approved.graph,r);if(n){r.row.nodeId=n.id;if(!r.parentId)n.allowRoot=true;}}if(sameDraft)existing.draft=structuredClone(existing.approved.graph);}continue;}const legacy=strategy.modelId&&strategy.modelId!==(m.modelId??'default')?m.models?.find(v=>v.id===strategy.modelId)?.advanced?.graph:m.advanced?.graph;
  let legacyValid=false;try{legacyValid=!!legacy&&validGraph(legacy,false)===null;}catch{}let graph=structuredClone(legacyValid?legacy!:defaultStrategyGraph());
  for(const node of graph.nodes){node.multiple??=!['vision','mission','values'].includes(node.type);if(node.type==='objective')node.objectiveKind??=node.name.includes('فائدة')?'فائدة':node.name.includes('تشغيلي')?'هدف تشغيلي':'هدف استراتيجي';}
  for(const kind of ['فائدة','هدف تشغيلي'])if(!graph.nodes.some(n=>n.type==='objective'&&n.objectiveKind===kind)){const i=graph.nodes.length;graph.nodes.push({id:'legacy-level-'+i,name:kind,english:'',type:'objective',objectiveKind:kind,x:60+i%3*320,y:240+Math.floor(i/3)*160,multiple:true});}
  const strategic=graph.nodes.find(n=>n.type==='objective'&&n.objectiveKind==='هدف استراتيجي'),benefit=graph.nodes.find(n=>n.type==='objective'&&n.objectiveKind==='فائدة'),operational=graph.nodes.find(n=>n.type==='objective'&&n.objectiveKind==='هدف تشغيلي'),kpi=graph.nodes.find(n=>n.type==='kpi');
  for(const [a,b] of [[strategic,benefit],[strategic,operational],[benefit,operational],[benefit,kpi],[operational,kpi]])if(a&&b&&!graph.edges.some(e=>e.from===a.id&&e.to===b.id))graph.edges.push({id:'compat-edge-'+graph.edges.length,from:a.id,to:b.id});
  const refs=designRecords(s,strategy.id);
  for(const r of refs){if(r.kind==='objective'&&!graph.nodes.some(n=>n.type==='objective'&&n.objectiveKind===(r.row.type??'هدف استراتيجي'))){const i=graph.nodes.length;graph.nodes.push({id:'legacy-level-'+i,name:r.row.type??'هدف استراتيجي',english:'',type:'objective',objectiveKind:r.row.type??'هدف استراتيجي',x:60+i%3*320,y:240+Math.floor(i/3)*160,multiple:true});}let n=inferredNode(graph,r);if(!n){n={id:'legacy-'+r.kind,name:r.kind,english:'',type:r.kind,x:60,y:800,multiple:true};graph.nodes.push(n);}r.row.nodeId=n.id;r.nodeId=n.id;if(!r.parentId)n.allowRoot=true;}
  for(const r of refs){const parent=refs.find(v=>v.id===r.parentId);if(parent&&parent.nodeId!==r.nodeId&&!graph.edges.some(e=>e.from===parent.nodeId&&e.to===r.nodeId))graph.edges.push({id:'legacy-edge-'+graph.edges.length,from:parent.nodeId!,to:r.nodeId!});}
  m.strategyDesigns[strategy.id]={...(legacy&&!legacyValid?{legacyBackup:structuredClone(legacy)}:{}),draft:structuredClone(graph),approved:{graph:structuredClone(graph),version:0,at:'',by:'',origin:'legacy'},bindings:{},content:{vision:s.settings.vision,mission:s.settings.mission,values:[...m.principles]}};
 }
 return s;
}
export function activeStrategyGraph(s:AppState,id?:string){return s.manual?.strategyDesigns?.[id??'STR-1']?.approved?.graph;}
export function strategyNodes(s:AppState,id:string,kind?:ElementType){return (activeStrategyGraph(s,id)?.nodes??[]).filter(n=>!kind||n.type===kind);}
export function canBeRoot(g:Graph,nodeId:string){const n=g.nodes.find(n=>n.id===nodeId);if(!n)return false;const incoming=g.edges.filter(e=>e.to===nodeId&&!isConstantType(g.nodes.find(v=>v.id===e.from)?.type??''));if(n.allowRoot&&!incoming.some(e=>e.optional===false))return true;return !incoming.length||incoming.every(e=>e.optional===true);}
/** An objective under a focus/descriptor remains a top-level row in the objective planner. */
export function canStartPlannerBranch(g:Graph,nodeId:string){return canBeRoot(g,nodeId)||g.edges.some(e=>e.to===nodeId&&g.nodes.some(n=>n.id===e.from&&n.type!=='objective'));}
export function allowedChildNodes(s:AppState,id:string,parentNodeId:string,kind?:ElementType){const g=activeStrategyGraph(s,id);return (g?.nodes??[]).filter(n=>(!kind||n.type===kind)&&g?.edges.some(e=>e.from===parentNodeId&&e.to===n.id));}
export function recordParents(s:AppState,id:string,nodeId:string,exclude?:string){const g=activeStrategyGraph(s,id),records=designRecords(s,id);
 return records.filter(parent=>{
  const edge=g?.edges.find(e=>e.from===parent.nodeId&&e.to===nodeId);
  if(parent.id===exclude||!edge)return false;
  if(edge.multiple!==false)return true;
  const parts=new Set<string>((parent.kind==='kpi'?parent.row.children??[]:[]).map((p:{id:string})=>p.id));
  return !records.some(child=>child.id!==exclude&&child.nodeId===nodeId&&(child.parentId===parent.id||parts.has(child.id)));
 });}
export function graphDataIssues(s:AppState,id:string,graph:Graph,bindings:Record<string,string>={},parentBindings:Record<string,string>={}){
 const refs=designRecords(s,id).map(r=>{const nodeId=bindings[r.key]??r.nodeId,n=graph.nodes.find(n=>n.id===nodeId);return {...r,nodeId,parentId:Object.hasOwn(parentBindings,r.key)?parentBindings[r.key]||undefined:r.parentId,row:bindings[r.key]&&r.kind==='objective'?{...r.row,type:n?.objectiveKind??r.row.type}:r.row};}),issues:{key:string;name:string;message:string}[]=[];
 for(const r of refs){const n=graph.nodes.find(n=>n.id===r.nodeId);if(!n||n.type!==r.kind){issues.push({key:r.key,name:r.name,message:'اختر مستوى موجودًا من النوع الصحيح في الرسم.'});continue;}
  if(r.kind==='objective'&&r.row.type&&n.objectiveKind&&r.row.type!==n.objectiveKind)issues.push({key:r.key,name:r.name,message:'تصنيف الهدف لا يطابق المستوى المختار في الرسم.'});
  if(r.parentId?.startsWith('CONTENT-')){/* legacy link to a fixed statement; kept, never enforced */}
  else if(r.parentId){const parent=refs.find(v=>v.id===r.parentId);if(!parent||!graph.edges.some(e=>e.from===parent.nodeId&&e.to===n.id))issues.push({key:r.key,name:r.name,message:'ارتباط العنصر الرئيسي لا يطابق علاقة مسموحة في الرسم.'});}
  else if(!canBeRoot(graph,n.id))issues.push({key:r.key,name:r.name,message:'هذا المستوى يحتاج عنصرًا رئيسيًا حسب الرسم.'});
  if(r.kind==='kpi')for(const child of r.row.children??[]){const target=refs.find(v=>v.kind==='kpi'&&v.id===child.id);if(!target||!graph.edges.some(e=>e.from===n.id&&e.to===target.nodeId))issues.push({key:r.key,name:r.name,message:'ربط المؤشرات المركبة لا يطابق علاقة مسموحة بين مستويات المؤشرات في الرسم.'});}
  if(n.multiple===false&&refs.filter(v=>v.nodeId===n.id).length>1)issues.push({key:r.key,name:r.name,message:'المستوى لا يسمح بأكثر من عنصر واحد.'});
 }
 // Apply per-parent limits to both tree records and composite indicators.
 for(const edge of graph.edges){
  if(edge.multiple!==false&&edge.weighted===undefined)continue;
  for(const parent of refs.filter(r=>r.nodeId===edge.from)){
   const children=refs.filter(r=>r.parentId===parent.id&&r.nodeId===edge.to);
   const parts=(parent.kind==='kpi'?parent.row.children??[]:[]) as {id:string;weight:number}[];
   const linked=parts.filter(part=>refs.some(r=>r.kind==='kpi'&&r.id===part.id&&r.nodeId===edge.to));
   if(edge.multiple===false&&new Set([...children.map(r=>r.id),...linked.map(c=>c.id)]).size>1){
    for(const r of [parent,...children])issues.push({key:r.key,name:r.name,message:'العلاقة تسمح بعنصر تابع واحد فقط من هذا المستوى لكل عنصر رئيسي.'});
   }
   const checkWeight=(r:DesignRecord,value:unknown)=>{
    if(value===undefined)return;
    if(edge.weighted===false&&value!==1||edge.weighted===true&&(typeof value!=='number'||!Number.isFinite(value)||value<=0))
     issues.push({key:r.key,name:r.name,message:'راجع الوزن في هذه العلاقة. الوزن المحايد هو 1 عند تعطيل الأوزان.'});
   };
   for(const child of children)checkWeight(child,child.row.weight);
   for(const part of linked)checkWeight(parent,part.weight);
  }
 }
 return issues;
}
export function saveDesignDraft(s:AppState,id:string,graph:Graph){const error=validGraph(graph,false);if(error)throw Error(error);if(!s.manual?.strategies.some(v=>v.id===id))throw Error('الاستراتيجية غير موجودة.');const next=structuredClone(s),d=next.manual!.strategyDesigns![id];if(!d)throw Error('أعد فتح الاستراتيجية.');d.draft=structuredClone(graph);return next;}
export function approveStrategyDesign(s:AppState,id:string,by:string,now=new Date().toISOString()){
 const next=structuredClone(s),d=next.manual?.strategyDesigns?.[id];if(!d)throw Error('اختر الاستراتيجية.');const error=validGraph(d.draft);if(error)throw Error(error);const issues=graphDataIssues(next,id,d.draft,d.bindings,d.parentBindings);if(issues.length)throw Error(`تعذر الاعتماد: ${issues.length} ارتباطات تحتاج معالجة. افتح «ربط البيانات بالرسم».`);
 for(const r of designRecords(next,id))if(d.bindings[r.key]){if(r.key.startsWith('content:')){d.contentNodes??={};d.contentNodes[r.key.slice(8)]=d.bindings[r.key];continue;}r.row.nodeId=d.bindings[r.key];if(r.kind==='objective'){const n=d.draft.nodes.find(n=>n.id===r.row.nodeId);if(n?.objectiveKind)r.row.type=n.objectiveKind;}}
 const records=designRecords(next,id);for(const r of records)if(Object.hasOwn(d.parentBindings??{},r.key)){const parentId=d.parentBindings![r.key]||undefined,parent=records.find(v=>v.id===parentId);if(r.key.startsWith('content:')){d.contentParents??={};d.contentParents[r.key.slice(8)]=parentId??'';}else if(r.kind==='objective'){r.row.parentId=parent?.kind==='objective'?parentId:undefined;r.row.modelParentId=parent?.kind!=='objective'?parentId:undefined;}else if(r.kind==='kpi'){r.row.objective=parent?.kind==='objective'?parentId:'';r.row.modelParentId=parent?.kind!=='objective'?parentId:undefined;}else r.row.parentId=parentId;}
 d.approved={graph:structuredClone(d.draft),version:(d.approved?.version??0)+1,at:now,by,origin:'admin'};d.bindings={};d.parentBindings={};return next;
}
const stable=(v:unknown):string=>Array.isArray(v)?'['+v.map(stable).join(',')+']':v&&typeof v==='object'?'{'+Object.entries(v).filter(([,x])=>x!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,x])=>k+':'+stable(x)).join(',')+'}':JSON.stringify(v)??'';
export function validateDesignTransitions(previous:AppState,next:AppState,actorId:string){
 for(const strategy of next.manual?.strategies??[]){const d=next.manual?.strategyDesigns?.[strategy.id],old=previous.manual?.strategyDesigns?.[strategy.id];if(!d){if(old)throw Error('لا يمكن إزالة رسم استراتيجية موجودة.');next.manual!.strategyDesigns??={};next.manual!.strategyDesigns[strategy.id]=newStrategyDesign();continue;}
  if(stable(d.draft)!==stable(old?.draft)){const draftError=validGraph(d.draft,false);if(draftError)throw Error(draftError);}
  if(!d.bindings||typeof d.bindings!=='object'||Object.values(d.bindings).some(v=>typeof v!=='string'))throw Error('ارتباطات المسودة غير صالحة.');
  if(d.parentBindings&&(typeof d.parentBindings!=='object'||Object.values(d.parentBindings).some(v=>typeof v!=='string')))throw Error('ارتباطات العناصر الرئيسية غير صالحة.');
  if(d.approved&&stable(d.approved)!==stable(old?.approved)){
   if(d.approved.version!==(old?.approved?.version??0)+1||d.approved.origin!=='admin'||stable(d.approved.graph)!==stable(d.draft))throw Error('اعتماد الرسم يجب أن ينشئ نسخة جديدة مطابقة للمسودة.');
   const error=validGraph(d.approved.graph);if(error)throw Error(error);if(graphDataIssues(next,strategy.id,d.approved.graph).length)throw Error('عالج ارتباطات البيانات قبل اعتماد الرسم.');d.approved.by=actorId;d.approved.at=new Date().toISOString();
  }else if(old?.approved&&!d.approved)throw Error('تظل النسخة المعتمدة محفوظة حتى اعتماد نسخة بديلة.');
 }
 for(const id of Object.keys(next.manual?.strategyDesigns??{}))if(!next.manual?.strategies.some(v=>v.id===id))throw Error('رسم مرتبط باستراتيجية غير موجودة.');
}
/** Enforce drawings on structural writes. Measurement and comments remain unaffected. */
export function validateStructureChanges(previous:AppState,next:AppState){
 for(const strategy of next.manual?.strategies??[]){const graph=activeStrategyGraph(next,strategy.id),before=designRecords(previous,strategy.id),after=designRecords(next,strategy.id),changed=after.filter(r=>{const old=before.find(v=>v.key===r.key);return !old||stable([old.nodeId,old.parentId,old.kind,old.row.type,old.row.weight,old.row.children])!==stable([r.nodeId,r.parentId,r.kind,r.row.type,r.row.weight,r.row.children]);}),deleted=before.filter(r=>!after.some(v=>v.key===r.key));
  // Mandatory inputs set in «إدارة البطاقات»: new records must fill them; existing records may not clear them.
  if(graph){const custom=customFieldsFor(next,strategy.id);for(const r of after){const level=graph.nodes.find(n=>n.id===r.nodeId),missing=missingInputs(level,r.kind,r.row,custom);if(!missing.length)continue;const old=before.find(v=>v.key===r.key),was=old?missingInputs(level,old.kind,old.row,custom):[],added=missing.filter(m=>!was.includes(m));if(added.length)throw Error(r.name+': حقول إلزامية غير مكتملة — '+added.join('، '));}}
  if(!changed.length&&!deleted.length)continue;
  if(!graph)throw Error('اعتمد رسم الاستراتيجية قبل إضافة عناصرها أو تغيير ارتباطاتها.');const changedIds=new Set([...changed,...deleted].map(r=>r.id));const issues=graphDataIssues(next,strategy.id,graph).filter(i=>changed.some(r=>r.key===i.key)||after.some(r=>!!r.parentId&&changedIds.has(r.parentId)&&i.key===r.key)||after.some(r=>r.kind==='kpi'&&(r.row.children??[]).some((c:{id:string})=>changedIds.has(c.id))&&i.key===r.key));if(issues.length)throw Error(issues[0].name+': '+issues[0].message);
  for(const r of changed)if(!before.some(v=>v.key===r.key)&&graph.nodes.find(n=>n.id===r.nodeId)?.integrated)throw Error('المستوى المحدد مصدر متكامل؛ الإضافة اليدوية غير متاحة له.');
 }
}

export function isPlannerRoot(s:AppState,o:Objective){if(o.parentId)return false;if(o.modelParentId)return true;if(!['فائدة','هدف تشغيلي'].includes(o.type??''))return true;const d=s.manual?.strategyDesigns?.[o.strategyId??'STR-1'];return d?.approved?.origin==='admin'&&canBeRoot(d.approved.graph,o.nodeId??'');}
