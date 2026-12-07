import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/lib/domain.ts';
import {upgrade,withModel} from '../src/lib/manual.ts';
import {saveStrategy,deleteStrategy,transferAndDeleteStrategy} from '../src/lib/strategies.ts';
import {canStartPlannerBranch,newStrategyDesign,activeStrategyGraph,saveDesignDraft,approveStrategyDesign,graphDataIssues,validateStructureChanges,validateDesignTransitions,designRecords} from '../src/lib/strategy-design.ts';
import {authorizeUpdate,visibleState} from '../server/authorization.ts';
import {importedWorkspace} from '../server/import-workspace.ts';
import {savePlannerObjective} from '../src/lib/planner-tree.ts';
import {validCard,fieldText} from '../src/lib/card-layout.ts';
import {canBeRoot,recordParents} from '../src/lib/strategy-design.ts';
import {validGraph} from '../src/lib/advanced.ts';
const admin={identity:'owner',userId:'USR-03',name:'Admin',email:'admin@example.com',role:'admin' as const,owner:true};
function fixture(){let s=upgrade(seed());for(const id of ['A','B'])s=saveStrategy(s,{id,name:'Strategy '+id,organization:'Organization',track:'استراتيجي'});return s;}
function populated(){let s=approveStrategyDesign(fixture(),'A','admin','2026-11-12T08:00:00Z');s.manual!.elements??=[];s.manual!.elements.push({id:'focus-A',name:'Focus A',nodeId:'focus',strategyId:'A',english:'',description:'',owner:'',sector:'',values:{},files:[]});s.objectives.push({modelParentId:'focus-A',id:'root-A',name:'Root A',type:'هدف استراتيجي',nodeId:'strategic',strategyId:'A',owner:'',pillar:''},{id:'benefit-A',name:'Benefit A',type:'فائدة',nodeId:'benefit',strategyId:'A',parentId:'root-A',owner:'',pillar:''});s.kpis.push({...structuredClone(s.kpis[0]),id:'K-A',strategyId:'A',nodeId:'kpi',objective:'benefit-A'});return s;}

test('each strategy has independent draft, active revision and texts; new strategies require approval',()=>{
 const original=fixture(),before=structuredClone(original),graph=structuredClone(original.manual!.strategyDesigns!.A.draft);graph.nodes[0].name='Vision A';let s=saveDesignDraft(original,'A',graph);
 assert.deepEqual(original,before);assert.notDeepEqual(s.manual!.strategyDesigns!.A.draft,s.manual!.strategyDesigns!.B.draft);assert.equal(activeStrategyGraph(s,'A'),undefined);assert.equal(activeStrategyGraph(s,'B'),undefined);
 s=approveStrategyDesign(s,'A','actor-A','2026-11-12T08:00:00Z');assert.equal(s.manual!.strategyDesigns!.A.approved!.version,1);assert.equal(s.manual!.strategyDesigns!.A.approved!.by,'actor-A');assert.equal(activeStrategyGraph(s,'B'),undefined);
 s.manual!.strategyDesigns!.A.content.vision='A only';assert.equal(s.manual!.strategyDesigns!.B.content.vision,'');
});

test('editing a draft never changes the runtime graph and approval retains an immutable previous snapshot',()=>{
 const original=populated(),published=structuredClone(activeStrategyGraph(original,'A')!),graph=structuredClone(published);graph.nodes.find(n=>n.id==='strategic')!.name='New objective label';const s=saveDesignDraft(original,'A',graph);
 assert.deepEqual(withModel(s,'A').manual!.advanced!.graph,published);assert.deepEqual(activeStrategyGraph(original,'A'),published);
 const after=approveStrategyDesign(s,'A','reviewer');assert.equal(after.manual!.strategyDesigns!.A.approved!.version,2);assert.equal(activeStrategyGraph(after,'A')!.nodes.find(n=>n.id==='strategic')!.name,'New objective label');assert.deepEqual(activeStrategyGraph(original,'A'),published);
});

test('removing a used level blocks publication until affected data are explicitly rebound',()=>{
 let s=populated(),g=structuredClone(s.manual!.strategyDesigns!.A.draft);g.nodes=g.nodes.filter(n=>n.id!=='benefit');g.edges=g.edges.filter(e=>e.from!=='benefit'&&e.to!=='benefit');s=saveDesignDraft(s,'A',g);
 assert.ok(graphDataIssues(s,'A',g).some(i=>i.key==='objective:benefit-A'));assert.throws(()=>approveStrategyDesign(s,'A','admin'),/ارتباطات/);assert.ok(activeStrategyGraph(s,'A')!.nodes.some(n=>n.id==='benefit'));
 s.manual!.strategyDesigns!.A.bindings['objective:benefit-A']='operational';s=approveStrategyDesign(s,'A','admin');assert.equal(s.objectives.find(o=>o.id==='benefit-A')!.nodeId,'operational');assert.equal(s.objectives.find(o=>o.id==='benefit-A')!.type,'هدف تشغيلي');assert.equal(s.kpis.find(k=>k.id==='K-A')!.objective,'benefit-A');assert.equal(s.manual!.strategyDesigns!.A.approved!.version,2);
});

test('removing a used relationship, single-item levels and incompatible types block approval',()=>{
 const s=populated(),g=structuredClone(s.manual!.strategyDesigns!.A.draft);g.edges=g.edges.filter(e=>!(e.from==='benefit'&&e.to==='kpi'));assert.ok(graphDataIssues(s,'A',g).some(i=>i.key==='kpi:K-A'));
 const single=structuredClone(s);single.objectives.push({...single.objectives.find(o=>o.id==='root-A')!,id:'root-2'});const one=structuredClone(g);one.nodes.find(n=>n.id==='strategic')!.multiple=false;assert.ok(graphDataIssues(single,'A',one).some(i=>i.message.includes('واحد')));
 const wrong=structuredClone(s);wrong.manual!.strategyDesigns!.A.bindings['kpi:K-A']='vision';assert.throws(()=>approveStrategyDesign(wrong,'A','admin'),/ارتباطات/);
});

test('runtime writes reject cross-strategy parents, missing drafts, forbidden edges and manual integrated sources',()=>{
 const s=populated(),cross=structuredClone(s);cross.kpis.find(k=>k.id==='K-A')!.strategyId='B';assert.throws(()=>validateStructureChanges(s,cross),/اعتمد/);
 const unlinked=structuredClone(s);unlinked.kpis.find(k=>k.id==='K-A')!.objective='';assert.throws(()=>validateStructureChanges(s,unlinked),/رئيسي/);
 const wrong=structuredClone(s);wrong.kpis.find(k=>k.id==='K-A')!.objective=wrong.objectives.find(o=>(o.strategyId??'STR-1')==='STR-1')!.id;assert.throws(()=>validateStructureChanges(s,wrong),/علاقة مسموحة/);
 const integrated=structuredClone(s);integrated.manual!.strategyDesigns!.A.approved!.graph.nodes.find(n=>n.id==='kpi')!.integrated=true;const added=structuredClone(integrated);added.kpis.push({...added.kpis.find(k=>k.id==='K-A')!,id:'manual-new'});assert.throws(()=>validateStructureChanges(integrated,added),/مصدر متكامل/);
});

test('server verifies approval version, graph equality, mappings and authoritative approver identity',()=>{
 const s=populated(),forged=structuredClone(s);forged.manual!.strategyDesigns!.A.approved!.graph.nodes[0].name='Forged';assert.throws(()=>authorizeUpdate(s,forged,admin),/نسخة جديدة/);
 const next=approveStrategyDesign(s,'A','fake-client-name');const accepted=authorizeUpdate(s,next,admin);assert.equal(accepted.manual!.strategyDesigns!.A.approved!.by,admin.userId);
 const user=s.users[1],p={...admin,identity:'member',userId:user.id,name:user.name,email:user.email,owner:false,role:'officer' as const},view=structuredClone(visibleState(s,p));view.manual!.strategyDesigns!.A.draft.nodes[0].name='Not allowed';assert.throws(()=>authorizeUpdate(s,view,p),/غير مصرح/);
 const unsafe=structuredClone(s);delete unsafe.manual!.strategyDesigns!.A;assert.throws(()=>validateDesignTransitions(s,unsafe,'admin'),/إزالة رسم/);
});

test('migration isolates existing strategies and preserves imported counts, readings and unspecified parent relationships',()=>{
 const source=importedWorkspace(),dataBefore=JSON.parse(JSON.stringify({kpis:source.kpis.map(({nodeId,...k})=>k),objectives:source.objectives.map(({nodeId,...o})=>o),programs:source.programs}));const s=upgrade(source);
 assert.equal(s.kpis.length,357);assert.equal(s.objectives.length,136);assert.equal(s.objectives.filter(o=>!o.parentId&&['فائدة','هدف تشغيلي'].includes(o.type??'')).length,17);
 for(const st of s.manual!.strategies){const d=s.manual!.strategyDesigns![st.id];assert.equal(d.approved!.origin,'legacy');assert.equal(validGraph(d.draft),null);assert.equal(graphDataIssues(s,st.id,d.draft,d.bindings).length,0);assert.equal(graphDataIssues(s,st.id,d.approved!.graph).length,0);assert.ok(designRecords(s,st.id).every(r=>r.nodeId));}
 assert.deepEqual(JSON.parse(JSON.stringify({kpis:s.kpis.map(({nodeId,...k})=>k),objectives:s.objectives.map(({nodeId,...o})=>o),programs:s.programs})),dataBefore);
});

test('invalid and cyclic drawings cannot be saved and deleting a strategy removes its private diagram only',()=>{
 const s=fixture(),g=newStrategyDesign().draft;g.edges.push({id:'cycle',from:'operational',to:'strategic'});assert.throws(()=>saveDesignDraft(s,'A',g),/دورة/);
 const duplicate=newStrategyDesign().draft;duplicate.nodes.push({...duplicate.nodes[0]});assert.throws(()=>saveDesignDraft(s,'A',duplicate),/تتكرر/);
 const after=deleteStrategy(s,'A');assert.equal(after.manual!.strategyDesigns!.A,undefined);assert.deepEqual(after.manual!.strategyDesigns!.B,s.manual!.strategyDesigns!.B);
});


test('populated strategies can be deleted by explicitly transferring all data to a compatible approved strategy',()=>{
 let s=populated();s=approveStrategyDesign(s,'B','admin');const before=structuredClone(s),after=transferAndDeleteStrategy(s,'A','B');
 assert.deepEqual(s,before);assert.ok(!after.manual!.strategies.some(v=>v.id==='A'));assert.equal(after.manual!.strategyDesigns!.A,undefined);
 assert.equal(after.objectives.find(o=>o.id==='root-A')!.strategyId,'B');assert.equal(after.objectives.find(o=>o.id==='benefit-A')!.parentId,'root-A');assert.equal(after.kpis.find(k=>k.id==='K-A')!.strategyId,'B');assert.equal(after.manual!.elements!.find(e=>e.id==='focus-A')!.strategyId,'B');assert.equal(after.kpis.length,s.kpis.length);assert.equal(after.objectives.length,s.objectives.length);assert.deepEqual(after.kpis.find(k=>k.id==='K-A')!.readings,s.kpis.find(k=>k.id==='K-A')!.readings);
 assert.doesNotThrow(()=>authorizeUpdate(s,after,admin));
});

test('transfer fails atomically for a draft or incompatible target and cannot discard original records',()=>{
 const s=populated();assert.throws(()=>transferAndDeleteStrategy(s,'A','B'),/اعتمد/);let target=structuredClone(s),g=target.manual!.strategyDesigns!.B.draft;g.nodes=g.nodes.filter(n=>n.id!=='benefit');g.edges=g.edges.filter(e=>e.from!=='benefit'&&e.to!=='benefit');target=approveStrategyDesign(target,'B','admin');assert.throws(()=>transferAndDeleteStrategy(target,'A','B'),/ربطًا واضحًا/);
 const self=approveStrategyDesign(s,'B','admin');self.objectives.find(o=>o.id==='root-A')!.subStrategyId='A';assert.throws(()=>transferAndDeleteStrategy(self,'A','B'),/بنفسها/);
 const forged=structuredClone(s);forged.manual!.strategies=forged.manual!.strategies.filter(v=>v.id!=='A');delete forged.manual!.strategyDesigns!.A;forged.objectives=forged.objectives.filter(o=>o.strategyId!=='A');assert.throws(()=>authorizeUpdate(s,forged,admin));assert.ok(s.objectives.some(o=>o.id==='benefit-A'));
});

test('focus and descriptor relationships are real runtime links and cannot be removed while used',()=>{
 const s=populated(),broken=structuredClone(s);broken.objectives.find(o=>o.id==='root-A')!.modelParentId=undefined;assert.throws(()=>validateStructureChanges(s,broken),/رئيسي/);
 s.manual!.strategyDesigns!.A.content.vision='Our vision';let g=structuredClone(s.manual!.strategyDesigns!.A.draft);g.nodes=g.nodes.filter(n=>n.id!=='vision');// Vision, mission and values are fixed statements: removing their level never blocks approval.
 assert.ok(!graphDataIssues(s,'A',g).some(i=>i.key.startsWith('content:')));assert.ok(!designRecords(s,'A').some(r=>r.key.startsWith('content:')));
 const duplicate=structuredClone(s);duplicate.manual!.elements!.push({id:'second-vision',name:'Duplicate vision',strategyId:'A',nodeId:'vision',english:'',description:'',owner:'',sector:'',values:{},files:[]});duplicate.manual!.elements!.push({id:'third-vision',name:'Another vision',strategyId:'A',nodeId:'vision',english:'',description:'',owner:'',sector:'',values:{},files:[]});assert.ok(graphDataIssues(duplicate,'A',s.manual!.strategyDesigns!.A.draft).some(i=>i.message.includes('واحد')));
});


test('deleting model parents or descriptor records cannot strand objectives or model elements',()=>{
 const s=populated(),missingFocus=structuredClone(s);missingFocus.manual!.elements=missingFocus.manual!.elements!.filter(e=>e.id!=='focus-A');assert.throws(()=>validateStructureChanges(s,missingFocus),/علاقة مسموحة/);
 s.manual!.strategyDesigns!.A.content.vision='Vision A';s.manual!.elements!.push({id:'custom-child',name:'Derived element',strategyId:'A',nodeId:'focus',parentId:'CONTENT-A-vision',english:'',description:'',owner:'',sector:'',values:{},files:[]});const graph=s.manual!.strategyDesigns!.A.approved!.graph;graph.edges.push({id:'vision-focus',from:'vision',to:'focus'});// A legacy link to a fixed statement is kept but no longer enforced, and the vision edge no longer forces a parent.
 const removed=structuredClone(s);removed.manual!.strategyDesigns!.A.content.vision='';assert.doesNotThrow(()=>validateStructureChanges(s,removed));assert.ok(!graphDataIssues(s,'A',graph).some(i=>i.key==='element:custom-child'));
});


test('invalid legacy drawings are retained for recovery while isolated valid diagrams are initialized',()=>{
 const s=upgrade(seed());delete s.manual!.strategyDesigns;const original=structuredClone(s.manual!.advanced!.graph);original.edges.push({id:'invalid-self',from:original.nodes[0].id,to:original.nodes[0].id});s.manual!.advanced!.graph=original;const migrated=upgrade(s);for(const st of migrated.manual!.strategies){const d=migrated.manual!.strategyDesigns![st.id];assert.deepEqual(d.legacyBackup,original);assert.equal(validGraph(d.draft),null);}
});


test('draft parent remapping remains inactive until approval and supports moving to a new relationship',()=>{
 let s=populated(),g=structuredClone(s.manual!.strategyDesigns!.A.draft);g.edges=g.edges.filter(e=>!(e.from==='benefit'&&e.to==='kpi'));s=saveDesignDraft(s,'A',g);s.manual!.strategyDesigns!.A.parentBindings={'kpi:K-A':'root-A'};
 assert.equal(s.kpis.find(k=>k.id==='K-A')!.objective,'benefit-A');assert.equal(graphDataIssues(s,'A',g,s.manual!.strategyDesigns!.A.bindings,s.manual!.strategyDesigns!.A.parentBindings).length,0);
 const after=approveStrategyDesign(s,'A','admin');assert.equal(after.kpis.find(k=>k.id==='K-A')!.objective,'root-A');assert.equal(s.kpis.find(k=>k.id==='K-A')!.objective,'benefit-A');assert.deepEqual(after.manual!.strategyDesigns!.A.parentBindings,{});assert.doesNotThrow(()=>authorizeUpdate(s,after,admin));
 const invalid=structuredClone(s);invalid.manual!.strategyDesigns!.A.parentBindings!['kpi:K-A']='missing';assert.throws(()=>approveStrategyDesign(invalid,'A','admin'),/ارتباطات/);
 s.manual!.strategyDesigns!.A.content.vision='Vision';s.manual!.strategyDesigns!.A.content.mission='Mission';const contentAfter=approveStrategyDesign(s,'A','admin');assert.equal(contentAfter.manual!.strategyDesigns!.A.content.mission,'Mission');const edited=structuredClone(contentAfter);edited.manual!.strategyDesigns!.A.content={vision:'New vision',mission:'Mission',values:['Integrity']};assert.doesNotThrow(()=>authorizeUpdate(contentAfter,edited,admin));
});


test('planner can create a strategic objective beneath a focus required by its approved drawing',()=>{
 const s=populated(),g=activeStrategyGraph(s,'A')!;assert.equal(canStartPlannerBranch(g,'strategic'),true);assert.equal(canStartPlannerBranch(g,'benefit'),false);
 const input={id:'new-root',name:'New strategic objective',strategyId:'A',nodeId:'strategic',type:'هدف استراتيجي',owner:'QA',pillar:'',modelParentId:'focus-A'};const after=savePlannerObjective(s,input,'root');assert.equal(after.objectives.find(o=>o.id==='new-root')!.modelParentId,'focus-A');assert.equal(after.objectives.find(o=>o.id==='new-root')!.parentId,undefined);
 assert.throws(()=>savePlannerObjective(s,{...input,modelParentId:undefined},'root'),/رئيسي/);assert.doesNotThrow(()=>authorizeUpdate(s,after,admin));
});

test('publication applies each strategy’s own layout, optional parent, cardinality and weight rules',()=>{
 let state=populated();
 const draftA=structuredClone(activeStrategyGraph(state,'A')!);
 const benefit=draftA.nodes.find(n=>n.id==='benefit')!;
 benefit.card={title:['owner'],body:['parent','name']};
 Object.assign(draftA.edges.find(e=>e.from==='strategic'&&e.to==='benefit')!,{multiple:false,weighted:false,optional:true});
 const draftB=structuredClone(state.manual!.strategyDesigns!.B.draft);
 draftB.nodes.find(n=>n.id==='benefit')!.card={title:['name'],body:['weight']};
 state=approveStrategyDesign(saveDesignDraft(state,'B',draftB),'B','admin');
 state=saveDesignDraft(state,'A',draftA);
 assert.equal(activeStrategyGraph(state,'A')!.nodes.find(n=>n.id==='benefit')!.card,undefined);
 assert.equal(canBeRoot(activeStrategyGraph(state,'A')!,'benefit'),false);
 state=approveStrategyDesign(state,'A','admin');
 const graphA=activeStrategyGraph(state,'A')!,graphB=activeStrategyGraph(state,'B')!;
 assert.deepEqual(graphA.nodes.find(n=>n.id==='benefit')!.card,benefit.card);
 assert.deepEqual(graphB.nodes.find(n=>n.id==='benefit')!.card,{title:['name'],body:['weight']});
 assert.ok(canBeRoot(graphA,'benefit'));assert.equal(canBeRoot(graphB,'benefit'),false);
 assert.ok(!recordParents(state,'A','benefit').some(p=>p.id==='root-A'));
 assert.ok(recordParents(state,'A','benefit','benefit-A').some(p=>p.id==='root-A'));
 const child=state.objectives.find(o=>o.id==='benefit-A')!;
 assert.throws(()=>savePlannerObjective(state,{...child,id:'extra'},'child','root-A'),/تابع واحد/);
 assert.throws(()=>savePlannerObjective(state,{...child,weight:2},'edit'),/الوزن/);
 assert.doesNotThrow(()=>savePlannerObjective(state,{...child,weight:1},'edit'));
 assert.doesNotThrow(()=>savePlannerObjective(state,{...child,parentId:undefined,id:'free'},'level'));
});

test('per-level cards reject unsupported/duplicate fields, keep zero and render custom values safely',()=>{
 assert.equal(validCard('objective',{title:['name'],body:['name']}),false);
 assert.equal(validCard('objective',{title:[],body:['owner']}),false);
 assert.equal(validCard('objective',{title:['name'],body:['frequency']}),false);
 assert.equal(fieldText('baseline',{baseline:0}),'0');
 assert.equal(fieldText('parent',{},'المحور'),'المحور');
 const fields=[{id:'x',visible:true,name:'الدليل',type:'مرفقات'}];
 assert.equal(fieldText('custom:x',{values:{x:'[{"name":"proof.pdf","data":"private-content"}]'}},undefined,fields),'proof.pdf');
});
