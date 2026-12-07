import test from 'node:test';
import assert from 'node:assert/strict';
import {importedWorkspace} from '../server/import-workspace.ts';
import {upgrade} from '../src/lib/manual.ts';
import {approveStrategyDesign,designRecords,graphDataIssues} from '../src/lib/strategy-design.ts';
import {BLUEPRINT_ID,ensureStrategyBlueprints} from '../src/lib/strategy-blueprints.ts';

const bound=(s:ReturnType<typeof upgrade>,id:string)=>{const d=s.manual!.strategyDesigns![id],out:Record<string,number>={};for(const v of Object.values(d.bindings))out[v]=(out[v]??0)+1;return out;};

test('imported strategies get a structure that mirrors the Excel hierarchy as a draft', ()=>{
 const s=upgrade(importedWorkspace());
 for(const id of ['STR-1','STR-2']){const d=s.manual!.strategyDesigns![id];assert.equal(d.blueprint,BLUEPRINT_ID);assert.equal(d.approved?.origin,'legacy','the inherited drawing stays in use until approval');assert.deepEqual(graphDataIssues(s,id,d.draft,d.bindings),[]);}
 assert.deepEqual(bound(s,'STR-2'),{'m-objective':8,'m-benefit':21,'m-unit-objective':82,'m-kpi':58,'m-unit-kpi':211});
 assert.deepEqual(bound(s,'STR-1'),{'p-goal':5,'p-enabler':3,'p-operational':17,'p-kpi':13,'p-operational-kpi':75});
});

test('approving the proposed structures keeps every record and its parent', ()=>{
 const links=(v:ReturnType<typeof upgrade>)=>[...v.objectives.map(o=>[o.id,o.parentId] as const),...v.kpis.map(k=>[k.id,k.objective] as const)];
 let s=upgrade(importedWorkspace());const parents=new Map<string,string|undefined>(links(s));
 for(const id of ['STR-1','STR-2'])s=approveStrategyDesign(s,id,'admin');
 assert.equal(s.kpis.length,357);assert.equal(s.objectives.length,136);
 for(const [id,parent] of links(s))assert.equal(parent,parents.get(id));
 for(const id of ['STR-1','STR-2']){const g=s.manual!.strategyDesigns![id].approved!.graph;assert.ok(designRecords(s,id).every(r=>g.nodes.some(n=>n.id===r.nodeId)));}
 const enabler=s.objectives.find(o=>o.name.trim()==='استدامة القدرات البشرية');assert.equal(enabler?.nodeId,'p-enabler');
});

test('an admin-approved design is never replaced', ()=>{
 let s=upgrade(importedWorkspace());s=approveStrategyDesign(s,'STR-1','admin');
 const d=s.manual!.strategyDesigns!['STR-1'];delete d.blueprint;const before=JSON.stringify(d);
 ensureStrategyBlueprints(s);assert.equal(JSON.stringify(s.manual!.strategyDesigns!['STR-1']),before);
});
