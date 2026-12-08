export const storageKey = 'duelist-academy:v1';
export const emptyProgress = () => ({lessons:[], attempts:[], name:'Alex Morgan'});
export function sanitizeProgress(value) {
  const base=emptyProgress();
  if(!value || typeof value!=='object') return base;
  return {name:typeof value.name==='string' && value.name.trim()?value.name.trim().slice(0,50):base.name, lessons:Array.isArray(value.lessons)?[...new Set(value.lessons.filter(x=>['roles','cost','sequence'].includes(x)))]:[], attempts:Array.isArray(value.attempts)?value.attempts.filter(x=>x && Number.isInteger(x.score) && x.score>=0 && x.score<=3 && Array.isArray(x.answers) && x.answers.length===3 && x.answers.every(a=>Number.isInteger(a)&&a>=0&&a<=2) && typeof x.date==='string').slice(-50):[]};
}
export function loadProgress(storage) {try {return sanitizeProgress(JSON.parse(storage.getItem(storageKey)));} catch {return emptyProgress();}}
export function completeLesson(progress,id) {return {...progress,lessons:[...new Set([...progress.lessons,id])]};}
export function recordAttempt(progress,answers,questions) {return {...progress,attempts:[...progress.attempts,{date:new Date().toISOString(),answers,score:answers.reduce((n,a,i)=>n+Number(a===questions[i].answer),0)}].slice(-50)};}
