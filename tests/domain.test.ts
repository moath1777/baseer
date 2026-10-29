import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seed,measure,performance,decide,reading,statusOf} from '../src/lib/domain.ts';
test('measurement rejects zero denominator; direct values retain their units',()=>{assert.equal(measure(180,200,'ratio'),90);assert.equal(measure(5,0,'direct'),5);assert.throws(()=>measure(20,0,'ratio'));});
test('negative polarity and absent periods are handled',()=>{const s=seed();assert.ok(Math.abs(performance(s.kpis[2],'2026-Q3')!-71.42857)<0.001);assert.equal(performance(s.kpis[0],'2026-Q4'),null);assert.equal(statusOf(null,s.settings),'empty');});
test('approval applies reading once; unauthorized approval is rejected',()=>{const s=seed();assert.throws(()=>decide(s,'REQ-1001',true,'valid','officer'));const n=decide(s,'REQ-1001',true,'مطابق','owner');assert.equal(reading(n.kpis[11],'2026-Q3')?.value,91);assert.equal(s.kpis[11].readings.length,2);assert.throws(()=>decide(n,'REQ-1001',true,'مطابق','owner'));});
test('rejection leaves data unchanged and target change preserves historical targets',()=>{const s=seed();const rejected=decide(s,'REQ-1001',false,'يحتاج مراجعة','admin');assert.deepEqual(rejected.kpis,s.kpis);const changed=decide(s,'REQ-1002',true,'موافق','admin');assert.equal(changed.kpis[7].target,95);assert.equal(reading(changed.kpis[7],'2026-Q3')?.target,90);});
