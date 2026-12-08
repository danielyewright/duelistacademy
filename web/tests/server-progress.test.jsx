// @vitest-environment jsdom
import {act,renderHook,waitFor} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup} from '@testing-library/react';
let auth;
vi.mock('../src/auth.jsx',()=>({useAuth:()=>auth}));
import {useServerProgress} from '../src/server-progress.js';
afterEach(cleanup);
it('ignores a previous account response after switching identities',async()=>{
 let finishFirst;
 auth={user:{id:'a'},apiRequest:vi.fn(()=>new Promise(resolve=>{finishFirst=resolve}))};
 const {result,rerender}=renderHook(()=>useServerProgress());
 expect(result.current.progress).toBeNull();
 auth={user:{id:'b'},apiRequest:vi.fn(async()=>({user_id:'b',name:'Account B'}))};
 rerender();
 expect(result.current.progress).toBeNull();
 await waitFor(()=>expect(result.current.progress?.name).toBe('Account B'));
 await act(async()=>{finishFirst({user_id:'a',name:'Account A'})});
 expect(result.current.progress.name).toBe('Account B');
 auth={user:null,apiRequest:auth.apiRequest};rerender();
 expect(result.current.progress).toBeNull();
});
it('rejects a cookie/account identity mismatch instead of displaying that data',async()=>{
 auth={user:{id:'a'},apiRequest:vi.fn(async()=>({user_id:'b',name:'Different account'}))};
 const {result}=renderHook(()=>useServerProgress());
 await waitFor(()=>expect(result.current.error).toContain('account has changed'));
 expect(result.current.progress).toBeNull();
});
it('retains only the current account cache when refresh fails',async()=>{
 const request=vi.fn().mockResolvedValueOnce({user_id:'a',name:'Account A'}).mockRejectedValueOnce(new Error('offline'));
 auth={user:{id:'a'},apiRequest:request};
 const {result}=renderHook(()=>useServerProgress());
 await waitFor(()=>expect(result.current.progress?.name).toBe('Account A'));
 await act(async()=>{await expect(result.current.refresh()).rejects.toThrow('offline')});
 expect(result.current.progress.name).toBe('Account A');
 expect(result.current.error).toBe('offline');
});
