/** Preserve authored line breaks without forcing layout or changing the page. */
export function renderedText(root:Node,maxLength=150_000):string{
 const owner=root.nodeType===1?root as Element:root.parentElement;if(owner?.closest('[hidden]'))return '';
 let length=0;const parts:string[]=[];const append=(value:string)=>{const chunk=value.slice(0,maxLength-length);parts.push(chunk);length+=chunk.length;};
 const visit=(node:Node,depth:number)=>{if(length>=maxLength||depth>60)return;if(node.nodeType===3){append(node.textContent??'');return;}if(node.nodeType!==1)return;const element=node as Element;if(element.hasAttribute('hidden')||element.getAttribute('aria-hidden')==='true'||['SCRIPT','STYLE','BUTTON'].includes(element.tagName))return;if(element.tagName==='BR'){append('\n');return;}const block=['DIV','P','LI','SECTION'].includes(element.tagName);if(block&&parts.length)append('\n');for(const child of element.childNodes)visit(child,depth+1);if(block)append('\n');};visit(root,0);return parts.join('').replace(/\u00a0/g,' ');
}
