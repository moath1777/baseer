import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultKpiCard,validKpiCard,type KpiCustomField} from '../src/lib/kpi-card.ts';
import {isRequired,missingInputs} from '../src/lib/input-rules.ts';

const field=(patch:Partial<KpiCustomField>={}):KpiCustomField=>({id:'F-1',label:'الجهة المستفيدة',type:'text',stage:'definition',required:true,...patch});

test('custom KPI card fields are validated', ()=>{
 const card=defaultKpiCard();
 assert.equal(validKpiCard({...card,custom:[field()]}),null);
 assert.equal(validKpiCard({...card,custom:[field({type:'list',options:['أ','ب']})]}),null);
 assert.match(validKpiCard({...card,custom:[field({label:'اسم المؤشر'})]})!,/يوجد حقل/);
 assert.match(validKpiCard({...card,custom:[field(),field({id:'F-2'})]})!,/يوجد حقل/);
 assert.match(validKpiCard({...card,custom:[field({type:'list',options:[]})]})!,/خيارات/);
 assert.match(validKpiCard({...card,custom:[field({label:' '})]})!,/اسم الحقل/);
 assert.match(validKpiCard({...card,custom:[field({id:'bad id!'})]})!,/معرف/);
});

test('required custom fields block new KPIs only', ()=>{
 const level={id:'k',name:'مؤشر',english:'',type:'kpi' as const,x:0,y:0,kpiCard:{...defaultKpiCard(),custom:[field(),field({id:'F-2',label:'ملاحظة',required:false})]}};
 assert.equal(isRequired(level,'card:F-1'),true);
 assert.equal(isRequired(level,'card:F-2'),false);
 const row={name:'م',values:{}};
 assert.ok(missingInputs(level,'kpi',row).includes('الجهة المستفيدة'));
 assert.ok(!missingInputs(level,'kpi',{...row,values:{'card:F-1':'وزارة'}}).includes('الجهة المستفيدة'));
 assert.ok(!missingInputs(level,'kpi',row).includes('ملاحظة'));
 assert.deepEqual(missingInputs(level,'kpi',{...row,imported:{}}),[]);
});
