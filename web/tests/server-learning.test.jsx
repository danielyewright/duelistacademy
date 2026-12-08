// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
let api;
vi.mock('../src/auth.jsx',()=>({useAuth:()=>({apiRequest:api})}));
import {AccountTraining} from '../src/ServerLearning.jsx';
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
it('starts a new attempt after viewing a completed session even if active-session cache is stale',async()=>{
 vi.stubGlobal('crypto',{randomUUID:()=> '00000000-0000-4000-8000-000000000001'});
 const question={id:'cost',question_id:'question',lessonId:'cost',skill:'Cost vs effect',title:'New decision',context:'Context',prompt:'Choose',options:['One','Two']};
 const completed={id:'old',status:'completed',version:'v2',lesson_id:'cost',total:2,score:2,responses:[]};
 api=vi.fn().mockResolvedValueOnce(completed).mockResolvedValueOnce({id:'new',status:'in_progress',version:'v2',total:2,answered:0,next_question:question,responses:[]});
 const progress={attempts:[],skills:[],active_sessions:[{id:'old',lesson_id:'cost',answered:2,total:2}],course:{version:'v2',lessons:[{id:'cost',title:'Cost is not effect',skill:'Cost vs effect'}]}};
 const user=userEvent.setup();render(<AccountTraining progress={progress} refresh={vi.fn(async()=>{})} go={vi.fn()} lessonId="cost"/>);
 await user.click(screen.getByRole('button',{name:'Resume assessment'}));
 await screen.findByText('This session is recorded in your account profile.');
 await user.click(screen.getByRole('button',{name:'Practice again'}));
 await user.click(screen.getByRole('button',{name:'Start assessment'}));
 await screen.findByRole('heading',{name:'New decision'});
 expect(api.mock.calls[1][0]).toBe('/assessment-sessions');
 expect(api.mock.calls[1][1].method).toBe('POST');
});
