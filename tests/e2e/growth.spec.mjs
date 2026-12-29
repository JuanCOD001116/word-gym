// Each section says how much of it he has done, and what came in the last batch.
import { connectedTest as test, expect, inbox, look, openExercise } from '../support/app.mjs';

test('a section of his notes shows its bar, the last batch and the new lessons', async ({ page }) => {
  await look(page, "((state.practiseView='notes'),goHome(null,'','practise'))");
  await page.locator('details summary').last().click();
  await page.click('[data-shelf="green"]');
  const box = page.locator('#wd .growth');
  await expect(box).toContainText('6 of 10 done');
  await expect(box).toContainText('2 more to go');
  await expect(box).toContainText('to dry up, a drought');
  await page.click('#s3');
  await expect(page.locator('#wd')).toContainText('The environment: new lessons');
  await expect(page.locator('#wd')).toContainText('to dry up');
  await page.click('#wx');
});

const lesson = (page, name) => page.locator(`[data-lesson="${name}"]`);

test('each lesson of a skill has its own count, and he can train only that one', async ({ page, request }) => {
  await look(page, "goHome(null,'','listening')");
  await page.locator('.lessons1 summary').click();
  await expect(lesson(page, 'numbers name')).toContainText('4 of 5 done. New ones are being written');
  await expect(lesson(page, 'numbers time')).toContainText('0 of 4 done');
  await expect(lesson(page, 'listening 1')).toContainText('1 of 5 done');
  await lesson(page, 'numbers name').click();
  await expect(page.locator('#title')).toHaveText('Names and spelling');
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('.ask')).toHaveText('What is the surname?');
    await page.fill('#a', 'Smith');
    await page.keyboard.press('Enter');
    await page.click('#next');
  }
  await expect.poll(async () => (await inbox(request)).at(-1)?.round).toBe('Numbers and names');
  const seen = Object.keys((await inbox(request)).at(-1).seen);
  expect(seen).toHaveLength(10); // ten different names
  expect(seen.every((name) => name.endsWith(':name'))).toBe(true);
});

test('only the essays of one type, and only one difference between two sounds', async ({ page }) => {
  await look(page, "goHome(null,'','writing')");
  await page.locator('.lessons1 summary').click();
  await lesson(page, 'essay opinion').click();
  await expect(page.locator('main')).toContainText('Should museums be free?');
  await look(page, "goHome(null,'','sounds')");
  await page.locator('.lessons1 summary').click();
  await lesson(page, 'pairs ship-sheep').click();
  await expect(page.locator('.opts button')).toHaveText(['ship', 'sheep']);
});

test('the sounds that he hears are remembered with their result', async ({ page, request }) => {
  await look(page, "openSoundsRound('endings')");
  for (let i = 0; (await page.locator('.end').count()) === 0; i++) {
    await page.locator('.opts button').first().click();
    await page.click('#next');
    if (i > 12) throw new Error('it does not end');
  }
  await expect.poll(async () => Object.keys((await inbox(request)).at(-1)?.seen || {}).length).toBeGreaterThan(0);
  const { seen } = (await inbox(request)).at(-1);
  for (const [name, result] of Object.entries(seen)) {
    expect(name).toMatch(/^[0-9a-z]{1,8}:endings$/);
    expect(['right', 'wrong']).toContain(result);
  }
});

test('a word that he has is not saved twice, also in another form', async ({ page }) => {
  await openExercise(page, 'scarce', 'recall');
  expect(
    await look(
      page,
      "(state.words.push({...findWord('scarce'),item:'to run in'}),[addToList('ran in'),addToList('to run out'),addToList('ran out')])",
    ),
  ).toEqual([false, true, false]);
});
