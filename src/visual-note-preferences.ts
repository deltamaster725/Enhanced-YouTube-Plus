export const visualNoteKey=(id:string)=>`yte:visual-notes:v1:${id}`;
export type VisualNotePreferences={enabled:boolean;dismissed:string[]};
export const defaultVisualNotes:VisualNotePreferences={enabled:true,dismissed:[]};
export function validateVisualNotes(value:unknown):VisualNotePreferences{
 const raw=value as VisualNotePreferences;if(!raw||typeof raw.enabled!=='boolean'||!Array.isArray(raw.dismissed)||raw.dismissed.length>300||raw.dismissed.some(id=>typeof id!=='string'||!id||id.length>80))throw new Error('Некорректные настройки визуальных заметок.');return {enabled:raw.enabled,dismissed:[...new Set(raw.dismissed)]};
}
