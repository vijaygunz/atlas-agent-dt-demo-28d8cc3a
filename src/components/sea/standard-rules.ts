export type UtilisationTone='over'|'good'|'partial'|'low'|'unknown';
export function utilisationTone(percent:number):UtilisationTone {
 if(!Number.isFinite(percent))return 'unknown';
 return percent>100?'over':percent>=80?'good':percent>=50?'partial':'low';
}
export const SAVED_UNDO_MS=24*60*60*1000;
export function canUndoBatch(savedAt:number,now=Date.now()){return now>=savedAt&&now<savedAt+SAVED_UNDO_MS;}
export function safeSpreadsheetCell(value:string|number):string|number{return typeof value==='string'&&/^[\s]*[=+\-@\t\r]/.test(value)?`'${value}`:value;}
export function csvText(columns:string[],rows:(string|number)[][]){const escape=(v:string|number)=>`"${String(safeSpreadsheetCell(v)).replaceAll('"','""')}"`;return [columns,...rows].map(row=>row.map(escape).join(',')).join('\r\n');}