import {test,expect} from '@playwright/test';
const base=process.env.DUELIST_LIVE_WEB_URL;
const password='A strong training passphrase 123!';
async function register(page,name){
 const email=`duelist-${Date.now()}-${Math.random().toString(16).slice(2)}@example.com`;
 await page.goto(`${base}/#account`);
 await page.getByRole('button',{name:'Create account',exact:true}).click();
 await page.getByRole('textbox',{name:'Account display name'}).fill(name);
 await page.getByRole('textbox',{name:'Email address'}).fill(email);
 await page.getByLabel('Password',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Create your account'}).click();
 await expect(page.getByRole('heading',{name:'Your account profile'})).toBeVisible();
 return email;
}
test('register, persist a profile, sign out and sign in again',async({page,context})=>{
 test.skip(!base,'Requires the isolated live API test harness');
 await page.setViewportSize({width:390,height:844});
 const email=await register(page,'Training duelist');
 const cookie=(await context.cookies()).find(c=>c.name==='duelist_session');
 expect(cookie.httpOnly).toBe(true);
 expect(cookie.path).toBe('/api');
 expect(await page.evaluate(()=>Object.values(localStorage).join(' '))).not.toContain(password);
 expect(await page.evaluate(()=>Object.values(localStorage).join(' '))).not.toContain(cookie.value);
 await page.getByRole('textbox',{name:'Account display name'}).fill('Updated duelist');
 await page.getByRole('button',{name:'Save account profile'}).click();
 await expect(page.getByRole('status')).toHaveText('Account profile saved to the server.');
 await page.reload();
 await expect(page.getByRole('textbox',{name:'Account display name'})).toHaveValue('Updated duelist');
 await page.screenshot({path:'screenshots/account-390.png',fullPage:true});
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Welcome back.'})).toBeVisible();
 await page.getByRole('textbox',{name:'Email address'}).fill(email);
 await page.getByLabel('Password',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Sign in to your account'}).click();
 await expect(page.getByRole('textbox',{name:'Account display name'})).toHaveValue('Updated duelist');
 await expect(page.getByText(/Your lesson progress and training sessions are saved/)).toBeVisible();
});
test('separate browser sessions keep their account profiles isolated',async({browser})=>{
 test.skip(!base,'Requires the isolated live API test harness');
 const first=await browser.newContext();const second=await browser.newContext();
 try{
  const a=await first.newPage();const b=await second.newPage();
  const firstEmail=await register(a,'First account');
  const secondEmail=await register(b,'Second account');
  await a.getByRole('textbox',{name:'Account display name'}).fill('First account updated');
  await a.getByRole('button',{name:'Save account profile'}).click();
  await expect(a.getByRole('status')).toHaveText('Account profile saved to the server.');
  await b.reload();
  await expect(b.getByRole('textbox',{name:'Account display name'})).toHaveValue('Second account');
  await expect(b.getByText(secondEmail,{exact:true})).toBeVisible();
  await expect(b.getByText(firstEmail,{exact:true})).toHaveCount(0);
 }finally{await first.close();await second.close()}
});
