// He touches or selects words in any text: the whole expression, its meaning there, and his vocabulary.
import { today } from '../../src/lib/dates.js';
import { connectedTest as test, expect, inbox, look } from '../support/app.mjs';

/** Where some words are on the screen: { x, y } of the first letter and of the last one. */
const placeOf = (page, text) =>
  page.evaluate((wanted) => {
    const walker = document.createTreeWalker(document.querySelector('.touch'), NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const at = node.data.indexOf(wanted);
      if (at < 0) continue;
      node.parentElement.scrollIntoView({ block: 'center' });
      const range = document.createRange();
      const box = (i) => {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        return range.getBoundingClientRect();
      };
      const [first, last] = [box(at), box(at + wanted.length - 1)];
      return { x: first.x + first.width / 2, y: first.y + first.height / 2, right: last.right - 1, bottom: last.y + 5 };
    }
    throw new Error(`"${wanted}" is not on the screen`);
  }, text);

async function touch(page, text) {
  const { x, y } = await placeOf(page, text);
  await page.mouse.click(x, y);
}

const select = async (page, text) => {
  await placeOf(page, text);
  await page.evaluate((wanted) => {
    const walker = document.createTreeWalker(document.querySelector('.touch'), NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const at = walker.currentNode.data.indexOf(wanted);
      if (at < 0) continue;
      getSelection().setBaseAndExtent(walker.currentNode, at, walker.currentNode, at + wanted.length);
      return;
    }
  }, text);
};

const word = (page) => page.locator('#wd .word');
const last = async (request) => (await inbox(request)).at(-1);

async function openChapter(page) {
  await look(page, `((state.workByDay['${today()}']={answers:12,minutes:10,kilos:0}),startActivity('story'),0)`);
  await expect(page.locator('#tale')).toBeVisible();
}

const SENTENCE = 'The team carried the first study out in a small town in 2019.';
/** A reading with a sentence that nobody has explained before. */
const openReading = (page) =>
  look(page, `(state.readings[0].text.splice(0,1,${JSON.stringify(SENTENCE)}),openReading(state.readings[0]),0)`);

test('the story: the whole expression, also when it is separated, and it goes to his vocabulary', async ({
  page,
  request,
}) => {
  await openChapter(page);
  await touch(page, 'switch it on');
  await expect(word(page)).toHaveText('to switch on');
  await expect(page.locator('#where b')).toHaveText(['switch', 'on']);
  await expect(page.locator('#wd')).toContainText('to make a machine or a light start working');
  await page.click('#wsv');
  await expect(page.locator('#ws1')).toContainText('Saved');
  const { learned } = await last(request);
  expect(learned[0]).toMatchObject({ item: 'to switch on', type: 'phrasal' });
  expect(learned[0].example).toContain('switch it on');
  await page.click('#wx');
  await touch(page, 'switch it on');
  await expect(page.locator('#wsv')).toHaveText('Open its card');
  await page.click('#wsv');
  await expect(page.locator('#wd')).toContainText('Practise it');
});

test('what is not explained yet: the AI reads the sentence and takes out what does not belong', async ({
  page,
  request,
}) => {
  await openReading(page);
  await look(page, '((state.activity.answered=true),0)');
  await select(page, 'carried the first');
  await expect(page.locator('.pickbar')).toContainText('carried the first');
  await page.click('.pickbar button');
  await expect(word(page)).toHaveText('to carry out');
  await expect(page.locator('#where b')).toHaveText(['carried', 'out']);
  await page.click('#wsv');
  await expect
    .poll(async () => (await last(request))?.learned?.[0])
    .toMatchObject({
      item: 'to carry out',
      type: 'phrasal',
      example: SENTENCE,
    });
});

test('an answer that is not in the sentence is never shown, and his words go to his list', async ({
  page,
  request,
}) => {
  await openReading(page);
  await look(page, '((state.activity.answered=true),0)');
  await touch(page, 'town');
  await expect(page.locator('#ws1')).toContainText('Gemini did not answer well');
  await expect(word(page)).toHaveText('town');
  await page.locator('#wm summary').click();
  await page.locator('#tk [data-i="8"]').click();
  await page.click('#wf');
  await expect(word(page)).toHaveText('a small town');
  await expect(page.locator('#ws1')).toContainText('did not answer well');
  await page.click('#wsv');
  await expect.poll(async () => (await last(request))?.wanted).toEqual(['a small town']);
});

test('in an exam text he only saves. The meaning comes when he finishes', async ({ page, request }) => {
  await openReading(page);
  await touch(page, 'carried');
  await expect(page.locator('#ws1')).toContainText('no help now');
  await expect(page.locator('#wd .ipa')).toHaveCount(0);
  await page.click('#wsv');
  await expect(page.locator('#ws1')).toContainText('Saved. Go on');
  await expect(page.locator('#wd')).not.toContainText('to carry out');
  await page.click('#wx');
  await touch(page, 'town in');
  await page.click('#wsv');
  await page.click('#wx');
  await page.click('#rq .go');
  await page.click('#rq .go');
  await expect(page.locator('.kept li')).toHaveCount(2);
  await expect(page.locator('.kept li').first()).toContainText('to do a piece of work');
  await expect(page.locator('.kept li').last()).toContainText('is on your list');
  await expect
    .poll(async () => (await inbox(request)).flatMap((round) => round.learned || []).map(({ item }) => item))
    .toEqual(['to carry out']);
  await page.locator('.kept button').click();
  await expect(page.locator('#wd')).toContainText('Practise it');
});

test('his own words open their card, also with the keyboard', async ({ page }) => {
  await look(page, "(state.words.push({...findWord('commuter'),item:'suitcase'}),(state.words.at(-1).history=[]),0)");
  await openChapter(page);
  await page.locator('.his').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#wd')).toContainText('Practise it');
});
