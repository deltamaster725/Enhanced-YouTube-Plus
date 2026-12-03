/** Keep the shared API language-independent; localize messages in the UI. */
export function publicationServiceMessage(status:number,error:unknown):string{
 if(status===401)return 'Сначала получи новый код подтверждения.';
 if(status===403)return 'Добавь точную строку подтверждения в описание этого видео и сохрани его в YouTube Studio.';
 if(status===409)return 'Публикация изменилась. Сначала проверь текущую ревизию.';
 if(status===413)return 'Проект больше 1 МБ. Уменьши встроенные изображения или сохрани проект в JSON.';
 if(status===429)return 'Слишком много запросов. Подожди минуту и попробуй снова.';
 if(status===503){
  if(typeof error==='string'&&error.includes('refresh'))return 'Не удалось обновить авторскую разметку. Локальные данные остаются доступны.';
  if(typeof error==='string'&&error.includes('verification unavailable'))return 'Сейчас не удалось проверить видео через YouTube. Проект не изменён. Попробуй позже.';
  return 'Общий сервис публикаций пока недоступен. Проект можно сохранить и передать через JSON.';
 }
 if(status>=500)return 'Сервис недоступен.';
 return typeof error==='string'?error.slice(0,500):'Сервис недоступен.';
}
