// My feedback: nothing that an agent tells him gets lost, he can read it at any moment, and his own sentences come back.
import { connectedTest as test, expect, inbox, listen, look, openExercise, saved } from '../support/app.mjs';

const lastWith = async (request, field) => (await inbox(request)).filter((round) => round[field]).at(-1);

test('the section: what he said, how it sounds better, and what he repeats', async ({ page }) => {
  await look(page, "startActivity('feedback')");
  await expect(page.locator('.portrait1')).toContainText('You are clear <b>always</b>.'); // never as code
  await expect(page.locator('.habits1 [data-habit=preposition]')).toContainText('In 2 of your texts');
  const cards = page.locator('#fc .card1');
  await expect(cards).toHaveCount(2); // the chat is not an exercise
  await cards.first().locator('summary').click();
  await expect(cards.first().locator('.rewritten')).toContainText('depends of depends on');
  await expect(cards.first()).toContainText('Because of depends on.');

  await page.fill('#fs', 'museums');
  await expect(cards).toHaveCount(1);
  await page.fill('#fs', 'squirrel');
  await expect(page.locator('#fc')).toContainText('Nothing with that');
  await page.fill('#fs', '');
  await page.click('[data-place=chat]');
  await expect(cards).toHaveCount(1);
  await page.click('[data-habit=article]');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('Culture');
});

test('a better way of saying it can go to his words', async ({ page, request }) => {
  await look(page, "startActivity('feedback')");
  await page.locator('.card1 summary').first().click();
  await page.locator('[data-learn]').first().click();
  await expect(page.locator('[data-learn]').first()).toHaveText('On your list');
  await expect.poll(async () => (await lastWith(request, 'wanted'))?.wanted).toEqual(['depends on']);
});

test('say it better: his sentence, a new one, and the day counts', async ({ page, request }) => {
  await look(page, "startActivity('better'),0");
  await page.click('#g1');
  // his sentence has been right once, so now he writes it. Only one of them comes back today
  await expect(page.locator('.ask')).toContainText('The culture ________ the people.');
  await page.fill('#a', 'depends on');
  await page.click('#f .go');
  await expect(page.locator('.fb.ok')).toContainText('Because of depends on.');
  await page.click('#next');
  await expect(page.locator('.kind')).toContainText('a new sentence');
  await page.locator('.opts button', { hasText: 'of' }).click();
  await expect(page.locator('.fb.no')).toContainText('It is Spanish');
  await page.click('#next');
  await expect(page.locator('.end h2')).toHaveText('1 of 2');
  await saved(page);
  const round = await lastWith(request, 'trained');
  expect(round).toMatchObject({ round: 'Say it better', finished: true });
  expect(round.trained.map((one) => one.result)).toEqual(['right', 'wrong']);
  expect(round.skills.sentences).toEqual({ preposition: [1, 2] });
  expect(await look(page, "state.feedback.find((card) => card.id === 'c1').review.level")).toBe(2);
  await page.click('#n1');
  await expect(page.locator('.train1')).toContainText('you can warm up');
});

test('after two times he says it alone, and the old mistake is found if it comes back', async ({ page }) => {
  await look(page, "(state.feedback.find((card) => card.id === 'c1').review.level = 2, startActivity('better')),0");
  await page.click('#g1');
  await expect(page.locator('.ask')).toHaveText('Should museums be free?');
  await page.fill('#a', 'I think it depends of each museum.');
  await page.click('#f .go');
  await expect(page.locator('.fb.no')).toContainText('An old mistake is back');
});

test('speaking: the whole correction is kept, and not only the mistakes', async ({ page, request }) => {
  await look(page, "startActivity('talk-p2')");
  await page.click('#g1');
  await page.click('#rd1');
  await page.click('#mic');
  await page.waitForTimeout(1300);
  await page.click('#mic');
  await page.click('#nx');
  await saved(page);
  await expect(page.locator('main')).toContainText('Right, but it can sound better');
  const { feedback } = await lastWith(request, 'feedback');
  expect(feedback).toHaveLength(1);
  expect(feedback[0]).toMatchObject({
    from: 'speaking',
    better: 'Yesterday I went there.',
    next: 'Past simple.',
    band: 6,
  });
  expect(feedback[0].natural.map((one) => one.said)).toEqual(['water was scarce']); // the invented one is not there
  await look(page, "goHome(null,'','feedback')");
  await expect(page.locator('#fc .card1')).toHaveCount(3);
});

test('what he writes to the coach trains it, without being an exercise', async ({ page, request }) => {
  await page.click('.chip.coach');
  await page.fill('#ct', 'I am agree with you');
  await page.click('#cf .go');
  await expect(page.locator('.pencil')).toContainText('I agree');
  await page.click('#quit');
  await expect.poll(async () => (await lastWith(request, 'feedback'))?.feedback[0]).toMatchObject({ from: 'chat' });
  await look(page, "goHome(null,'','feedback')");
  await expect(page.locator('#fc .card1')).toHaveCount(2);
  expect(await look(page, "habits().find((habit) => habit.habit === 'verb form').times")).toBe(1);
});

test('the explanation of a wrong answer of the exam is there too, with its trick', async ({ page }) => {
  await look(page, "goHome(null,'','listening')");
  await page.locator('[data-l=one]').last().click();
  await listen(page);
  for (const i of [0, 1, 2]) await page.fill(`[data-q="${i}"] input`, 'squirrel');
  await page.click('#rq .go');
  await expect(page.locator('#cb')).toContainText('Why it happened');
  await look(page, "goHome(null,'','feedback')");
  await page.click('[data-place=answers]');
  await page.locator('.card1 summary').first().click();
  await expect(page.locator('.card1').first()).toContainText('Next time: Look first.');
});

test('each answer goes to the diary, and the model only chooses when it has earned it', async ({ page, request }) => {
  await openExercise(page, 'scarce', 'recall');
  await page.fill('#a', 'scarce');
  await page.click('#f .go');
  await page.click('#next');
  await saved(page);
  const { answer_diary: diary } = await lastWith(request, 'answer_diary');
  expect(diary).toHaveLength(1);
  expect(diary[0]).toMatchObject({
    item: 'scarce',
    kind: 'recall',
    result: 'right',
    was: { right: 1, wrong: 1, last: 0 },
  });

  const chance = "chanceOfRight(findWord('scarce'), { kind: 'gap', level: 2 })";
  expect(await look(page, chance)).toBe(null);
  await look(page, '(state.learnerModel = { live: false, weights: Array(11).fill(0) }, 0)');
  expect(await look(page, chance)).toBe(null);
  await look(page, '(state.learnerModel.live = true, 0)');
  expect(await look(page, chance)).toBe(0.5);
});
