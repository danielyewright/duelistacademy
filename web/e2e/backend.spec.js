import {test,expect} from '@playwright/test';

test('database card library survives an API outage and retries',async({page})=>{
 test.skip(!process.env.DUELIST_LIVE_WEB_URL,'Requires dev.py and its migrated/seeded local PostgreSQL');
 await page.setViewportSize({width:390,height:844});
 await page.goto(`${process.env.DUELIST_LIVE_WEB_URL}/#cards`);
 await expect(page.getByText(/Database-backed sample library/)).toBeVisible();
 await page.getByRole('textbox',{name:'Search cards'}).fill('yellow');
 await expect(page.getByText(/Database-backed sample library/)).toBeVisible();
 await expect(page.getByRole('status')).toHaveText('1 card found');
 await page.getByRole('button',{name:/Lunalight Yellow Marten/}).click();
 await expect(page.getByRole('heading',{name:'Lunalight Yellow Marten'})).toBeVisible();
 await page.evaluate(()=>window.scrollTo(0,0));
 await page.screenshot({path:'screenshots/cards-database-390.png',fullPage:true});
 await page.route('**/api/v1/cards?**',route=>route.fulfill({status:503,contentType:'application/json',body:'{"detail":"unavailable"}'}));
 await page.getByRole('textbox',{name:'Search cards'}).fill('lunalight');
 await expect(page.getByText(/API unavailable/)).toBeVisible();
 await expect(page.getByRole('status')).toHaveText('4 cards found');
 await page.unroute('**/api/v1/cards?**');
 await page.getByRole('button',{name:'Retry API'}).click();
 await expect(page.getByText(/Database-backed sample library/)).toBeVisible();
 await expect(page.getByRole('status')).toHaveText('4 cards found');
});
