// @vitest-environment jsdom
import React from 'react';
import {afterEach,beforeEach,expect,it} from 'vitest';
import {render,screen,cleanup,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App.jsx';
import {storageKey} from '../src/progress.js';
beforeEach(()=>{localStorage.clear();window.location.hash='dashboard';window.scrollTo=()=>{};});
afterEach(cleanup);
it('completes an assessment, locks submitted answers, and restores the result',async()=>{
 const user=userEvent.setup();const {unmount}=render(<App/>);
 await user.click(screen.getByRole('button',{name:/Enter Training Lab/}));
 await user.click(screen.getByRole('button',{name:/Start assessment/}));
 expect(screen.getByRole('button',{name:/Check answer/}).disabled).toBe(true);
 for(const answer of [/No, it was sent/,/Treat Chick/,/Check the payoff/,/Yellow Marten remains/,/Polymerization\./,/Use Polymerization/]){
  await user.click(screen.getByRole('radio',{name:answer}));
  await user.click(screen.getByRole('button',{name:/Check answer/}));
  expect(screen.getAllByRole('radio').every(el=>el.disabled)).toBe(true);
  await user.click(screen.getByRole('button',{name:/Next decision|See your results/}));
 }
 expect(screen.getByText('A clearer understanding.')).toBeTruthy();
 expect(JSON.parse(localStorage.getItem(storageKey)).attempts[0].score).toBe(6);
 await user.click(screen.getByRole('link',{name:/Your profile/}));
 expect(screen.getByText('100%')).toBeTruthy();
 unmount();render(<App/>);expect(screen.getByText('100%')).toBeTruthy();
});
it('completes lessons and searches with an empty state and recovery',async()=>{
 const user=userEvent.setup();render(<App/>);
 await user.click(screen.getByRole('link',{name:'Academy'}));
 await user.click(screen.getByRole('button',{name:/Mark complete & continue/}));
 expect(screen.getByRole('heading',{name:'Cost is not effect'})).toBeTruthy();
 expect(JSON.parse(localStorage.getItem(storageKey)).lessons).toEqual(['roles']);
 await user.click(screen.getByRole('link',{name:'Card Library'}));
 const search=screen.getByRole('textbox',{name:'Search cards'});
 await user.type(search,'yellow');expect(screen.getByText('1 card found')).toBeTruthy();
 await user.click(screen.getByRole('button',{name:/Lunalight Yellow Marten/}));
 expect(screen.getByRole('heading',{name:'Lunalight Yellow Marten'})).toBeTruthy();
 await user.clear(search);await user.type(search,'zzzzz');expect(screen.getByText('No matches in the sample library.')).toBeTruthy();
 await user.click(screen.getByRole('button',{name:'Clear filters'}));expect(screen.getByText('5 cards found')).toBeTruthy();
});
it('saves a profile and requires confirmation before deleting local progress',async()=>{
 const user=userEvent.setup();render(<App/>);await user.click(screen.getByRole('link',{name:'Your profile'}));
 const input=screen.getByRole('textbox',{name:'Display name'});await user.clear(input);await user.type(input,'Duelist');
 await user.click(screen.getByRole('button',{name:/Save profile/}));expect(JSON.parse(localStorage.getItem(storageKey)).name).toBe('Duelist');
 await user.click(screen.getByRole('button',{name:'Reset local progress'}));expect(JSON.parse(localStorage.getItem(storageKey)).name).toBe('Duelist');
 await user.click(screen.getByRole('button',{name:'Delete progress'}));expect(JSON.parse(localStorage.getItem(storageKey)).name).toBe('Alex Morgan');
});

it('connects a missed topic to its lesson and a focused retry without losing other evidence',async()=>{
 const user=userEvent.setup();window.location.hash='training/cost';render(<App/>);
 expect(screen.getByRole('heading',{name:/Practice: cost vs effect/})).toBeTruthy();
 await user.click(screen.getByRole('button',{name:'Start assessment'}));
 await user.click(screen.getByRole('radio',{name:/Yes, because it reached/}));
 await user.click(screen.getByRole('button',{name:'Check answer'}));
 expect(screen.getByText('Destination is only half the story. Marten also cares about the cause of the send.')).toBeTruthy();
 await user.click(screen.getByRole('button',{name:'Next decision'}));
 await user.click(screen.getByRole('radio',{name:/Yellow Marten remains/}));
 await user.click(screen.getByRole('button',{name:'Check answer'}));
 await user.click(screen.getByRole('button',{name:'See your results'}));
 const review=screen.getByRole('region',{name:'Recommended lesson review'});
 await user.click(within(review).getByRole('button',{name:/Review cost vs effect/}));
 expect(window.location.hash).toBe('#academy/cost');
 expect(screen.getByRole('heading',{name:'Cost is not effect'})).toBeTruthy();
 expect(screen.getByText('By the end, you can…')).toBeTruthy();
 await user.click(screen.getByRole('radio',{name:/No, the cost has already/}));
 await user.click(screen.getByRole('button',{name:'Check understanding'}));
 expect(screen.getByRole('status').textContent).toContain('Exactly right');
 await user.click(screen.getByRole('button',{name:'Practice cost vs effect'}));
 expect(window.location.hash).toBe('#training/cost');
 expect(screen.getByText('2 questions')).toBeTruthy();
});
