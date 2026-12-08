// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Account from '../src/Account.jsx';
import {AuthProvider} from '../src/auth.jsx';
const response=(status,data)=>({status,ok:status<400,json:async()=>data});
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
it('registers and signs out back to the sign-in form without a reload',async()=>{
 const request=vi.fn().mockResolvedValueOnce(response(401,{detail:'Sign in'})).mockResolvedValueOnce(response(201,{user:{id:'one',email:'a@example.com',display_name:'Duelist'},csrf_token:'csrf-token'})).mockResolvedValueOnce(response(204,null));
 vi.stubGlobal('fetch',request);const user=userEvent.setup();render(<AuthProvider><Account/></AuthProvider>);
 await screen.findByRole('heading',{name:'Welcome back.'});
 await user.click(screen.getByRole('button',{name:'Create account',exact:true}));
 await user.type(screen.getByRole('textbox',{name:'Account display name'}),'Duelist');
 await user.type(screen.getByRole('textbox',{name:'Email address'}),'a@example.com');
 await user.type(screen.getByLabelText('Password',{exact:true}),'A training password 123!');
 await user.click(screen.getByRole('button',{name:'Create your account'}));
 await screen.findByRole('heading',{name:'Your account profile'});
 await user.click(screen.getByRole('button',{name:'Sign out',exact:true}));
 await screen.findByRole('heading',{name:'Welcome back.'});
 expect(request.mock.calls[2][1].headers['X-CSRF-Token']).toBe('csrf-token');
});
it('returns to guest state if a profile write finds an expired session',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(response(200,{user:{id:'one',email:'a@example.com',display_name:'Duelist'},csrf_token:'csrf-token'})).mockResolvedValueOnce(response(401,{detail:'Session expired. Please sign in again.'})));
 const user=userEvent.setup();render(<AuthProvider><Account/></AuthProvider>);
 await screen.findByRole('heading',{name:'Your account profile'});
 await user.click(screen.getByRole('button',{name:'Save account profile'}));
 await screen.findByRole('heading',{name:'Welcome back.'});
 expect(screen.getByRole('alert').textContent).toContain('Session expired');
});
