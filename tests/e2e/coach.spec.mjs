// The coach and the detective of mistakes.
import { connectedTest as test, expect, inbox, look, openExercise } from '../support/app.mjs';

test('the code explains what it knows, and the detective only what it does not', async ({ page, request }) => {
  await openExercise(page, 'scarce', 'recall');
  await page.fill('#a', 'scarse');
  await page.click('#f .go');
  await expect(page.locator('.fb')).toContainText('spelling');
  await request.get('/mode?is=ok');
  await look(page, 'closeActivity()');
  await openExercise(page, 'scarce', 'choose');
  await page.locator('.opts button', { hasNotText: 'scarce' }).first().click();
  await expect(page.locator('.why1')).toContainText('You mixed two words');
  expect(await (await request.get('/calls')).json()).toEqual([]);
  await look(
    page,
    "closeActivity(),beginRound({mode:'x',title:'Two',steps:[{r:findWord('to run out of'),kind:'recall'},{r:findWord('commuter'),kind:'recall'}],plan:[],i:0,answers:[],sent:0,total:2})",
  );
  for (let i = 0; i < 6 && !(await page.locator('#cb').count()); i++) {
    await page.fill('#a', 'squirrel');
    await page.click('#f .go');
    await expect(page.locator('.why1 button').first()).toContainText('Why did I get it wrong?');
    await page.click('#next');
    await page.waitForTimeout(80);
    if (await page.locator('#idk').count()) {
      await page.click('#idk');
      await page.click('#next');
    }
  }
});

test('at the end of a round it looks for the pattern, and the reasons are saved', async ({ page, request }) => {
  await look(
    page,
    `coachBox((()=>{goHome();app.insertAdjacentHTML('beforeend','<div id="cb"></div>');return $('#cb')})(), [{id:'a1',item:'scarce',kind:'gap',ask:'q',given:'rare',want:'scarce',result:'wrong',slips:[]},{id:'a2',item:'commuter',kind:'gap',ask:'q',given:'walker',want:'commuter',result:'wrong',slips:[]},{id:'a3',item:'although',kind:'gap',ask:'q',given:'no idea',want:'although',result:'wrong',slips:[]}])`,
  );
  await expect(page.locator('#cb')).toContainText('You translate.');
  await expect(page.locator('#cb')).toContainText('New to you (1)');
  await page.locator('.opts1 button', { hasText: 'bad' }).first().click();
  await expect(page.locator('#cb')).toContainText('Not yet.');
  await expect
    .poll(async () =>
      (await inbox(request))
        .flatMap((d) => d.diagnoses || [])
        .map((x) => `${x.id} ${x.cause}`)
        .sort(),
    )
    .toEqual(['a1 spanish', 'a2 spanish', 'a3 new']);
});

test('the coach looks at his memory, saves what it has to save, and nothing gets in as code', async ({
  page,
  request,
}) => {
  await page.click('.chip.coach');
  await expect(page.locator('#cl')).toContainText('You failed it twice.');
  await page.fill('#ct', 'I am agree with you');
  await page.click('#cf .go');
  await expect(page.locator('.msg.him').last()).toContainText('You failed scarce <img src=x> once.');
  expect(await page.locator('.msg img').count()).toBe(0);
  await expect(page.locator('.msg.him').last()).toContainText('On your list: to be over the moon');
  await expect(page.locator('.pencil')).toContainText('I agree');
  await page.click('.act');
  await expect
    .poll(async () => (await inbox(request)).find((d) => d.chat))
    .toMatchObject({
      wanted: ['to be over the moon'],
      written: [{ text: 'I am agree with you', errors: [{ right: 'I agree' }] }],
    });
  expect(await look(page, 'state.activity.title')).toBe('Hard ones');
});

test('when the coach cannot answer, the message is not lost', async ({ page, request }) => {
  await request.get('/mode?is=down');
  await page.click('.chip.coach');
  await page.fill('#ct', 'Hello there');
  await page.click('#cf .go');
  await expect(page.locator('.err')).toContainText('It is not your limit');
  await expect(page.locator('#ct')).toHaveValue('Hello there');
  await expect(page.locator('#cnum')).toHaveCount(0);
  await page.fill('#ct', 'How many mistakes did I make now?');
  await page.click('#cf .go');
  await page.click('#cnum');
  await expect(page.locator('.nums')).toContainText('2mistakes'); // the numbers do not need Gemini
});
