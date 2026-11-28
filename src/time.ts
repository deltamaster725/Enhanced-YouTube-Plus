export function formatTime(value: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  const seconds = String(total % 60).padStart(2, '0');
  const minutes = Math.floor(total / 60) % 60;
  const hours = Math.floor(total / 3600);
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

export function parseTime(value: string): number | null {
  const text = value.trim();
  if (!/^\d+(?::[0-5]\d){0,2}$/.test(text)) return null;
  const result = text.split(':').reduce((total, part) => total * 60 + Number(part), 0);
  return Number.isSafeInteger(result) ? result : null;
}

export function parsePreciseTime(value:string):number|null {
  const text=value.trim();
  if(!/^\d+(?::[0-5]\d){0,2}(?:[.,]\d{1,3})?$/.test(text))return null;
  const [whole,fraction]=text.split(/[.,]/);const seconds=parseTime(whole);
  if(seconds===null)return null;
  const result=seconds+(fraction?Number(`0.${fraction}`):0);
  return Number.isFinite(result)&&result<=Number.MAX_SAFE_INTEGER/1000?result:null;
}
