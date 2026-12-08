import {describe,it,expect} from 'vitest';
import {loadProgress,emptyProgress,completeLesson,recordAttempt,sanitizeProgress,getSkillSummary,attemptTotal} from '../src/progress.js';
import {questions} from '../src/data.js';
const allCorrect=[1,2,0,1,0,1];
describe('local learning record',()=>{
 it('recovers from corrupt or unavailable storage',()=>{
  expect(loadProgress({getItem:()=>'{broken'})).toEqual(emptyProgress());
  expect(loadProgress({getItem:()=>{throw Error('blocked')}})).toEqual(emptyProgress());
 });
 it('does not duplicate lesson credit or accept unknown lessons',()=>{
  const p=completeLesson(completeLesson(emptyProgress(),'cost'),'cost');expect(p.lessons).toEqual(['cost']);expect(completeLesson(p,'bad')).toBe(p);
 });
 it('scores full and focused sessions and preserves prior attempts',()=>{
  const p=recordAttempt(emptyProgress(),allCorrect);expect(p.attempts[0].score).toBe(6);
  const next=recordAttempt(p,[0,1],questions.filter(q=>q.lessonId==='cost'));expect(next.attempts.map(a=>a.score)).toEqual([6,1]);expect(p.attempts).toHaveLength(1);expect(attemptTotal(next.attempts[1])).toBe(2);
 });
 it('restores saved data, recalculates scores and filters invalid values',()=>{
  const p=completeLesson(recordAttempt(emptyProgress(),allCorrect),'roles');expect(loadProgress({getItem:()=>JSON.stringify(p)})).toEqual(p);
  expect(sanitizeProgress({lessons:['bad','roles','roles'],attempts:[{score:99}],name:42})).toEqual({...emptyProgress(),lessons:['roles']});
  p.attempts[0].score=99;expect(sanitizeProgress(p).attempts[0].score).toBe(6);
 });
 it('migrates the original three-question history without inventing untested competency',()=>{
  const p=sanitizeProgress({lessons:['roles'],name:'Returning duelist',attempts:[{date:'2026-12-08T15:00:00Z',answers:[0,2,0],score:2}]});
  expect(p.attempts[0].questionIds).toEqual(['cost','identity','planning']);expect(p.attempts[0].score).toBe(2);expect(attemptTotal(p.attempts[0])).toBe(3);
  const skills=getSkillSummary(p);expect(skills.find(s=>s.lessonId==='cost').status).toBe('review');expect(skills.find(s=>s.lessonId==='roles').status).toBe('building');expect(p.lessons).toEqual(['roles']);
 });
 it('updates only retried concepts and lets a later wrong answer reopen review',()=>{
  const full=recordAttempt(emptyProgress(),[0,2,0,1,0,1]);const cost=questions.filter(q=>q.lessonId==='cost');
  expect(getSkillSummary(full).find(s=>s.lessonId==='cost').status).toBe('review');
  const retried=recordAttempt(full,[1,1],cost);expect(getSkillSummary(retried).every(s=>s.status==='practiced')).toBe(true);
  const regressed=recordAttempt(retried,[0,1],cost);expect(getSkillSummary(regressed).find(s=>s.lessonId==='cost').status).toBe('review');expect(getSkillSummary(regressed).find(s=>s.lessonId==='roles').status).toBe('practiced');
 });
 it('rejects incomplete, duplicate or out-of-range attempts',()=>{
  expect(()=>recordAttempt(emptyProgress(),[1],questions)).toThrow();expect(()=>recordAttempt(emptyProgress(),[9,1],questions.filter(q=>q.lessonId==='cost'))).toThrow();
  expect(sanitizeProgress({attempts:[{date:'2026-12-08',questionIds:['cost','cost'],answers:[1,1]}]}).attempts).toEqual([]);
 });
});
