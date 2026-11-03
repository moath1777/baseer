import {seed,type AppState} from './domain.ts';
import {upgrade} from './manual.ts';
import {makeAudit} from './audit.ts';
import {preserveImportReferences} from './import-preserve.ts';
/** Preserve user-created records while replacing the known demonstration fixture. */
export function mergeLocalImport(incoming:AppState,previous:AppState):AppState{
 const old=upgrade(previous),next=structuredClone(incoming),demo=seed();
 const keep=<T extends {id:string}>(original:T[],sample:T[],imported:T[])=>original.filter(v=>!sample.some(d=>d.id===v.id)&&!imported.some(d=>d.id===v.id));
 next.kpis.push(...keep(old.kpis,demo.kpis,next.kpis));next.objectives.push(...keep(old.objectives,demo.objectives,next.objectives));next.programs.push(...keep(old.programs,demo.programs,next.programs));next.requests.push(...keep(old.requests,demo.requests,next.requests).filter(r=>next.kpis.some(k=>k.id===r.kpiId)));
 next.settings={...old.settings,vision:old.settings.vision===demo.settings.vision?'':old.settings.vision,mission:old.settings.mission===demo.settings.mission?'':old.settings.mission};
 next.manual={...old.manual!,principles:JSON.stringify(old.manual!.principles)===JSON.stringify(upgrade(seed()).manual!.principles)?[]:old.manual!.principles,strategies:next.manual!.strategies,elements:old.manual!.elements??[],elementAccess:{},lists:[...old.manual!.lists.filter(l=>l.id!=='sectors'),...next.manual!.lists.filter(l=>l.id==='sectors')]};
 next.users.push(...old.users.filter(u=>u.identity||!u.email.endsWith('@example.com')).filter(u=>!next.users.some(n=>n.id===u.id)));
 next.groups=old.groups;const ids=new Set(next.users.map(u=>u.id));next.groups?.forEach(g=>{g.memberIds=g.memberIds.filter(id=>ids.has(id));if(g.name==='Admin')g.memberIds=[...new Set([...g.memberIds,'local-admin'])];});
 const event=makeAudit({actor:'مشرف المساحة المحلي',actorId:'local-admin',actorRole:'admin',requestId:crypto.randomUUID(),route:'local-import',revision:0,source:'local'},'bulk','system','workspace','main','استيراد ملفات الإدارة',[],'success',{importId:next.importManifest?.id,counts:next.importManifest?.counts,backupKey:'basir-backup-before-'+next.importManifest?.id});
 next.audit=[event,...old.audit.filter(a=>a.id!=='LOG-1')];preserveImportReferences(next,old);return next;
}
