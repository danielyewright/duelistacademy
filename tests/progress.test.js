import {describe,it,expect} from 'vitest';
import {loadProgress,emptyProgress,completeLesson,recordAttempt,sanitizeProgress} from '../src/progress.js';
import {questions} from '../src/data.js';
describe('local learning record',()=>{
 it('recovers from corrupt or unavailable storage',()=>{
  expect(loadProgress({getItem:()=>'{broken'})).toEqual(emptyProgress());
  expect(loadProgress({getItem:()=>{throw Error('blocked')}})).toEqual(emptyProgress());
 });
 it('does not duplicate lesson credit',()=>{const p=completeLesson(completeLesson(emptyProgress(),'cost'),'cost');expect(p.lessons).toEqual(['cost']);});
 it('scores submitted answers and preserves prior attempts',()=>{const p=recordAttempt(emptyProgress(),[1,2,0],questions);expect(p.attempts[0].score).toBe(3);const next=recordAttempt(p,[0,2,1],questions);expect(next.attempts.map(a=>a.score)).toEqual([3,1]);expect(p.attempts).toHaveLength(1);});
 it('restores a saved record and filters invalid values',()=>{const p=completeLesson(recordAttempt(emptyProgress(),[1,2,0],questions),'roles');expect(loadProgress({getItem:()=>JSON.stringify(p)})).toEqual(p);expect(sanitizeProgress({lessons:['bad','roles','roles'],attempts:[{score:99}],name:42})).toEqual({...emptyProgress(),lessons:['roles']});});
});
