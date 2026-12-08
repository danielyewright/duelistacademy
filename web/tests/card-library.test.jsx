// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,render,screen,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CardLibrary from '../src/CardLibrary.jsx';
const remoteCard={id:'db-only',name:'Database reference',kind:'Spell',attribute:'SPELL',role:'Reference',description:'Loaded from the API.',tip:'Read its role.',sample:true};
const response=()=>({ok:true,json:async()=>({items:[remoteCard],total:1})});
afterEach(()=>{cleanup();vi.unstubAllGlobals()});
it('uses database results and opens their details',async()=>{
 vi.stubGlobal('fetch',vi.fn(async()=>response()));
 const user=userEvent.setup();render(<CardLibrary/>);
 await screen.findByText(/Database-backed sample library/);
 await user.click(screen.getByRole('button',{name:/Database reference/}));
 expect(screen.getByRole('heading',{name:'Database reference'})).toBeTruthy();
 expect(screen.getByText('Loaded from the API.')).toBeTruthy();
});
it('labels bundled fallback explicitly and recovers on retry',async()=>{
 const request=vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(response());
 vi.stubGlobal('fetch',request);const user=userEvent.setup();render(<CardLibrary/>);
 await screen.findByText(/API unavailable/);
 expect(screen.getByText('5 cards found')).toBeTruthy();
 await user.click(screen.getByRole('button',{name:'Retry API'}));
 await screen.findByText(/Database-backed sample library/);
 expect(screen.getByText('1 card found')).toBeTruthy();
});
it('does not let a stale response replace a newer search',async()=>{
 let finishOld;
 const request=vi.fn().mockImplementationOnce(()=>new Promise(resolve=>{finishOld=resolve})).mockResolvedValue({ok:true,json:async()=>({items:[],total:0})});
 vi.stubGlobal('fetch',request);const user=userEvent.setup();render(<CardLibrary/>);
 await waitFor(()=>expect(request).toHaveBeenCalledTimes(1));
 await user.type(screen.getByRole('textbox',{name:'Search cards'}),'missing');
 await waitFor(()=>expect(screen.getByText('0 cards found')).toBeTruthy());
 await waitFor(()=>expect(request).toHaveBeenCalledTimes(2));
 await act(async()=>{finishOld(response())});
 await waitFor(()=>expect(screen.queryByRole('button',{name:/Database reference/})).toBeNull());
});
