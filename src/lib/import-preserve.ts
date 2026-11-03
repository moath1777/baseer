import type {AppState} from './domain.ts';

/** Keep the existing objective ancestry needed by retained user-created records. */
export function preserveImportReferences(next:AppState,previous:AppState){
 const ids=new Set(next.objectives.map(o=>o.id));
 const pending=[...next.kpis.map(k=>k.objective),...next.objectives.map(o=>o.parentId??'')];
 while(pending.length){
  const id=pending.pop();if(!id||ids.has(id))continue;
  const original=previous.objectives.find(o=>o.id===id);if(!original)continue;
  ids.add(id);next.objectives.push(structuredClone(original));if(original.parentId)pending.push(original.parentId);
 }
 for(const objective of next.objectives)for(const id of objective.programIds??[]){
  if(next.programs.some(p=>p.id===id))continue;
  const original=previous.programs.find(p=>p.id===id);if(original)next.programs.push(structuredClone(original));
 }
 for(const strategy of previous.manual?.strategies??[]){
  const current=next.manual?.strategies.find(s=>s.id===strategy.id);
  if(current){if(strategy.modelId)current.modelId=strategy.modelId;}
  else next.manual?.strategies.push(structuredClone(strategy));
 }
}
