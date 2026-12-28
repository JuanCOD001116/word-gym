// The missions, the box, the chapters and the lock.
import { addDays, today } from '../../src/lib/dates.js';
import { connectedTest as test, expect, inbox, look, openExercise } from '../support/app.mjs';

const node = (page, text) => page.locator('.missions li', { hasText: text });
const redraw = (page, code) => look(page, `(${code},goHome(null,'','today'))`);
const count = (day) => `state.workByDay['${day}']={answers:12,minutes:10,kilos:0}`;
/** The day counts: one chapter opens. */
const todayCounts = (page) => redraw(page, count(today()));

async function readChapter(page) {
  await page.click('#q0');
  for (let i = 0; i < 3; i++) await page.locator('.sq').nth(i).locator('[data-o]').first().click();
  await expect(page.locator('.teaser')).toBeVisible();
}

test('the chapter opens when the day counts, he reads it, and the next one waits for tomorrow', async ({
  page,
  request,
}) => {
  await expect(node(page, 'Chapter 1')).toContainText('It opens when you finish any activity');
  await todayCounts(page);
  await expect(node(page, 'Chapter 1')).toContainText('It is open');
  await node(page, 'Chapter 1').locator('button').click();
  await expect(page.locator('#tale')).toContainText('The ferry goes there once a week');
  await page.click('#only');
  await expect(page.locator('#only')).toHaveText('Show the text');
  await page.click('#only');
  await readChapter(page);
  await expect(page.locator('.tale-end')).toContainText('Next: Nine minutes past three');
  await expect(page.locator('.tale-end')).toContainText('It opens tomorrow');
  await expect.poll(async () => (await inbox(request)).at(-1)).toMatchObject({ round: 'Story 1', reward: true });
  await page.click('#hm');
  await expect(node(page, 'Chapter 2')).toContainText('It opens tomorrow');
});

test('after a chapter he can write what will happen, and his mistakes go to his list', async ({ page, request }) => {
  await todayCounts(page);
  await look(page, "startActivity('story'),0");
  await readChapter(page);
  await page.fill('#pt', 'Maybe.');
  await page.click('#pf .go');
  await expect(page.locator('#pn')).toContainText('one whole sentence');
  await page.fill('#pt', 'I am agree with Nora, somebody controls it.');
  await page.click('#pf .go');
  await expect(page.locator('.tale-end .fix')).toContainText('I agree');
  await expect
    .poll(async () => (await inbox(request)).at(-1)?.written?.[0])
    .toMatchObject({
      where: 'app writing',
      errors: [{ right: 'I agree', kind: 'verb form' }],
    });
});

test('the next chapter says if he was right about what would happen', async ({ page }) => {
  const yesterday = addDays(today(), -1);
  await redraw(page, `state.story.index.from='${yesterday}',${count(today())},${count(yesterday)}`);
  for (const text of ['You said', 'You said']) {
    await node(page, 'Chapter').locator('button').click();
    await readChapter(page);
    const box = page.locator('.tale-end .fb');
    if ((await page.locator('.tale > h2').textContent()).startsWith('2')) await expect(box).toContainText(text);
    await page.click('#hm');
  }
});

test('any word of the text can be heard and saved, and his own words open their card', async ({ page, request }) => {
  await todayCounts(page);
  await look(
    page,
    "(state.words.push({...findWord('commuter'),item:'suitcase'}),(state.words.at(-1).history=[]),startActivity('story'),0)",
  );
  await page.locator('.his').first().click();
  await expect(page.locator('#wd')).toContainText('Practise it');
  await page.click('#wx');
  const place = await page.evaluate(() => {
    const paragraph = document.querySelector('[data-p="1"]');
    const text = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT).nextNode();
    const range = document.createRange();
    const at = text.data.indexOf('island');
    range.setStart(text, at);
    range.setEnd(text, at + 6);
    range.startContainer.parentElement.scrollIntoView({ block: 'center' });
    const { x, y, width, height } = range.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  });
  await page.mouse.click(place.x, place.y);
  await expect(page.locator('#wd .word')).toHaveText('island');
  await page.click('#wsv');
  await expect.poll(async () => (await inbox(request)).at(-1)?.wanted).toEqual(['island']);
});

test('three missions open one box a day, and the surprise is a secret until he does another one', async ({
  page,
  request,
}) => {
  const missions = () => look(page, 'dayPath().filter((step)=>step.isMission).map(({t,m,done})=>({t,m,done}))');
  const names = (await missions()).map(({ t }) => t);
  expect(names).toHaveLength(3);
  await expect(node(page, 'A surprise')).toBeVisible();
  await expect(node(page, "Today's box")).toContainText('0 of 3');
  await redraw(
    page,
    "applyRound({date:today(),round:'Ten questions',minutes:1,answers:[],exam:{skill:'x',total:1,right:1}})",
  );
  await expect(node(page, 'A surprise')).toHaveCount(0);
  expect((await missions()).map(({ t }) => t)).toEqual(names); // the same three, all day
  await redraw(
    page,
    `['Numbers and names','Listen and write','Repair shop','Grammar lab','New words','Revenge'].forEach((name)=>state.doneByDay[today()].add(name)),
    ['listening','reading','writing','speaking'].forEach((skill)=>state.sessions.push({date:today(),skill,total:5,correct:3,topic:'x'}))`,
  );
  await node(page, 'Open your box').locator('button').click();
  await page.click('#open');
  await expect(page.locator('.find h2')).toBeVisible();
  const inside = await page.locator('.find h2').textContent();
  await expect.poll(async () => (await inbox(request)).at(-1)?.round).toMatch(/^Box f\d+$/);
  await page.click('#hm');
  await expect(node(page, 'Your box of today')).toContainText(inside);
  await look(page, "goHome(null,'','story')");
  await expect(page.locator('.chapters')).toContainText('The only rule');
  await expect(page.locator('.parts')).not.toContainText('The red ferry'); // no title tells what comes
  await expect(page.locator('.finds button')).toHaveText([inside]);
  await page.click('.finds button');
  await expect(page.locator('#wd')).toContainText(inside);
});

const FIVE = "[1,2,3,4,5].forEach((n)=>(state.doneByDay[today()]??=new Set()).add('Story '+n))";

test('a lock has five of his mistakes, and it opens when he gets them right', async ({ page, request }) => {
  await redraw(page, FIVE);
  await node(page, 'The lock of part 1').locator('button').click();
  await expect(page.locator('.bolts li')).toHaveCount(5);
  await expect(page.locator('.bolts')).toContainText('Capital');
  await expect(page.locator('.bolts')).toContainText('beat you');
  await page.click('#lk');
  expect(await look(page, 'state.activity.steps.map((step)=>step.lock)')).toEqual([1, 2, 3, 4, 5]);
  await expect(page.locator('#hint')).toHaveCount(0);
  await look(page, 'finishLock({...state.activity.locks,open:[1,2,3]})');
  await expect(page.locator('.tale')).toContainText('2 bolts are still closed');
  await page.click('#lk');
  await expect(page.locator('.bolts .open')).toHaveCount(3); // what he opened today stays open
  await page.click('#lk');
  expect(await look(page, 'state.activity.steps.map((step)=>step.lock)')).toEqual([4, 5]);
  await look(page, 'finishLock({...state.activity.locks,open:[1,2,3,4,5]})');
  await expect(page.locator('.party')).toContainText('The key of the warm room');
  await expect.poll(async () => (await inbox(request)).at(-1)?.round).toBe('Lock 1');
  await page.click('#lk');
  await page.click('#open');
  await expect(page.locator('.find')).toHaveClass(/r[23]/);
  await page.click('#hm');
  await expect(node(page, 'Chapter 6')).toBeVisible();
});

test('a bolt opens with a right answer, also in the second try', async ({ page }) => {
  await openExercise(page, 'scarce', 'recall');
  await look(page, '((state.activity.locks={part:1,labels:["a"],open:[]}),(state.activity.steps[0].lock=1))');
  await page.fill('#a', 'nothing');
  await page.keyboard.press('Enter');
  await expect(page.locator('#next')).toBeVisible();
  expect(await look(page, 'state.activity.locks.open')).toEqual([]);
  expect(await look(page, 'state.activity.steps[1].lock')).toBe(1);
  await look(page, "recordAnswer(readOutcome(state.activity.steps[1],'right',{given:'scarce'})),0");
  expect(await look(page, 'state.activity.locks.open')).toEqual([1]);
});

test('him against him: what he failed days ago and is right today', async ({ page }) => {
  await look(
    page,
    `(findWord('scarce').history=[['${addDays(today(), -9)}','wrong'],['${addDays(today(), -9)}','wrong'],['${addDays(today(), -4)}','right'],['${today()}','right']],0)`,
  );
  expect(await look(page, "overcomeCard(['scarce'])")).toContain('twice');
  expect(await look(page, "overcomeCard(['commuter'])")).toBe('');
  await look(page, "goHome(null,'','progress')");
  await expect(page.locator('.versus-list')).toContainText('scarce');
});

test('a shield covers a day without study, and he sees it', async ({ page }) => {
  const days = [7, 6, 5, 4, 3, 1].map((ago) => count(addDays(today(), -ago))).join();
  await look(page, `(state.workByDay={},${days},goHome(null,'','progress'))`);
  await expect(page.locator('.streak b')).toHaveText('6 days in a row');
  await expect(page.locator('.week .saved1')).toHaveCount(1);
  await expect(page.locator('.shields')).toContainText('0 of 2 shields. 4 more days of study');
});
