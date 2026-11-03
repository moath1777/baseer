import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {importedWorkspace,IMPORT_ID} from '../server/import-workspace.ts';
import {reading,performance,seed,periodLabel} from '../src/lib/domain.ts';
import {upgrade,trackingPeriods} from '../src/lib/manual.ts';
import {periodEnd} from '../src/lib/advanced.ts';
import {targetValue,targetLabel,codeLabel} from '../src/lib/import-display.ts';
import {visibleState,authorizeUpdate} from '../server/authorization.ts';
import {mergeLocalImport} from '../src/lib/local-import.ts';
import worker from '../server/worker.ts';

test('all source entities survive import with unique internal IDs and valid hierarchy',()=>{
 const s=importedWorkspace();assert.equal(s.kpis.length,357);assert.equal(s.workTasks!.length,250);assert.equal(s.cascadeUnits!.length,41);assert.equal(new Set(s.kpis.map(k=>k.id)).size,357);
 assert.equal(s.kpis.filter(k=>k.imported?.catalog==='program').length,88);
 assert.equal(s.kpis.filter(k=>k.imported?.officialCode==='OPR-ICT-01').length,2);
 assert.equal(s.kpis.filter(k=>!k.imported?.officialCode).length,88);
 assert.equal(s.kpis.reduce((n,k)=>n+k.readings.length,0),42);
 for(const k of s.kpis){assert.ok(k.imported?.sources.length);if(k.objective)assert.ok(s.objectives.some(o=>o.id===k.objective));assert.equal(k.readings.some(r=>r.period.startsWith('2026')),false);}
 for(const o of s.objectives){const seen=new Set([o.id]);let parent=o.parentId;while(parent){assert.ok(!seen.has(parent));seen.add(parent);const p=s.objectives.find(v=>v.id===parent);assert.ok(p);parent=p.parentId;}}
 assert.equal(s.programs.length,0);assert.equal(s.requests.length,0);assert.equal(s.users.some(u=>u.email.endsWith('@example.com')),false);assert.ok(Buffer.byteLength(JSON.stringify(s))<1500000);
});
test('percentages follow units, counts ignore erroneous percentage number formats, and missing targets stay missing',()=>{
 const s=importedWorkspace();const ratio=s.kpis.find(k=>k.id==='STR-SO1-06')!;assert.equal(ratio.targets!['2026-Y'],81);
 const count=s.kpis.find(k=>k.imported?.catalog==='program'&&k.name==='عدد السياسات التي تم تحديثها')!;assert.equal(count.targets!['2026-Q2'],3);assert.equal(count.targets!['2026-Q4'],7);
 const digital=s.kpis.find(k=>k.imported?.officialCode==='OPR-ICT-15')!;assert.equal(digital.readings[0].value,88.66);assert.equal(digital.readings[0].target,81);
 const missing=s.kpis.find(k=>!k.imported?.targetTexts['2026']&&k.imported?.catalog==='ministry')!;assert.equal(targetValue(missing,'2026-Q1'),null);assert.equal(targetLabel(missing,'2026-Q1'),'غير محدد للفترة');
 assert.equal(s.kpis.filter(k=>k.imported?.resultText2025==='501-600').every(k=>k.readings.length===0),true);
});
test('annual source measurements are never presented as fourth-quarter results',()=>{
 const s=importedWorkspace();const k=s.kpis.find(k=>k.frequency==='سنوي'&&k.readings.length)!;assert.ok(reading(k,'2025-Y'));assert.equal(reading(k,'2025-Q4'),undefined);assert.equal(performance(k,'2025-Q4'),null);
 const noPolarity=s.kpis.find(k=>k.imported?.polarityText==='ثنائي القطبية')!;assert.equal(performance(noPolarity,'2025-Y'),null);
 const internal=s.kpis.find(k=>!k.imported?.officialCode)!;assert.match(codeLabel(internal),/مرجع داخلي/);
});
test('half-year and multi-year frequencies keep their real measurement schedule',()=>{
 const k=importedWorkspace().kpis[0];assert.deepEqual(trackingPeriods({...k,start:'2026-01-01',frequency:'نصف سنوي',years:2}),['2026-H1','2026-H2','2027-H1','2027-H2']);
 assert.deepEqual(trackingPeriods({...k,start:'2026-01-01',frequency:'كل ثلاث سنوات',years:7}),['2026-Y','2029-Y','2032-Y']);assert.match(periodLabel('2026-H1'),/النصف الأول/);assert.equal(new Date(periodEnd('2026-H1')).toISOString(),'2026-06-30T20:59:59.000Z');
});
test('task snapshots preserve source statuses, cached calculations and invalid source dates',()=>{
 const s=importedWorkspace(),tasks=s.workTasks!;assert.equal(tasks[0].actual,100);assert.equal(tasks[0].planned,100);assert.equal(tasks[0].variance,0);assert.equal(tasks[2].actual,0);assert.equal(tasks[2].variance,-100);assert.equal(tasks.filter(t=>t.issues.length).length,12);assert.equal(tasks.filter(t=>t.status==='Finished').length,161);assert.equal(new Set(tasks.map(t=>t.id)).size,250);
});
test('import preserves actual workspace identities, unrelated user records and custom branding',()=>{
 const before=upgrade(seed());before.users.push({id:'real-owner',identity:'identity',email:'owner@company.test',name:'Owner',group:'Admin'});before.groups!.find(g=>g.name==='Admin')!.memberIds.push('real-owner');before.settings.vision='User strategy';before.kpis.push({...before.kpis[0],id:'USER-KPI',name:'Custom indicator'});const s=importedWorkspace(before);assert.equal(s.users.length,1);assert.equal(s.users[0].identity,'identity');assert.ok(s.groups!.find(g=>g.name==='Admin')!.memberIds.includes('real-owner'));assert.equal(s.settings.vision,'User strategy');assert.ok(s.kpis.some(k=>k.id==='USER-KPI'));
});
test('imported work tasks respect assignment and cannot be silently changed by a non-admin',()=>{
 const s=importedWorkspace();s.users.push({id:'member',name:'Ghadah',email:'member@company.test',group:'Members'});const p={identity:'member',userId:'member',name:'Ghadah',email:'member@company.test',role:'officer' as const,owner:false};const visible=visibleState(s,p);assert.ok(visible.workTasks!.length>0);assert.ok(visible.workTasks!.every(t=>t.owner===p.name||t.lead===p.name||t.support===p.name));const next=structuredClone(visible);next.workTasks![0].actual=99;assert.throws(()=>authorizeUpdate(s,next,p),/المشرف/);
});

test('local import preserves custom indicators and their existing objective ancestry',()=>{
 const before=upgrade(seed());const objective=before.kpis[0].objective;
 before.kpis.push({...before.kpis[0],id:'USER-CUSTOM',name:'User-created indicator'});
 before.settings.vision='Custom vision';before.manual!.strategies.push({id:'USER-STRATEGY',name:'Custom strategy',organization:'Unit',track:'Operational'});
 const local=mergeLocalImport(importedWorkspace(),before),server=importedWorkspace(before);
 for(const state of [local,server]){assert.equal(state.kpis.length,358);assert.ok(state.objectives.some(o=>o.id===objective));assert.equal(state.settings.vision,'Custom vision');assert.ok(state.manual!.strategies.some(s=>s.id==='USER-STRATEGY'));}
 assert.equal(local.audit.filter(a=>a.event==='bulk').length,1);assert.equal(before.kpis.length,13);
});
test('existing database imports atomically once with before/after snapshots and retains owner and audit',async()=>{
 const sql=new DatabaseSync(':memory:');for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));
 const original=upgrade(seed());original.users.push({id:'actual-owner',identity:'owner',email:'owner@company.test',name:'Owner',group:'Admin'});original.groups!.find(g=>g.name==='Admin')!.memberIds.push('actual-owner');sql.prepare('INSERT INTO workspaces(id,owner,state,revision) VALUES(?,?,?,?)').run('main','owner',JSON.stringify(original),7);
 const prepare=(query:string)=>{let values:any[]=[];const statement={bind(...v:any[]){values=v;return statement;},async first(){return sql.prepare(query).get(...values)??null;},async all(){return{results:sql.prepare(query).all(...values)};},async run(){return{meta:sql.prepare(query).run(...values)};}};return statement;};
 const env={DB:{prepare,async batch(statements:any[]){sql.exec('BEGIN');try{const result=[];for(const s of statements)result.push(await s.run());sql.exec('COMMIT');return result;}catch(e){sql.exec('ROLLBACK');throw e;}}},BUCKET:{async put(){},async get(){return null;}}} as any;
 const url='https://basir.test/api/state',headers={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@company.test',origin:'https://basir.test'};
 const response=await worker.fetch(new Request(url,{headers}),env);assert.equal(response.status,200);const first=await response.json() as any;assert.equal(first.state.kpis.length,357);assert.equal(first.revision,8);assert.equal(first.state.importManifest.id,IMPORT_ID);assert.equal(first.principal.owner,true);
 const snapshots=sql.prepare('SELECT id,state FROM workspace_snapshots ORDER BY id').all() as {id:string;state:string}[];assert.equal(snapshots.length,2);assert.equal(JSON.parse(snapshots.find(s=>s.id.endsWith('-before'))!.state).kpis.length,12);assert.equal(JSON.parse(snapshots.find(s=>s.id.endsWith('-after'))!.state).kpis.length,357);
 const second=await (await worker.fetch(new Request(url,{headers}),env)).json() as any;assert.equal(second.revision,8);assert.equal((sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE event='bulk'").get() as any).n,1);
 const backup=await worker.fetch(new Request('https://basir.test/api/import-backup',{headers}),env);assert.equal(backup.status,200);assert.equal((await backup.json() as any).kpis.length,12);
 sql.prepare('UPDATE workspaces SET state=?,revision=? WHERE id=?').run(JSON.stringify(original),9,'main');
 const restored=await (await worker.fetch(new Request(url,{headers}),env)).json() as any;assert.equal(restored.revision,9);assert.equal(restored.state.kpis.length,12);assert.equal((sql.prepare('SELECT COUNT(*) AS n FROM workspace_snapshots').get() as any).n,2);sql.close();
});
