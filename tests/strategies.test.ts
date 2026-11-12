import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/lib/domain.ts';
import {upgrade} from '../src/lib/manual.ts';
import {saveStrategy,deleteStrategy,strategyDeleteReason,strategyLinks,validateStrategyChanges} from '../src/lib/strategies.ts';
import {authorizeUpdate,visibleState} from '../server/authorization.ts';
import {stateAudit} from '../src/lib/audit.ts';
const fixture=()=>upgrade(seed());
const admin={identity:'owner',userId:'USR-03',name:'Admin',email:'admin@example.com',role:'admin' as const,owner:true};
const extra={id:'test-strategy',name:'تجربة',organization:'البرنامج',track:'استراتيجي',modelId:'default'};

test('create and rename require unique normalized names while existing duplicate rows remain independently editable',()=>{
 let s=saveStrategy(fixture(),extra);assert.equal(s.manual!.strategies.at(-1)!.name,'تجربة');
 assert.throws(()=>saveStrategy(s,{...extra,id:'other',name:'  تجربة  '}),/موجود/);
 s.manual!.strategies.push({...extra,id:'historic-copy'});
 s=saveStrategy(s,{...extra,organization:'الوزارة'});assert.equal(s.manual!.strategies.find(v=>v.id===extra.id)!.organization,'الوزارة');
 const renamed=saveStrategy(s,{...extra,name:'استراتيجية التحول 2027'});
 validateStrategyChanges(s,renamed);assert.equal(renamed.manual!.strategies.find(v=>v.id==='historic-copy')!.name,'تجربة');
 assert.throws(()=>saveStrategy(renamed,{...extra,id:'historic-copy',name:'استراتيجية التحول 2027'}),/موجود/);
});

test('deleting one empty duplicate removes that identifier alone and keeps all imported data unchanged',()=>{
 const s=saveStrategy(fixture(),extra);s.manual!.strategies.push({...extra,id:'copy-2'},{...extra,id:'copy-3'});
 const after=deleteStrategy(s,'copy-2');validateStrategyChanges(s,after);
 assert.ok(!after.manual!.strategies.some(v=>v.id==='copy-2'));assert.equal(after.manual!.strategies.filter(v=>v.name==='تجربة').length,2);
 assert.deepEqual(after.kpis,s.kpis);assert.deepEqual(after.objectives,s.objectives);assert.deepEqual(after.programs,s.programs);
 const audit=stateAudit(s,after,{actor:'Admin',actorId:'USR-03',requestId:'strategy-delete',route:'local',revision:0,source:'local'});
 assert.ok(audit.some(e=>e.event==='delete'&&e.entityType==='strategy'&&e.entityId==='copy-2'));
});

test('linked objectives, indicators, programs, model elements and sub-strategy references prevent deletion',()=>{
 const s=saveStrategy(fixture(),extra);
 const changes=[
  (n:typeof s)=>{n.objectives[0].strategyId=extra.id;},
  (n:typeof s)=>{n.kpis[0].strategyId=extra.id;},
  (n:typeof s)=>{n.programs[0].strategyId=extra.id;},
  (n:typeof s)=>{n.manual!.elements=[{id:'element',nodeId:'node-1',name:'عنصر',english:'',description:'',owner:'',sector:'',strategyId:extra.id,values:{},files:[]}];},
  (n:typeof s)=>{n.objectives[0].subStrategyId=extra.id;},
 ];
 for(const change of changes){const linked=structuredClone(s);change(linked);assert.ok(strategyDeleteReason(linked,extra.id));assert.throws(()=>deleteStrategy(linked,extra.id));
  const forged=structuredClone(linked);forged.manual!.strategies=forged.manual!.strategies.filter(v=>v.id!==extra.id);assert.throws(()=>authorizeUpdate(linked,forged,admin),/ارتباطها/);
 }
 assert.ok(strategyLinks(s,'STR-1').indicators>0);assert.throws(()=>deleteStrategy(s,'unknown'),/غير موجودة/);
});

test('server rejects duplicate creation and empty strategy lists; non-admin cannot manage strategies',()=>{
 const s=saveStrategy(fixture(),extra),forged=structuredClone(s);forged.manual!.strategies.push({...extra,id:'forged'});assert.throws(()=>authorizeUpdate(s,forged,admin),/موجود/);
 const after=deleteStrategy(s,extra.id);assert.ok(authorizeUpdate(s,after,admin).manual!.strategies.every(v=>v.id!==extra.id));
 const user=s.users[1],member={...admin,identity:'member',userId:user.id,name:user.name,email:user.email,role:'officer' as const,owner:false};const submitted=structuredClone(visibleState(s,member));submitted.manual!.strategies=submitted.manual!.strategies.filter(v=>v.id!==extra.id);assert.throws(()=>authorizeUpdate(s,submitted,member),/غير مصرح/);
 const empty=structuredClone(s);empty.manual!.strategies=[];assert.throws(()=>authorizeUpdate(s,empty,admin),/غير صالحة/);
 const last=fixture();last.manual!.strategies=[last.manual!.strategies[0]];assert.throws(()=>deleteStrategy(last,'STR-1'),/واحدة على الأقل/);
});
