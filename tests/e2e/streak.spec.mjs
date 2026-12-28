// What makes a day count, the last hours of the day, the shields and the reminders that know when to be quiet.
import { addDays, today } from '../../src/lib/dates.js';
import { connectedTest as test, expect, inbox, isReady, look } from '../support/app.mjs';
import { pushTo } from '../support/push.mjs';

const at = (day, time) => new Date(`${day}T${time}:00-05:00`);
const tomorrow = addDays(today(), 1);
const READING = `{ round: 'Reading one', minutes: 4, answers: [], exam: { skill: 'reading', right: 2, total: 3 } }`;

const daysAgo = (...days) => days.map((ago) => `'${addDays(today(), -ago)}':{answers:12,minutes:9,kilos:90}`).join();

test('one finished activity is enough, and a short look at a word is not', async ({ page, request }) => {
  await look(
    page,
    "recordRound({ date: today(), round: 'scarce', minutes: 1, answers: [{ item: 'scarce', result: 'right' }] })",
  );
  expect(await look(page, 'streak().isDoneToday')).toBe(false);
  await look(page, `recordActivity(${READING})`);
  expect(await look(page, 'streak().isDoneToday')).toBe(true);
  await look(page, 'sendOutbox()');
  expect((await inbox(request)).at(-1)).toMatchObject({ finished: true, date: today() });
});

test('at night he sees what is left, and it goes away when the day counts', async ({ page }) => {
  await page.clock.setFixedTime(at(today(), '22:46'));
  await look(page, `(state.workByDay={${daysAgo(1, 2, 3)}},goHome(null,'','today'))`);
  await expect(page.locator('.countdown')).toContainText('1 h 14 min to save your streak of 3 days');
  await page.click('.countdown .go');
  await expect(page.locator('main')).toContainText('Ten questions, weakest first');
  await look(page, `(goHome(),recordActivity(${READING}),goHome())`);
  await expect(page.locator('.countdown')).toHaveCount(0);
});

test('what he starts at 11:58 p.m. and finishes at 12:20 counts for the day before, and not for the new one', async ({
  page,
  request,
}) => {
  await page.clock.setFixedTime(at(today(), '23:58'));
  await look(page, `(state.workByDay={${daysAgo(1, 2)}},openReading(state.readings[0]))`);
  await page.clock.setFixedTime(at(tomorrow, '00:20'));
  await look(page, `recordActivity(${READING})`);
  expect(await look(page, 'streakText(newStreakDays())')).toBe(
    'You started before midnight, so yesterday counts. 3 days in a row.',
  );
  expect(await look(page, '[streak().days, streak().isDoneToday]')).toEqual([3, false]);
  await look(page, 'sendOutbox()');
  expect((await inbox(request)).at(-1)).toMatchObject({ finished: true, date: today() });
});

test('after a day without study his streak breaks, and then he sees that a shield saved it. Only once', async ({
  page,
}) => {
  await look(
    page,
    `(state.workByDay={${daysAgo(7, 6, 5, 4, 3, 2)}},localStorage.removeItem('wg.streakTold'),goHome())`,
  );
  const news = page.locator('#wd');
  await expect(news).toContainText('Your streak of 6 days broke');
  await expect(news).toContainText('Nobody trained yesterday');
  await expect(news).toContainText('A shield took the hit');
  await expect(news).toContainText('It was the last one');
  await page.click('#sn');
  await look(page, 'goHome()');
  await expect(news).toBeHidden();
});

test('without a shield it is really gone', async ({ page }) => {
  await look(page, `(state.workByDay={${daysAgo(4, 3, 2)}},localStorage.removeItem('wg.streakTold'),goHome())`);
  await expect(page.locator('#wd')).toContainText('Your streak of 3 days broke');
  await expect(page.locator('#wd')).toContainText('A new one can start today');
});

test('the link of a reminder opens the ten questions', async ({ page }) => {
  await page.goto('/app#ten');
  await page.reload();
  await expect(page.locator('main')).toContainText('Ten questions, weakest first');
  await look(page, 'goHome()');
  await isReady(page);
  // the app is already open: the service worker tells it what to open
  await page.evaluate(() =>
    navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { open: 'ten' } })),
  );
  await expect(page.locator('main')).toContainText('Ten questions, weakest first');
});

test('the reminders stay together, and they go away when the day counts', async ({ page, context }) => {
  const { send: push, sendFirst, titles } = await pushTo(page, context);
  const call = (tag, day) => ({
    title: `Call ${tag}`,
    body: 'x',
    tag,
    day,
    done: { title: 'Today counts', body: 'y' },
  });
  const send = (tag, day) => push(call(tag, day));
  await sendFirst(call('one', today()));
  await send('two', today());
  await expect.poll(titles).toEqual(['Call one', 'Call two']);
  await look(page, `recordActivity(${READING})`);
  await expect.poll(titles).toEqual([]);
  await send('three', today()); // it was already on its way
  await expect.poll(titles).toEqual(['Today counts']);
  await send('four', tomorrow);
  await expect.poll(titles).toEqual(['Call four', 'Today counts']);
});

test('a question inside a message is marked there, and the answer reaches his progress', async ({
  page,
  context,
  request,
}) => {
  const { sendFirst, shown } = await pushTo(page, context);
  const ask = {
    item: 'scarce',
    seen: 'abc:pick',
    options: ['scary', 'scarce'],
    right: 1,
    full: 'Water is scarce.',
    why: '“scary”: it gives you fear',
  };
  await sendFirst({ title: 'Which one fits?', body: 'Water is ____.', tag: 'question', ask });
  expect((await shown())[0].actions).toEqual(['scary', 'scarce']);
  // nobody can press a real notification from here, so the test calls what the press calls
  const [worker] = context.serviceWorkers();
  await worker.evaluate((question) => self.mark(question, 0, 'question'), ask);
  await expect
    .poll(shown)
    .toEqual([
      { title: 'Not this time: it is “scarce”', body: 'Water is scarce.\n“scary”: it gives you fear', actions: [] },
    ]);
  await expect
    .poll(async () => (await inbox(request)).find((round) => round.round === 'A question in a message'))
    .toMatchObject({
      date: today(),
      answers: [{ item: 'scarce', result: 'wrong', mode: 'recognise' }],
      seen: { 'abc:pick': 'wrong' },
    });
  expect(await look(page, 'takeMessageAnswers()')).toBe(0);
});
