import {test,expect} from '@playwright/test';
for(const viewport of [{width:1440,height:1100},{width:768,height:1024},{width:390,height:844}]){
 test(`learning slice at ${viewport.width}px`,async({page})=>{
  await page.setViewportSize(viewport);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading',{name:/Your next edge/})).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`screenshots/dashboard-${viewport.width}.png`,fullPage:true});
  await page.evaluate(()=>window.scrollTo(0,400));
  await expect(page.locator('.topbar')).toBeVisible();
  const header = await page.locator('.topbar').boundingBox();
  expect(header.y).toBe(0);
  expect(header.x).toBe(viewport.width<=850?0:viewport.width<=1150?210:236);
  expect(Math.round(header.width+header.x)).toBe(viewport.width);
  await page.evaluate(()=>window.scrollTo(0,0));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  // Verify the framework is loaded and its responsive grid drives the layout.
  const grid = await page.locator('.dashboard-grid').evaluate(el=>getComputedStyle(el).display);
  expect(grid).toBe('grid');
  const hero = await page.locator('.hero-panel').boundingBox();
  const lab = await page.locator('.session-panel').boundingBox();
  const container = await page.locator('.dashboard-grid').boundingBox();
  // Bootstrap 6 CSS grid prefixes respond to the grid container's width.
  if(container.width>=768) expect(Math.abs(hero.y-lab.y)).toBeLessThan(2);
  else expect(lab.y).toBeGreaterThan(hero.y+hero.height);
  await page.getByRole('main').getByRole('button',{name:'Continue learning',exact:true}).click();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  for(let i=0;i<2;i++)await page.getByRole('button',{name:'Mark complete & continue'}).click();
  await page.getByRole('button',{name:'Complete & enter the Lab'}).click();
  await page.getByRole('button',{name:'Start assessment'}).click();
  for(const answer of [/No, it was sent/,/Treat Chick/,/Check the payoff/,/Yellow Marten remains/,/Polymerization\./,/Use Polymerization/]){
   await expect(page.getByRole('button',{name:'Check answer'})).toBeDisabled();
   await page.getByRole('radio',{name:answer}).check();
   await page.getByRole('button',{name:'Check answer'}).click();
   await expect(page.getByRole('status')).toContainText('Exactly right.');
   await page.getByRole('button',{name:/Next decision|See your results/}).click();
  }
  await expect(page.getByRole('heading',{name:'A clearer understanding.'})).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`screenshots/results-${viewport.width}.png`,fullPage:true});
  await page.reload();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('duelist-academy:v1')).attempts[0].score)).toBe(6);
  if(viewport.width<850)await page.getByRole('button',{name:'Open navigation'}).click();
  await page.getByRole('link',{name:'Your profile'}).click();
  await expect(page.getByText('3 / 3').first()).toBeVisible();
  if(viewport.width<850)await page.getByRole('button',{name:'Open navigation'}).click();
  await page.getByRole('link',{name:'Card Library'}).click();
  await page.getByRole('textbox',{name:'Search cards'}).fill('yellow');
  await expect(page.getByRole('status')).toHaveText('1 card found');
  await page.getByRole('button',{name:/Lunalight Yellow Marten/}).click();
  await expect(page.getByRole('heading',{name:'Lunalight Yellow Marten'})).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`screenshots/cards-${viewport.width}.png`,fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);
 });
}

for (const width of [390, 1440]) {
 test(`appearance follows OS and saves override at ${width}px`, async ({page}) => {
  await page.setViewportSize({width, height:1000});
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/');
  const root=page.locator('html');
  const selector=page.getByRole('combobox',{name:'Appearance'});
  await expect(selector).toHaveValue('system');
  await expect(root).toHaveAttribute('data-bs-theme','light');
  await expect(page.locator('body')).toHaveCSS('background-color','rgb(245, 247, 251)');
  await expect(page.getByRole('main').getByRole('button',{name:'Continue learning',exact:true})).toHaveCSS('color','rgb(255, 255, 255)');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`screenshots/appearance-light-${width}.png`,fullPage:true});
  await page.emulateMedia({colorScheme:'dark'});
  await expect(root).toHaveAttribute('data-bs-theme','dark');
  await expect(page.locator('body')).toHaveCSS('background-color','rgb(11, 17, 32)');
  await expect(page.locator('.preview-row').first()).toHaveCSS('color','rgb(233, 237, 245)');
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`screenshots/appearance-dark-${width}.png`,fullPage:true});
  await selector.selectOption('light');
  await expect(root).toHaveAttribute('data-bs-theme','light');
  await page.reload();
  await expect(selector).toHaveValue('light');
  await expect(root).toHaveAttribute('data-bs-theme','light');
  await selector.selectOption('dark');
  await page.emulateMedia({colorScheme:'light'});
  await expect(root).toHaveAttribute('data-bs-theme','dark');
  await selector.selectOption('system');
  await expect(root).toHaveAttribute('data-bs-theme','light');
 });
}

test('missed concept leads to its exact lesson, focused retry and updated recommendations',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/#training/cost');
 await page.getByRole('button',{name:'Start assessment'}).click();
 await page.getByRole('radio',{name:/Yes, because it reached/}).check();
 await page.getByRole('button',{name:'Check answer'}).click();
 await expect(page.getByRole('status')).toContainText('Destination is only half the story');
 await page.getByRole('button',{name:'Next decision'}).click();
 await page.getByRole('radio',{name:/Yellow Marten remains/}).check();
 await page.getByRole('button',{name:'Check answer'}).click();
 await page.getByRole('button',{name:'See your results'}).click();
 await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:'screenshots/review-plan-390.png',fullPage:true});
 await page.getByRole('region',{name:'Recommended lesson review'}).getByRole('button',{name:/Review cost vs effect/}).click();
 await expect(page).toHaveURL(/#academy\/cost$/);
 await page.reload();
 await expect(page.getByRole('heading',{name:'Cost is not effect'})).toBeVisible();
 await page.getByRole('radio',{name:/No, the cost has already/}).check();
 await page.getByRole('button',{name:'Check understanding'}).click();
 await expect(page.getByRole('status')).toContainText('Exactly right');
 await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:'screenshots/lesson-cost-390.png',fullPage:true});
 await page.getByRole('button',{name:'Practice cost vs effect'}).click();
 await page.reload();
 await expect(page.getByRole('heading',{name:/Practice: cost vs effect/})).toBeVisible();
 await page.getByRole('button',{name:'Start assessment'}).click();
 for(const answer of [/No, it was sent/,/Yellow Marten remains/]){
  await page.getByRole('radio',{name:answer}).check();
  await page.getByRole('button',{name:'Check answer'}).click();
  await page.getByRole('button',{name:/Next decision|See your results/}).click();
 }
 await page.getByRole('button',{name:'Review lessons',exact:true}).click();
 await page.getByRole('button',{name:'Open navigation'}).click();
 await page.getByRole('link',{name:'Your profile'}).click();
 await expect(page.getByText('Practiced successfully')).toHaveCount(1);
 await expect(page.getByText('Needs review')).toHaveCount(0);
 await expect(page.getByText('Not assessed yet')).toHaveCount(2);
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('duelist-academy:v1')).attempts.length)).toBe(2);
});
