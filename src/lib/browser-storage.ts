type Store=Pick<Storage,'getItem'|'setItem'>;
export function readStored(key:string,storage:()=>Store=()=>localStorage):string|null{try{return storage().getItem(key);}catch{return null;}}
export function writeStored(key:string,value:string,storage:()=>Store=()=>localStorage){try{storage().setItem(key,value);}catch{throw Error('تعذر الحفظ في المتصفح. تحقق من السماح بتخزين بيانات الموقع وتوفر مساحة كافية، ثم أعد المحاولة.');}}
/** Publish to the interface only after durable browser storage succeeds. */
export function persistBrowserState<T>(key:string,value:T,publish:(value:T)=>void,storage:()=>Store=()=>localStorage){writeStored(key,JSON.stringify(value),storage);publish(value);}
