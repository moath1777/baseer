import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultKpiCard,kpiCardOf,validKpiCard,fieldOn,fieldRequired,evaluateKpiFormula,distributeTargets,achievement,periodColumns} from '../src/lib/kpi-card.ts';
import {validGraph} from '../src/lib/advanced.ts';
import {defaultStrategyGraph} from '../src/lib/strategy-design.ts';

test('default KPI card is valid and locked fields cannot be hidden or made optional',()=>{
 const c=defaultKpiCard();assert.equal(validKpiCard(c),null);
 c.fields['DEF-01']={enabled:false,required:false};assert.ok(fieldOn(c,'DEF-01'));assert.ok(fieldRequired(c,'DEF-01'));
 c.fields['DEF-07']={enabled:false,required:true};assert.ok(!fieldOn(c,'DEF-07'));assert.ok(!fieldRequired(c,'DEF-07'));
 assert.ok(!fieldRequired(defaultKpiCard(),'TGT-03'),'baseline source is optional by default');
 assert.deepEqual(kpiCardOf({version:1,descriptionMax:300} as never).lists.levels,['استراتيجي','تشغيلي','وطني']);
});

test('invalid KPI card settings are rejected, including inside the drawing',()=>{
 const c=defaultKpiCard();
 assert.match(validKpiCard({...c,methods:{direct:false,formula:false,composite:false,integration:false}})!,/آلية/);
 assert.match(validKpiCard({...c,lists:{...c.lists,levels:['استراتيجي','استراتيجي']}})!,/مكرر/);
 assert.match(validKpiCard({...c,fields:{'XXX-1':{enabled:true,required:true}}})!,/حقول/);
 const g=defaultStrategyGraph();g.nodes.find(n=>n.type==='kpi')!.kpiCard=c;assert.equal(validGraph(g,false),null);
 g.nodes.find(n=>n.type==='objective')!.kpiCard=c;assert.match(validGraph(g,false)!,/مؤشر الأداء/);
});

test('formula parser is safe and reports incomplete or unknown input',()=>{
 assert.deepEqual(evaluateKpiFormula('(A / B) × 100',{A:360,B:500},['A','B']),{value:72});
 assert.deepEqual(evaluateKpiFormula('A ÷ B',{A:1,B:4},['A','B']),{value:.25});
 assert.ok('error' in evaluateKpiFormula('(A / B',{A:1,B:2},['A','B']));
 assert.ok('error' in evaluateKpiFormula('A / C',{A:1},['A','B']));
 assert.ok('error' in evaluateKpiFormula('A / B',{A:1,B:0},['A','B']));
 assert.ok('error' in evaluateKpiFormula('alert(1)',{},['A']));
 assert.ok('error' in evaluateKpiFormula('A +',{A:1},['A']));
});

test('interim targets follow the four documented mechanisms',()=>{
 assert.deepEqual(distributeTargets('equal',24,4),[6,6,6,6]);
 assert.deepEqual(distributeTargets('fixed',95,2),[95,95]);
 assert.deepEqual(distributeTargets('workload',20,2,{shares:[30,70]}),[6,20]);
 assert.deepEqual(distributeTargets('historical',80,4,{previous:60}),[65,70,75,80]);
 assert.equal(distributeTargets('historical',80,4),null);
 assert.equal(periodColumns('annual').length,0);assert.equal(periodColumns('monthly').length,12);
});

test('achievement keeps actual value and polarity separate',()=>{
 assert.equal(achievement(72,80,'positive'),90);assert.equal(achievement(87,80,'positive'),108.75);
 assert.equal(achievement(2.5,3,'negative'),120);assert.equal(achievement(4,3,'negative'),75);
});
