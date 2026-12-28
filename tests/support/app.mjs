// What every test of the app needs: a clean vault, no real voices, and no error on the page.
import { expect, test as base } from '@playwright/test';

/** Runs code inside the app. It can read everything that a module exports, by its name. */
export const look = (page, code) => page.evaluate((text) => window.T(text), code);

/** The main screen is there, and so is the material that comes after it. */
export const isReady = (page) =>
  page.waitForFunction(
    () =>
      document.body.classList.contains('home') && window.T('state.listenings.length && Object.keys(state.bank).length'),
  );

export const saved = (page) => expect(page.locator('#sv')).toContainText('Saved');

/** What the app has written in the vault. */
export const inbox = async (request) => (await request.get('/inbox')).json();

export async function listen(page) {
  await page.click('#g1');
  await page.click('#p1');
  await expect(page.locator('#p2')).toContainText('End');
}

/** Opens one exercise. */
export const openExercise = (page, item, kind) =>
  look(
    page,
    `beginRound({mode:'x',title:'One',steps:[{r:findWord(${JSON.stringify(item)}),kind:'${kind}'}],plan:[],i:0,answers:[],sent:0,total:1})`,
  );

/** No voices, and no fonts from the internet: each text "sounds" for a moment. */
async function quietPage(page) {
  await page.route('**/fonts.googleapis.com/**', (route) => route.abort());
  await page.addInitScript(() => {
    window.WG_API = window.WG_AI = location.origin;
    speechSynthesis.speak = (utterance) => {
      window.said = utterance.text;
      setTimeout(() => utterance.onend?.(), 15);
    };
  });
}

/** A page that fails the test if the app has an error. */
export const test = base.extend({
  page: async ({ page, request }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    await request.get('/reset');
    await quietPage(page);
    await use(page);
    expect(errors).toEqual([]);
  },
});

/** The same, with his keys and the app open. */
export const connectedTest = test.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      if (localStorage['wg.cfg']) return;
      localStorage['wg.cfg'] = '{"repo":"me/vault","token":"key"}';
      localStorage['wg.ai'] = '"AI"';
    });
    await page.goto('/app');
    await isReady(page);
    await use(page);
  },
});

export { expect };
