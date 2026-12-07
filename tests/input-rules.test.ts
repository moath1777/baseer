import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../src/lib/domain.ts';
import {upgrade} from '../src/lib/manual.ts';
import {saveStrategy} from '../src/lib/strategies.ts';
import {approveStrategyDesign,saveDesignDraft,validateStructureChanges} from '../src/lib/strategy-design.ts';
import {isRequired,inputFields,missingInputs,validInputRules} from '../src/lib/input-rules.ts';
import {defaultKpiCard,fieldRequired} from '../src/lib/kpi-card.ts';
import {validGraph} from '../src/lib/advanced.ts';

function approvedWith(edit:(g:any)=>void){
 let s=saveStrategy(upgrade(seed()),{id:'A',name:'Strategy A',organization:'Org',track:'استراتيجي'});
 const g=structuredClone(s.manual!.strategyDesigns!.A.draft);g.nodes.find((n:any)=>n.id==='strategic')!.allowRoot=true;edit(g);s=saveDesignDraft(s,'A',g);return approveStrategyDesign(s,'A','admin');
}

test('defaults keep each form as it was; name is always mandatory',()=>{
 const objective={type:'objective' as const},element={type:'focus' as const},program={type:'initiative' as const};
 assert.equal(isRequired(objective,'owner'),false);assert.equal(isRequired(element,'owner'),true);assert.equal(isRequired(program,'start'),true);
 assert.equal(isRequired({...objective,inputRules:{owner:true}},'owner'),true);assert.equal(isRequired({...element,inputRules:{owner:false}},'owner'),false);
 assert.equal(isRequired({...objective,inputRules:{name:false} as any},'name'),true);
 assert.equal(isRequired(undefined,'owner',true),true);
 assert.ok(inputFields(objective).find(f=>f.key==='name')!.locked);
 assert.ok(inputFields(objective,[{id:'c1',name:'Extra',required:true,element:'objective'},{id:'c2',name:'Calc',calculation:'1+1'}]).some(f=>f.key==='custom:c1'&&f.required));
 assert.ok(!inputFields(objective,[{id:'c2',name:'Calc',calculation:'1+1'}]).some(f=>f.key==='custom:c2'));
});

test('KPI levels follow the KPI card once configured; every field but name and code can be optional',()=>{
 const card=defaultKpiCard();card.fields['DEF-04']={enabled:true,required:false};card.fields['DEF-01']={enabled:true,required:false};
 assert.equal(fieldRequired(card,'DEF-04'),false);assert.equal(fieldRequired(card,'DEF-01'),true);assert.equal(fieldRequired(card,'DEF-02'),true);
 assert.equal(isRequired({type:'kpi'},'owner',true),true,'no card yet: old form rule');
 assert.equal(isRequired({type:'kpi',kpiCard:card},'owner',true),false);
 assert.deepEqual(missingInputs({id:'k',name:'K',english:'',type:'kpi',x:0,y:0},'kpi',{name:'x'}),[],'unconfigured KPI levels never block');
});

test('rules are validated inside the drawing',()=>{
 assert.ok(validInputRules({owner:true,'custom:x':false}));assert.ok(!validInputRules({name:false}));assert.ok(!validInputRules({owner:'yes'}));
 const s=approvedWith(()=>{});const g=structuredClone(s.manual!.strategyDesigns!.A.draft);g.nodes.find(n=>n.type==='objective')!.inputRules={owner:'x'} as any;assert.match(validGraph(g,false)!,/الإلزامية/);
});

test('explicit mandatory inputs block new records and clearing a value, but not untouched or imported data',()=>{
 const s=approvedWith(g=>{g.nodes.find((n:any)=>n.id==='strategic').inputRules={owner:true,description:true};});
 const add=(o:any)=>{const next=structuredClone(s);next.objectives.push({id:'OBJ-NEW',name:'New',pillar:'',owner:'',strategyId:'A',nodeId:'strategic',type:'هدف استراتيجي',...o});return next;};
 assert.throws(()=>validateStructureChanges(s,add({})),/المالك، الوصف/);
 assert.doesNotThrow(()=>validateStructureChanges(s,add({owner:'Owner',description:'Why'})));
 assert.doesNotThrow(()=>validateStructureChanges(s,add({imported:{}})));
 const withRecord=add({owner:'Owner',description:'Why'}),cleared=structuredClone(withRecord);cleared.objectives.find(o=>o.id==='OBJ-NEW')!.owner='';
 assert.throws(()=>validateStructureChanges(withRecord,cleared),/المالك/);
 const optional=approvedWith(g=>{g.nodes.find((n:any)=>n.id==='strategic').inputRules={owner:false};});const next=structuredClone(optional);next.objectives.push({id:'OBJ-2',name:'Two',pillar:'',owner:'',strategyId:'A',nodeId:'strategic',type:'هدف استراتيجي'});
 assert.doesNotThrow(()=>validateStructureChanges(optional,next));
});
