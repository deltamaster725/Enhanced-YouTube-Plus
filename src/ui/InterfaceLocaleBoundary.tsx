import type {ReactNode} from 'react';
import {useInterfaceLocale} from './InterfaceLanguagePicker';
/** Load the saved preference before mounting editors or their draft state. */
export function InterfaceLocaleBoundary({children}:{children?:ReactNode}){
 const locale=useInterfaceLocale();
 return locale.ready?children:<div role="status" aria-busy="true">Enhanced YouTube+…</div>;
}
