// The rules that decide if an answer is right.
import {test, expect} from '@playwright/test';

const look = (page, code) => page.evaluate(s => window.T(s), code);
test.beforeEach(async ({page}) => { await page.route('**/fonts.googleapis.com/**', r => r.abort()); await page.goto('/app'); });

test('the same number or date, written in different ways', async ({page}) => {
  for (const [a, b] of [['£27.50', '27.50 pounds'], ['9.45', '9:45 am'], ['March 30', 'the 30th of March'], ['M14 5GQ', 'm145gq'], ['1,050', '1050'], ['07700 911463', '07700911463'], ['The library', 'library']])
    expect(await look(page, `heard(${JSON.stringify(a)})===heard(${JSON.stringify(b)})`), `${a} = ${b}`).toBe(true);
  for (const [a, b] of [['13', '30'], ['9:45', '9:54'], ['3 March', '13 March'], ['Brathwaite', 'Brathwait'], ['27.50', '275']])
    expect(await look(page, `heard(${JSON.stringify(a)})===heard(${JSON.stringify(b)})`), `${a} is not ${b}`).toBe(false);
});

test('every question of the drill has an answer that the app accepts, and a natural sentence', async ({page}) => {
  const bad = await look(page, `(()=>{const bad=[];for(let i=0;i<4000;i++){const l=1+i%4,k=pick1(NUMSETS[l-1]),q=NUMQ[k](l);if(!q.a.length||q.a.some(x=>!heard(x))||/undefined|NaN|  | \\./.test(q.say)||!/[.]$/.test(q.say))bad.push([k,q.say,q.a])}return bad.slice(0,5)})()`);
  expect(bad).toEqual([]);
});

test('strict writing: a capital, a comma and a spelling mistake are all found', async ({page}) => {
  const er = await look(page, `best('although it was late we kept walkin.',['Although it was late, we kept walking.'],'x').er.map(e=>e.kind)`);
  expect(er.sort()).toEqual(['capital letter', 'punctuation', 'spelling']);
});

test('the number of an exercise is the same as in Python', async ({page}) => {
  // The same three are in test_memory.py, in the private repository
  expect(await look(page, `[{k:'s',s:'We {ran out of} milk.'},{k:'c',s:'{} it rained, we left.',a:'Although'},{k:'r',from:'He is rich.',s:'{Although he is rich}, he is sad.'}].map(uid)`)).toEqual(EXPECTED);
});
const EXPECTED = ['plofjz', 'es5pu1', 'dwiolq'];

test('bands: 30 of 40 is a 7 in listening and in reading', async ({page}) => {
  expect(await look(page, `[markOf('listening',30,40),markOf('reading',30,40),markOf('listening',15,40),markOf('reading',40,40)]`)).toEqual([7, 7, 4.5, 9]);
});
