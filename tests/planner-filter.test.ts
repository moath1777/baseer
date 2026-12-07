import test from 'node:test';
import assert from 'node:assert/strict';
import {importedWorkspace} from '../server/import-workspace.ts';
import {upgrade} from '../src/lib/manual.ts';
import {approveStrategyDesign,isPlannerRoot} from '../src/lib/strategy-design.ts';
import {applyTreeFilter,branchFacts,emptyTreeFilter,facetCounts} from '../src/lib/planner-filter.ts';

function programme(){let s=upgrade(importedWorkspace());s=approveStrategyDesign(s,'STR-1','admin');const roots=s.objectives.filter(o=>o.strategyId==='STR-1'&&isPlannerRoot(s,o));return {s,roots,facts:branchFacts(s,roots,'2026-Q3')};}

test('main item facet splits programme goals from enablers', ()=>{
 const {roots,facts}=programme();
 const counts=facetCounts(facts.values(),emptyTreeFilter(),'level',['all','p-goal','p-enabler']);
 assert.deepEqual(counts,{all:8,'p-goal':5,'p-enabler':3});
 const enablers=applyTreeFilter(roots,facts,{...emptyTreeFilter(),level:'p-enabler'});
 assert.equal(enablers.length,3);assert.ok(enablers.every(o=>o.nodeId==='p-enabler'));
});

test('branch facts count indicators at any depth and filters combine', ()=>{
 const {s,roots,facts}=programme();
 const total=[...facts.values()].reduce((n,b)=>n+b.kpis.length,0);assert.equal(total,s.kpis.filter(k=>k.strategyId==='STR-1').length);
 const withStrategic=applyTreeFilter(roots,facts,{...emptyTreeFilter(),kpiLevel:'p-kpi'});
 assert.ok(withStrategic.length>0&&withStrategic.every(o=>facts.get(o.id)!.kpiLevels.has('p-kpi')));
 const none=applyTreeFilter(roots,facts,{...emptyTreeFilter(),content:'empty'});assert.ok(none.every(o=>!facts.get(o.id)!.kpis.length));
 const sorted=applyTreeFilter(roots,facts,{...emptyTreeFilter(),sort:'kpis'}).map(o=>facts.get(o.id)!.kpis.length);
 assert.deepEqual(sorted,[...sorted].sort((a,b)=>b-a));
});
