import test from 'node:test';
import assert from 'node:assert/strict';
import {validateView,filterRecords,type RecordField} from '../src/lib/filters.ts';
const fields:RecordField[]=[{key:'n',label:'Number',type:'number',get:r=>r.n},{key:'d',label:'Date',type:'date',get:r=>r.d}];
const view=(field:string,operator:string,value:string,to?:string)=>({mode:'all' as const,rules:[{id:'1',field,operator,value,to}]});
test('numeric filters reject text operators and whitespace values',()=>{
 assert.throws(()=>validateView(view('n','contains','1'),fields));
 assert.throws(()=>validateView(view('n','eq','   '),fields));
});
test('date filters reject invalid calendar dates and reversed ranges',()=>{
 for(const date of ['not-a-date','2026-02-30','2026-13-01'])assert.throws(()=>validateView(view('d','eq',date),fields));
 assert.doesNotThrow(()=>validateView(view('d','eq','2028-02-29'),fields));
 assert.throws(()=>validateView(view('d','between','2026-03-01','2026-02-01'),fields));
});
test('malformed saved filters fail validation before being rendered',()=>{
 for(const value of [null,{}, {mode:'all',rules:[null]}, {mode:'invalid',rules:[]},view('n','unknown','1')])assert.throws(()=>validateView(value as any,fields));
});
test('zero is distinct from missing numeric data',()=>{
 const rows=[{n:0},{n:10},{n:null}];assert.deepEqual(filterRecords(rows,fields,view('n','eq','0')),[{n:0}]);
 assert.doesNotThrow(()=>validateView(view('n','empty',''),fields));
});

import {readStored,persistBrowserState} from '../src/lib/browser-storage.ts';
import {defaultOperator} from '../src/lib/filters.ts';
test('new filters choose operators appropriate to the field',()=>{assert.equal(defaultOperator('number'),'eq');assert.equal(defaultOperator('date'),'eq');assert.equal(defaultOperator('select'),'eq');assert.equal(defaultOperator('text'),'contains');});
test('blocked browser storage does not crash preference reads',()=>{assert.equal(readStored('language',()=>{throw Error('SecurityError');}),null);});
test('failed browser writes never publish an unsaved state',()=>{
 let published=false;const broken=()=>({getItem:()=>null,setItem:()=>{throw Error('QuotaExceededError');}});
 assert.throws(()=>persistBrowserState('workspace',{value:1},()=>{published=true;},broken),/تعذر الحفظ/);assert.equal(published,false);
});
test('browser state is persisted before success becomes visible',()=>{
 let stored='';persistBrowserState('workspace',{value:1},v=>{assert.deepEqual(JSON.parse(stored),v);},()=>({getItem:()=>stored,setItem:(_k,v)=>{stored=v;}}));
});


import {seed} from '../src/lib/domain.ts';
import {upgrade,snapshotModel} from '../src/lib/manual.ts';
import {deleteGroup,saveGroup} from '../src/lib/groups.ts';
test('group create/edit/delete cleans permission references without converting deny-all to public access',()=>{
 let s=snapshotModel(upgrade(seed()));const group={id:'review-group',name:'Review test',active:true,memberIds:[s.users[0].id]};
 s=saveGroup(s,group);s=saveGroup(s,{...group,name:'Renamed test'});assert.equal(s.groups!.filter(g=>g.id===group.id).length,1);
 s.manual!.elementAccess={[group.id]:[s.kpis[0].id]};s.manual!.advanced!.permissions={default:[group.id]};s.manual!.models![0].advanced!.permissions={default:[group.id]};
 const result=deleteGroup(s,group.id);assert.ok(!result.groups!.some(g=>g.id===group.id));assert.ok(!Object.hasOwn(result.manual!.elementAccess!,group.id));
 assert.deepEqual(result.manual!.advanced!.permissions.default,[]);assert.deepEqual(result.manual!.models![0].advanced!.permissions.default,[]);assert.ok(s.groups!.some(g=>g.id===group.id));
});
test('group deletion checks workflows in other strategy models',()=>{
 let s=snapshotModel(upgrade(seed()));s=saveGroup(s,{id:'saved-model-group',name:'Saved model group',active:true,memberIds:[]});
 const model=structuredClone(s.manual!.models![0]);model.id='other';model.configuration!.workflow={...s.manual!.workflow,tree:undefined,steps:[{...s.manual!.workflow.steps[0],id:'saved',groupId:'saved-model-group'}]};s.manual!.models!.push(model);
 assert.throws(()=>deleteGroup(s,'saved-model-group'),/مسار موافقات/);
});
