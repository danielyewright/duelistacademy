import {test,expect} from '@playwright/test';
for(const viewport of [{width:1440,height:1100},{width:390,height:844}]){
 test(`learning slice at ${viewport.width}px`,async({page})=>{
  await page.setViewportSize(viewport);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:/Your next edge/})).toBeVisible();
  await page.screenshot({path:`screenshots/dashboard-${viewport.width}.png`,fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole('main').getByRole('button',{name:'Continue learning',exact:true}).click();
  for(let i=0;i<2;i++)await page.getByRole('button',{name:'Mark complete & continue'}).click();
  await page.getByRole('button',{name:'Complete & enter the Lab'}).click();
  await page.getByRole('button',{name:'Start assessment'}).click();
  for(const answer of [/No, it was sent/,/Treat Chick/,/Check the payoff/]){
   await expect(page.getByRole('button',{name:'Check answer'})).toBeDisabled();
   await page.getByRole('radio',{name:answer}).check();
   await page.getByRole('button',{name:'Check answer'}).click();
   await expect(page.getByRole('status')).toContainText('Exactly right.');
   await page.getByRole('button',{name:/Next decision|See your results/}).click();
  }
  await expect(page.getByRole('heading',{name:'A clearer understanding.'})).toBeVisible();
  await page.screenshot({path:`screenshots/results-${viewport.width}.png`,fullPage:true});
  await page.reload();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('duelist-academy:v1')).attempts[0].score)).toBe(3);
  if(viewport.width<850)await page.getByRole('button',{name:'Open navigation'}).click();
  await page.getByRole('link',{name:'Your profile'}).click();
  await expect(page.getByText('3 / 3').first()).toBeVisible();
  if(viewport.width<850)await page.getByRole('button',{name:'Open navigation'}).click();
  await page.getByRole('link',{name:'Card Library'}).click();
  await page.getByRole('textbox',{name:'Search cards'}).fill('yellow');
  await expect(page.getByRole('status')).toHaveText('1 card found');
  await page.getByRole('button',{name:/Lunalight Yellow Marten/}).click();
  await expect(page.getByRole('heading',{name:'Lunalight Yellow Marten'})).toBeVisible();
  await page.screenshot({path:`screenshots/cards-${viewport.width}.png`,fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
 });
}
