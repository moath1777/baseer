import {t,currentLanguage} from './locale';
export async function exportWord(header:string[],rows:(string|number)[][],organization:string,period:string){
 const rtl=currentLanguage()==='ar';header=header.map(t);rows=rows.map(r=>r.map(v=>typeof v==='string'?t(v):v));
 const {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,AlignmentType}=await import('docx');
 const cell=(text:string|number,bold=false)=>new TableCell({children:[new Paragraph({bidirectional:rtl,alignment:rtl?AlignmentType.RIGHT:AlignmentType.LEFT,children:[new TextRun({text:String(text),bold,font:'Arial',size:20,rightToLeft:rtl})]})]});
 const doc=new Document({sections:[{properties:{page:{size:{orientation:'landscape'}}},children:[new Paragraph({bidirectional:true,alignment:AlignmentType.RIGHT,children:[new TextRun({text:t('تقرير الأداء المؤسسي'),bold:true,size:36,rightToLeft:true})]}),new Paragraph({bidirectional:true,text:organization+' • '+period}),new Table({visuallyRightToLeft:rtl,width:{size:100,type:WidthType.PERCENTAGE},rows:[new TableRow({tableHeader:true,children:header.map(h=>cell(h,true))}),...rows.map(r=>new TableRow({children:r.map(v=>cell(v))}))]})]}]});
 saveBlob(await Packer.toBlob(doc),'basir-report.docx');
}
export function saveBlob(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
export async function exportPDF(element:HTMLElement){
 const [{default:html2canvas},{jsPDF}]=await Promise.all([import('html2canvas'),import('jspdf')]);await document.fonts.ready;
 const canvas=await html2canvas(element,{scale:2,backgroundColor:'#ffffff',onclone:doc=>{doc.querySelectorAll<HTMLElement>('.report-sheet .table-scroll').forEach(n=>n.style.overflow='visible');}});
 const pdf=new jsPDF({unit:'mm',format:'a4',orientation:'landscape',compress:true});const width=277,pageHeight=185,pxHeight=Math.floor(pageHeight/width*canvas.width);for(let top=0,page=0;top<canvas.height;top+=pxHeight,page++){if(page)pdf.addPage();const slice=document.createElement('canvas');slice.width=canvas.width;slice.height=Math.min(pxHeight,canvas.height-top);slice.getContext('2d')!.drawImage(canvas,0,top,canvas.width,slice.height,0,0,canvas.width,slice.height);pdf.addImage(slice.toDataURL('image/jpeg',0.92),'JPEG',10,10,width,width*slice.height/slice.width);}pdf.save('basir-report.pdf');
}
