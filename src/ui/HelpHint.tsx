import {t} from '../interface-locale';
import {useState} from 'react';
export function HelpHint({text}:{text:string}){const [open,setOpen]=useState(false);return <span className={`help-hint ${open?'is-open':''}`}><button type="button" aria-label={t("Подсказка: {text}",{text:t(text)})} aria-expanded={open} onClick={event=>{event.preventDefault();event.stopPropagation();setOpen(value=>!value);}} onBlur={()=>setOpen(false)}>?</button><span role="tooltip">{t(text)}</span></span>;}
