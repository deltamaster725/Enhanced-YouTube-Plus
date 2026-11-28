export async function prepareSiteImage(file:File,character=false):Promise<string>{
  if(!['image/png','image/webp','image/jpeg'].includes(file.type) || file.size>12_000_000)throw new Error('Выбери PNG, WebP или JPG до 12 МБ.');
  const source=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=source;await image.decode();
    if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>32_000_000)throw new Error('Изображение слишком большое: допустимо до 32 мегапикселей.');
    const canvas=document.createElement('canvas');let factor=Math.min(1,(character?1200:1920)/Math.max(image.naturalWidth,image.naturalHeight));
    const limit=character?600_000:900_000;
    for(let size=0;size<4;size++){
      canvas.width=Math.max(1,Math.round(image.naturalWidth*factor));canvas.height=Math.max(1,Math.round(image.naturalHeight*factor));
      const context=canvas.getContext('2d');if(!context)throw new Error('Не удалось подготовить изображение.');context.drawImage(image,0,0,canvas.width,canvas.height);
      for(const quality of [.9,.78,.62,.45]){const result=canvas.toDataURL('image/webp',quality);if(result.length<=limit)return result;}
      factor*=.75;
    }
    throw new Error('Не удалось уменьшить изображение. Попробуй более простой рисунок.');
  }finally{URL.revokeObjectURL(source);}
}
