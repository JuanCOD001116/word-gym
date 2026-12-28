// The words that he saves and the dictionary.
import { connectedTest as test, expect, inbox, look, saved } from '../support/app.mjs';

test('explains the saved words, keeps them and empties the list', async ({ page, request }) => {
  await page.click('[data-m=learn]');
  await expect(page.locator('.word')).toContainText('You gotta face up to it.');
  await expect(page.locator('main')).toContainText('a true mistake');
  await expect(page.locator('main')).not.toContainText('INVENTED'); // the second reading took it away
  await page.click('#t1');
  await expect(page.locator('.word')).toContainText('deed');
  await expect(page.locator('.ipa').first()).toContainText('diːd');
  await page.click('#t2');
  await saved(page);
  expect(await look(page, 'state.savedWords.length')).toBe(0);
  const [a, b] = (await inbox(request)).filter((d) => d.explain);
  expect(a.unwanted).toEqual(['You gotta face up']);
  expect(a.sentences_kept[0].pieces).toEqual(['to face up to something']);
  expect(a.bank).toHaveLength(3);
  expect(a.explain[0].slips).toHaveLength(1);
  expect(b.answers).toEqual([{ item: 'deed', result: 'right', mode: 'recognise' }]);
  await page.click('#e2');
  await page.fill('#ws', 'gotta');
  await page.locator('[data-s]').click();
  await expect(page.locator('#wd')).toContainText('A friend is afraid.');
  await page.click('#wx');
  await page.fill('#ws', 'face up');
  await page.locator('#wl [data-w]').first().click();
  await expect(page.locator('#wd')).toContainText('Typical mistakes');
});

test('the search explains a word that is not there', async ({ page }) => {
  await page.click('[data-tab=words]');
  await page.fill('#ws', 'squirrel');
  await page.click('#x1');
  await expect(page.locator('.word')).toContainText('squirrel');
  await page.click('#t1');
  await saved(page);
  expect(await look(page, "!!findWord('squirrel')")).toBe(true);
});

test('a rare word has its symbols too, and one unknown word does not leave a sentence without them', async ({
  page,
}) => {
  await look(
    page,
    "(app.insertAdjacentHTML('beforeend','<div id=\"zz\">'+inlineSound('desensitized')+sentenceWithIpa('They were insensate and blorfnax today.')+'</div>'),0)",
  );
  await expect(page.locator('#zz .ipa')).toContainText('≈');
  await expect(page.locator('#zz .rw')).toHaveCount(6);
  await expect(page.locator('#zz')).toContainText('ɪnˈsenseɪt');
});
