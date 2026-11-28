export const normalizedSetting=(value:string)=>value.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const synonyms=[['стекло','стеклян','glass','liquid','размыти','прозрач'],['границ','обвод','рамк','контур'],['глав','таймкод','таймлайн','шкал'],['луп','zoom','зум','масштаб'],['подсвет','ambient'],['замет','пояснен','вставк'],['сброс','восстанов','стандарт'],['горяч','клавиш','комбинац'],['фон','обои','wallpaper'],['персонаж','изображение поверх','добавить поверх']];
export function matchesSetting(query:string,text:string){const normalized=normalizedSetting(text);return normalizedSetting(query).split(' ').filter(Boolean).every(word=>{const group=synonyms.find(group=>group.some(term=>word.includes(term)||term.includes(word)));return [word,...(group??[])].some(term=>normalized.includes(term));});}
export function revealSetting(element:HTMLElement){const details:HTMLDetailsElement[]=[];for(let node:HTMLElement|null=element;node;node=node.parentElement)if(node instanceof HTMLDetailsElement)details.unshift(node);details.forEach(node=>node.open=true);element.scrollIntoView({block:'center',behavior:'auto'});const control=element.matches('input,button,select,textarea,summary')?element:element.querySelector<HTMLElement>('input,button,select,textarea,summary');control?.focus({preventScroll:true});element.classList.add('setting-found');window.setTimeout(()=>element.classList.remove('setting-found'),2000);}
export const themeSettings=[
 {title:'Цвета и интерфейс',description:'цвет фона текста акцент прозрачность стекло размытие Liquid Glass'},
 {title:'Liquid Glass',description:'стекло прозрачность размытие оттенок блики тени анимации области производительность'},
 {title:'Обводки и состояния',description:'границы рамки контур цвет толщина прозрачность скругление свечение активный элемент фокус'},
 {title:'Фоновая подсветка YouTube',description:'ambient подсветка отключение конфликт фон уведомление'},
 {title:'Фон страницы',description:'обои картинка заполнение масштаб положение фон по горизонтали вертикали'},
 {title:'Добавить поверх фона',description:'персонаж изображение поворот размер положение прозрачность'},
 {title:'Полосы вокруг видео',description:'поля рамка цвет рисунок сверху снизу по бокам'},
 {title:'Размеры всей платформы',description:'масштаб интерфейса сайта ширина бокового меню плотность скругление'},
 {title:'Графика интерфейса YouTube',description:'логотип меню иконки кнопки подписки лайк поиск рисунок'},
 {title:'Кнопки и рабочая панель',description:'ширина панели сторона высота строк размер кнопок толщина полосы наведение открыть видимость инструменты упрощенные эффекты'},
 {title:'Перенос темы и свой UI',description:'импорт экспорт JSON пакет художник инструкция'},
 {title:'Восстановление оформления',description:'сброс группы цветов фона стекла обводок размеров CSS вернуть предыдущее применение отмена история копия'},
 {title:'Восстановить стандартный YouTube',description:'сброс вернуть исходный вид восстановление оформления'},
];
