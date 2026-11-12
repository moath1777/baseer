import test from 'node:test';
import assert from 'node:assert/strict';
import {importedWorkspace} from '../server/import-workspace.ts';
import {upgrade} from '../src/lib/manual.ts';
import {newStrategyDesign,isPlannerRoot} from '../src/lib/strategy-design.ts';
import {strategyDependencies,objectiveDependencies} from '../src/lib/dependencies.ts';
import {strategyLinks,strategyDeleteReason,strategyOptionLabel,unlinkSubStrategy,deleteStrategy} from '../src/lib/strategies.ts';
import {plannerForest,plannerResultRoots,deletePlannerObjective} from '../src/lib/planner-tree.ts';
import {filterRecords} from '../src/lib/filters.ts';
import {objectiveFields} from '../src/lib/view-fields.ts';
import {authorizeUpdate} from '../server/authorization.ts';
const admin={userId:'local-admin',identity:'admin',name:'Admin',email:'admin@example.com',role:'admin' as const,owner:true};
function fixture(){const s=upgrade(importedWorkspace());for(const id of ['duplicate-a','duplicate-b']){s.manual!.strategies.push({id,name:'تجربة',organization:'اختبار',track:'استراتيجي'});s.manual!.strategyDesigns![id]=newStrategyDesign();}const orphan=s.objectives.filter(o=>!o.parentId&&!isPlannerRoot(s,o)).slice(0,2);assert.equal(orphan.length,2);orphan.forEach(o=>o.subStrategyId='duplicate-a');return {s,orphan};}

test('sub-strategy search reveals matching orphan benefits rather than a false empty tree',()=>{
 const {s,orphan}=fixture(),matched=filterRecords(s.objectives,objectiveFields(s),{mode:'all',rules:[{id:'r',field:'subStrategyId',operator:'eq',value:'duplicate-a'}]}),forest=plannerForest(s.objectives,new Set(matched.map(o=>o.id)));
 assert.equal(matched.length,2);assert.equal(plannerResultRoots(s,forest,false).length,0);assert.deepEqual(plannerResultRoots(s,forest,true).map(o=>o.id),orphan.map(o=>o.id));assert.equal(strategyLinks(s,'duplicate-a').subStrategies,matched.length);
});

test('duplicate legacy strategy labels stay distinct and filters use exact identifiers',()=>{
 const {s}=fixture(),fields=objectiveFields(s),options=fields.find(f=>f.key==='subStrategyId')!.options!;
 assert.notEqual(strategyOptionLabel(s,'duplicate-a'),strategyOptionLabel(s,'duplicate-b'));assert.equal(new Set(options.filter(o=>o.value.startsWith('duplicate-')).map(o=>o.label)).size,2);
 const matches=filterRecords(s.objectives,fields,{mode:'all',rules:[{id:'r',field:'subStrategyId',operator:'eq',value:'duplicate-b'}]});assert.equal(matches.length,0);assert.equal(strategyDependencies(s,'duplicate-b').length,0);
});

test('unfiltered strategy dependencies name every blocking sub-strategy reference exactly',()=>{
 const {s,orphan}=fixture(),refs=strategyDependencies(s,'duplicate-a');assert.deepEqual(refs.map(r=>r.id),orphan.map(o=>o.id));assert.ok(refs.every(r=>r.kind==='subStrategy'&&r.name));assert.match(strategyDeleteReason(s,'duplicate-a'),/2 روابط/);assert.throws(()=>deleteStrategy(s,'duplicate-a'));
});

test('unlinking removes only the selected reference and enables deleting the empty strategy after all links are cleared',()=>{
 const {s,orphan}=fixture(),original=structuredClone(s);const one=unlinkSubStrategy(s,'duplicate-a',orphan[0].id);assert.deepEqual(s,original);assert.equal(strategyLinks(one,'duplicate-a').subStrategies,1);assert.doesNotThrow(()=>authorizeUpdate(s,one,admin));
 const two=unlinkSubStrategy(one,'duplicate-a',orphan[1].id);assert.equal(strategyDeleteReason(two,'duplicate-a'),'');assert.doesNotThrow(()=>authorizeUpdate(one,two,admin));
 const deleted=deleteStrategy(two,'duplicate-a');assert.equal(deleted.objectives.length,s.objectives.length);assert.deepEqual(deleted.kpis,s.kpis);assert.equal(deleted.objectives.find(o=>o.id===orphan[0].id)!.name,orphan[0].name);assert.ok(deleted.manual!.strategies.some(v=>v.id==='duplicate-b'));assert.doesNotThrow(()=>authorizeUpdate(two,deleted,admin));assert.throws(()=>unlinkSubStrategy(s,'duplicate-b',orphan[0].id));
});

test('filtered child counts cannot allow deletion of a parent that still has hidden dependencies',()=>{
 const {s}=fixture(),parent=s.objectives.find(o=>s.objectives.some(c=>c.parentId===o.id))!,matched=filterRecords(s.objectives,objectiveFields(s),{mode:'all',rules:[{id:'r',field:'id',operator:'eq',value:parent.id}]}),forest=plannerForest(s.objectives,new Set(matched.map(o=>o.id)));
 assert.equal(forest.children.get(parent.id)?.length??0,0);assert.ok(objectiveDependencies(s,parent.id).length>0);assert.throws(()=>deletePlannerObjective(s,parent.id),/أعد ربط/);
 const removed=structuredClone(s);removed.objectives=removed.objectives.filter(o=>o.id!==parent.id);assert.throws(()=>authorizeUpdate(s,removed,admin),/ربط/);
});

test('objective deletion checks model parents, programs and model elements as well as ordinary objective children',()=>{
 const {s}=fixture(),id=s.objectives[0].id;s.programs.push({id:'linked-program',name:'برنامج مرتبط',owner:'',sector:'',strategyId:'STR-1',parentId:id,start:'2026-01-01',end:'2026-12-31',initiatives:[]});s.manual!.elements!.push({id:'linked-element',name:'عنصر مرتبط',strategyId:'STR-1',nodeId:'custom',parentId:id,owner:'',sector:'',english:'',description:'',values:{},files:[]});s.kpis[0].modelParentId=id;
 const refs=objectiveDependencies(s,id);assert.ok(refs.some(r=>r.id==='linked-program'));assert.ok(refs.some(r=>r.id==='linked-element'));assert.ok(refs.some(r=>r.kind==='kpi'));assert.throws(()=>deletePlannerObjective(s,id));
 const removed=structuredClone(s);removed.objectives=removed.objectives.filter(o=>o.id!==id);assert.throws(()=>authorizeUpdate(s,removed,admin),/ربط/);
});

test('a genuinely unreferenced leaf can be deleted without altering any other source data',()=>{
 const {s}=fixture();s.objectives.push({id:'empty-leaf',name:'عنصر فارغ',type:'هدف استراتيجي',strategyId:'STR-1',nodeId:s.objectives.find(o=>o.type==='هدف استراتيجي')!.nodeId,owner:'',pillar:''});
 assert.equal(objectiveDependencies(s,'empty-leaf').length,0);const next=deletePlannerObjective(s,'empty-leaf');assert.equal(next.objectives.some(o=>o.id==='empty-leaf'),false);assert.deepEqual(next.kpis,s.kpis);assert.equal(s.objectives.some(o=>o.id==='empty-leaf'),true);
});
