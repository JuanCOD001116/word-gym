// Contrast, names for screen readers, sizes... with the rules of axe (WCAG 2.2 AA), on every screen and in both colours.
import AxeBuilder from '@axe-core/playwright';
import { connectedTest as test, expect, look, openExercise } from '../support/app.mjs';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/** What is wrong in the screen that is open: ["rule: element"]. */
async function problems(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addStyleTag({
    content: '*, ::before, ::after { animation: none !important; transition: none !important }',
  });
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  return violations.flatMap(({ id, nodes }) =>
    nodes.map((node) => `${id}: ${node.html.slice(0, 160)} ${node.any[0]?.message || ''}`),
  );
}

const TABS = [
  'today',
  'practise',
  'exam',
  'full',
  'weekly',
  'words',
  'progress',
  'plan',
  'mistakes',
  'feedback',
  'session',
  'story',
];
const SKILLS = ['ielts', 'listening', 'speaking', 'writing', 'sounds'];

for (const tone of ['green', 'blue']) {
  test(`every main screen, in ${tone}`, async ({ page }) => {
    await look(page, `setTone('${tone}')`);
    const found = {};
    for (const tab of [...TABS, ...SKILLS]) {
      await look(page, `goHome(null,'','${tab}')`);
      for (const details of await page.locator('main details').all()) {
        await details.evaluate((one) => (one.open = true));
      }
      found[tab] = await problems(page);
    }
    expect(Object.fromEntries(Object.entries(found).filter(([, list]) => list.length))).toEqual({});
  });
}

const ACTIVITIES = {
  settings: (page) => look(page, 'openSettings()'),
  reading: (page) => look(page, 'openReading(state.readings[0])'),
  'a listening': (page) => look(page, 'openListening(state.listenings[0])'),
  'a map': (page) => look(page, 'openListening(state.listenings.find((one) => one.map))'),
  writing: (page) => look(page, "openDesk('para')"),
  'a chart': (page) => look(page, "openDesk('chart')"),
  speaking: (page) => look(page, "startActivity('talk-p2')"),
  'say it better': async (page) => {
    await look(page, "startActivity('better'),0");
    await page.click('#g1');
    await page.fill('#a', 'x');
    await page.click('#f .go');
  },
  coach: (page) => look(page, 'openCoach()'),
  'an exercise': (page) => openExercise(page, 'scarce', 'recall'),
  'a chapter of the story': (page) =>
    look(page, "((state.workByDay[today()]={answers:12,minutes:20,kilos:0}),startActivity('story'),0)"),
  'a lock': (page) => look(page, '(openLock(partInfo(1)),0)'),
  'a box': (page) => look(page, "(openBox(state.story.finds[0],'Chest'),0)"),
  'the card of a word': (page) => look(page, "(openWordCard(findWord('scarce')),0)"),
};

for (const [name, open] of Object.entries(ACTIVITIES)) {
  test(`inside: ${name}`, async ({ page }) => {
    await open(page);
    await page.waitForTimeout(400);
    expect(await problems(page)).toEqual([]);
  });
}

test('the correction of an answer', async ({ page }) => {
  await openExercise(page, 'scarce', 'recall');
  await page.fill('#a', 'wrong');
  await page.keyboard.press('Enter');
  await expect(page.locator('#next')).toBeVisible();
  expect(await problems(page)).toEqual([]);
});
