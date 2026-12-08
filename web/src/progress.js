import {questions,lessons,curriculumVersion} from './data.js';
export const storageKey = 'duelist-academy:v1';
export const emptyProgress = () => ({lessons:[], attempts:[], name:'Alex Morgan'});
const legacyIds=['cost','identity','planning'];
const byId=new Map(questions.map(q=>[q.id,q]));
function normalizeAttempt(attempt) {
 if(!attempt || !Array.isArray(attempt.answers) || !Number.isFinite(Date.parse(attempt.date)))return null;
 const ids=attempt.questionIds ?? (attempt.answers.length===3?legacyIds:null);
 if(!Array.isArray(ids)||ids.length!==attempt.answers.length||!ids.length||ids.length>questions.length||new Set(ids).size!==ids.length)return null;
 if(ids.some((id,i)=>!byId.has(id)||!Number.isInteger(attempt.answers[i])||attempt.answers[i]<0||attempt.answers[i]>=byId.get(id).options.length))return null;
 if(attempt.version && attempt.version!==curriculumVersion && attempt.version!=='legacy-1')return null;
 return {date:attempt.date,answers:attempt.answers,questionIds:ids,version:attempt.version??'legacy-1',score:ids.reduce((sum,id,i)=>sum+Number(byId.get(id).answer===attempt.answers[i]),0)};
}
export function sanitizeProgress(value) {
 const base=emptyProgress();
 if(!value || typeof value!=='object') return base;
 return {name:typeof value.name==='string' && value.name.trim()?value.name.trim().slice(0,50):base.name,lessons:Array.isArray(value.lessons)?[...new Set(value.lessons.filter(id=>lessons.some(l=>l.id===id)))]:[],attempts:Array.isArray(value.attempts)?value.attempts.map(normalizeAttempt).filter(Boolean).slice(-50):[]};
}
export function loadProgress(storage) {try {return sanitizeProgress(JSON.parse(storage.getItem(storageKey)));} catch {return emptyProgress();}}
export function completeLesson(progress,id) {return lessons.some(l=>l.id===id)?{...progress,lessons:[...new Set([...progress.lessons,id])]}:progress;}
export function recordAttempt(progress,answers,items=questions) {
 const attempt=normalizeAttempt({date:new Date().toISOString(),answers,questionIds:items.map(q=>q.id),version:curriculumVersion});
 if(!attempt)throw new Error('Incomplete or invalid assessment answers');
 return {...progress,attempts:[...progress.attempts,attempt].slice(-50)};
}
export function attemptTotal(attempt){return attempt.questionIds?.length??attempt.answers.length;}
export function getSkillSummary(progress){
 if(Array.isArray(progress.skills))return progress.skills;
 const latest=new Map();
 for(const attempt of progress.attempts){
  const ids=attempt.questionIds??legacyIds;
  ids.forEach((id,i)=>{if(byId.has(id))latest.set(id,attempt.answers[i]===byId.get(id).answer)});
 }
 return lessons.map(lesson=>{
  const items=questions.filter(q=>q.lessonId===lesson.id);
  const tested=items.filter(q=>latest.has(q.id));
  const correct=tested.filter(q=>latest.get(q.id)).length;
  return {lessonId:lesson.id,title:lesson.title,skill:lesson.skill,tested:tested.length,correct,total:items.length,status:tested.some(q=>!latest.get(q.id))?'review':tested.length===items.length?'practiced':tested.length?'building':'unassessed'};
 });
}
