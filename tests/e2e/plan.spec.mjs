// The plan until the exam, and measuring what nobody has measured.
import { addDays, mondayOf, today } from '../../src/lib/dates.js';
import { connectedTest as test, expect, inbox, look } from '../support/app.mjs';

const plan = (page) => page.evaluate(() => window.T('JSON.parse(JSON.stringify(examPlan()))'));
const taskOf = async (page, name) => (await plan(page)).tasks.find((task) => task.name === name);

/** Of every step, also of the surprise that is still hidden. */
const namesOfPath = (page) => look(page, 'dayPath().map((step) => step.t)');

test('the first screen says which week it is, and opens the plan', async ({ page }) => {
  await expect(page.locator('.days')).toContainText('Week 1 of');
  await page.click('.days');
  await expect(page.locator('.coach1')).toContainText('Find your starting point');
  await expect(page.locator('.weeks li')).toHaveCount((await plan(page)).weeks.length);
  await expect(page.locator('.going .not-measured')).toHaveCount(4);
  await page.locator('.path button', { hasText: 'A complete test' }).click();
  await expect(page.locator('main')).toContainText('Listening');
});

test('a practice counts once, and an exam or ten questions do not', async ({ page }) => {
  const add = (topic) =>
    look(
      page,
      `applyRound({date:today(),round:'${topic}',minutes:4,answers:[],exam:{skill:'listening',right:5,total:10}}),0`,
    );
  await add('Ten questions');
  await add('Sunday listening one');
  expect((await taskOf(page, 'listening')).done).toBe(0);
  const { total } = await taskOf(page, 'listening');
  await add('Listening one');
  expect(await taskOf(page, 'listening')).toEqual({ name: 'listening', done: 1, total });
  const { skills } = await plan(page);
  expect(skills.find(({ skill }) => skill === 'listening')).toMatchObject({ status: 'on track' });
});

test('he can be behind, and the plan says it', async ({ page }) => {
  const monday = mondayOf(today());
  await look(
    page,
    `(state.goal={exam:'${addDays(monday, 26)}',from:'${addDays(monday, -28)}',band:7,minutes:60},
      state.sessions.push({date:'${addDays(monday, -27)}',skill:'reading',correct:20,total:40,topic:'x'}),goHome(null,'','plan'))`,
  );
  await expect(page.locator('.coach1')).toContainText('Week 5 of 8');
  await expect(page.locator('.going .behind')).toContainText('Reading');
});

test('without a day there is no plan, and he can write it', async ({ page, request }) => {
  await look(page, "(state.goal={exam:'2020-01-01',band:7},goHome(null,'','plan'))");
  await page.click('main [data-go=progress]');
  await page.locator('summary', { hasText: 'Change it' }).click();
  await page.fill('#gd', addDays(today(), 60));
  await page.selectOption('#gm', '120');
  await page.click('#gf .go');
  await expect(page.locator('.coach1')).toContainText('Week 1 of');
  await expect.poll(async () => (await inbox(request)).at(-1)?.goal).toMatchObject({ minutes: 120, from: today() });
});

test('what nobody has measured goes into the path, a bit each day', async ({ page }) => {
  const measures = () => page.locator('.path b', { hasText: 'Measure your' }).count();
  for (const [minutes, count] of [
    [15, 1],
    [60, 2],
    [120, 3],
  ]) {
    await page.click(`[data-day="${minutes}"]`);
    expect(await measures(), `${minutes} minutes`).toBe(count);
  }
  await page.click('[data-day="60"]');
  const names = await namesOfPath(page);
  await look(
    page,
    "(applyRound({date:today(),round:'IELTS glass',minutes:9,answers:[],exam:{skill:'reading',right:6,total:10}}),goHome(null,'','today'))",
  );
  expect(await namesOfPath(page)).toEqual(names);
});
