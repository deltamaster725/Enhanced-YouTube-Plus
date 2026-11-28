export function luminance(hex:string):number {
  return [1,3,5].reduce((sum,index,component)=>{
    const value=parseInt(hex.slice(index,index+2),16)/255;
    return sum+[.2126,.7152,.0722][component]*(value<=.04045?value/12.92:((value+.055)/1.055)**2.4);
  },0);
}
export const nativeColorScheme=(background:string)=>luminance(background)>.179?'light':'dark';
export function contrastRatio(a:string,b:string){const left=luminance(a),right=luminance(b);return (Math.max(left,right)+.05)/(Math.min(left,right)+.05);}
export function readableText(background:string){return contrastRatio('#ffffff',background)>=contrastRatio('#10131a',background)?'#ffffff':'#10131a';}
