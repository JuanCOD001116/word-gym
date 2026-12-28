// Times, prices, names and phone numbers to train the ear. Each kind makes a new question every time.
import { MONTHS } from './listening-answers.js';
import { pickOne, randomInt } from '../lib/random.js';
import { capitalize } from '../lib/text.js';

const ONES =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(
    ' ',
  );

const TENS = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');

const numberToWords = (number) =>
  number < 20
    ? ONES[number]
    : number < 100
      ? TENS[(number / 10) | 0] + (number % 10 ? `-${ONES[number % 10]}` : '')
      : number < 1000
        ? `${ONES[(number / 100) | 0]} hundred${number % 100 ? ` and ${numberToWords(number % 100)}` : ''}`
        : `${numberToWords((number / 1000) | 0)} thousand${
            number % 1000 ? (number % 1000 < 100 ? ' and ' : ' ') + numberToWords(number % 1000) : ''
          }`;

const ORDINALS = {
  1: 'first',
  2: 'second',
  3: 'third',
  5: 'fifth',
  8: 'eighth',
  9: 'ninth',
  12: 'twelfth',
  20: 'twentieth',
  30: 'thirtieth',
};

const ordinalToWords = (number) =>
  ORDINALS[number] ||
  (number < 20 ? `${numberToWords(number)}th` : `${TENS[(number / 10) | 0]}-${ordinalOfUnit(number % 10)}`);

const ordinalOfUnit = (number) => ORDINALS[number] || `${numberToWords(number)}th`;

const SURNAMES =
  'Hargreave Pemberton Quigley Fairweather Lindqvist Ashworth Beaumont Kowalski Whitlock Cavanagh Thistlewood Yardley Okonkwo Gallacher Winterbourne Delacroix Hennessy Mackenzie Rutherford Silverstone Abernathy Blackwell Crowther Eastwood Jefferson Nottingham Vickers Zimmerman Wheatley Giddings'.split(
    ' ',
  );

const PLACES =
  'Larkspur Bramley Juniper Wexford Kestrel Hawthorne Primrose Gladstone Quayside Yewtree Foxglove Elmhurst'.split(' ');

const spellOut = (word) => {
  const out = [];
  for (let i = 0; i < word.length; i++) {
    const letter = word[i].toUpperCase();
    if (word[i + 1] && word[i + 1].toUpperCase() === letter) {
      out.push(`double ${letter}`);
      i++;
    } else out.push(letter);
  }
  return out.join(', ');
};

const digitsToWords = (digits) => {
  const out = [];
  for (let i = 0; i < digits.length; i++) {
    const digit = digits[i] === '0' ? 'oh' : ONES[+digits[i]];
    if (digits[i] === digits[i + 1] && Math.random() < 0.7) {
      out.push(`double ${digit}`);
      i++;
    } else out.push(digit);
  }
  return out.join(' ');
};

const timeToWords = (hour, minutes) => {
  const thisHour = numberToWords(hour);
  const nextHour = numberToWords((hour % 12) + 1);
  return minutes === 0
    ? `${thisHour} o'clock`
    : minutes === 30
      ? pickOne([`half past ${thisHour}`, `${thisHour} thirty`])
      : minutes === 15
        ? pickOne([`a quarter past ${thisHour}`, `${thisHour} fifteen`])
        : minutes === 45
          ? pickOne([`a quarter to ${nextHour}`, `${thisHour} forty-five`])
          : Math.random() < 0.5
            ? minutes < 30
              ? `${numberToWords(minutes)} past ${thisHour}`
              : `${numberToWords(60 - minutes)} to ${nextHour}`
            : `${thisHour} ${minutes < 10 ? 'oh ' : ''}${numberToWords(minutes)}`;
};

const changeOfMind = (level, first, second) =>
  level >= 3 && Math.random() < 0.55
    ? pickOne([
        `${first}. No, sorry, ${second}`,
        `${first}, I think. Wait, no, ${second}`,
        `${first}. Actually, they have changed it to ${second}`,
      ])
    : second;

export const NUMBER_QUESTIONS = {
  time: (level) => {
    const hour = randomInt(1, 12);
    const minutes = level < 2 ? pickOne([0, 15, 30, 45]) : randomInt(0, 11) * 5;
    const [said, answer] = pickOne([
      ['The train leaves at', 'What time does the train leave?'],
      ['The class starts at', 'What time does the class start?'],
      ['Your appointment is at', 'What time is the appointment?'],
      ['The museum closes at', 'What time does the museum close?'],
    ]);
    return {
      say: `${said} ${changeOfMind(level, timeToWords((hour % 12) + 1, 30), timeToWords(hour, minutes))}.`,
      q: answer,
      a: [`${hour}:${String(minutes).padStart(2, '0')}`, ...(minutes ? [] : [String(hour)])],
    };
  },
  price: (level) => {
    const pounds = randomInt(level < 2 ? 5 : 12, level < 3 ? 60 : 180);
    const pence = level < 2 ? 0 : pickOne([20, 25, 50, 75, 95, 99]);
    const priceInWords = (pounds, pence) => `${numberToWords(pounds)} pounds${pence ? ` ${numberToWords(pence)}` : ''}`;
    const [said, answer] = pickOne([
      ['The ticket is', 'How much is the ticket?'],
      ['For one month, you pay', 'How much is one month?'],
      ['The jacket costs', 'How much is the jacket?'],
      ['The deposit is', 'How much is the deposit?'],
    ]);
    return {
      say: `${said} ${changeOfMind(level, priceInWords(pounds + 10, pence), priceInWords(pounds, pence))}.`,
      q: answer,
      a: [pence ? `${pounds}.${String(pence).padStart(2, '0')}` : String(pounds), ...(pence ? [] : [`${pounds}.00`])],
    };
  },
  phone: (level) => {
    const digits =
      level < 2
        ? Array.from({ length: 6 }, () => randomInt(0, 9)).join('')
        : `07${Array.from({ length: 9 }, () => randomInt(0, 9)).join('')}`;
    const groups =
      level < 2 ? [digits.slice(0, 3), digits.slice(3)] : [digits.slice(0, 5), digits.slice(5, 8), digits.slice(8)];
    return {
      say: `My number is ${groups.map(digitsToWords).join(', ')}.`,
      q: 'What is the phone number?',
      a: [digits],
      show: groups.join(' '),
    };
  },
  date: (level) => {
    const day = randomInt(1, 28);
    const month = randomInt(0, 11);
    const monthName = capitalize(MONTHS[month]);
    const dateInWords = (day) =>
      pickOne([`the ${ordinalToWords(day)} of ${monthName}`, `${monthName} the ${ordinalToWords(day)}`]);
    const [said, answer] = pickOne([
      ['The course begins on', 'When does the course begin?'],
      ['My birthday is on', 'When is the birthday?'],
      ['We can deliver it on', 'When can they deliver it?'],
    ]);
    return {
      say: `${said} ${changeOfMind(level, dateInWords((day % 28) + 1), dateInWords(day))}.`,
      q: answer,
      a: [`${day} ${monthName}`],
    };
  },
  name: () => {
    const surname = pickOne(SURNAMES);
    return {
      say: pickOne([
        `My surname is ${surname}. That's ${spellOut(surname)}.`,
        `It's ${surname}, spelled ${spellOut(surname)}.`,
      ]),
      q: 'What is the surname?',
      a: [surname],
      name: true,
    };
  },
  street: (level) => {
    const place = pickOne(PLACES);
    const house = randomInt(2, level < 2 ? 40 : 190);
    return {
      say: `The address is ${numberToWords(house)} ${place} Road. ${place} is ${spellOut(place)}.`,
      q: 'What is the address? (number and name)',
      a: [`${house} ${place}`, `${house} ${place} Road`],
      name: true,
    };
  },
  post: (level) => {
    const letter = () => pickOne([...'ABDEGHJLNPQRSTUWXY']);
    const area = letter() + letter();
    const district = String(randomInt(1, 9)) + (level > 2 ? randomInt(1, 9) : '');
    const sector = String(randomInt(1, 9));
    const unit = letter() + letter();
    const spelled = (code) => [...code].map((char) => (/\d/.test(char) ? ONES[+char] : char)).join(', ');
    return {
      say: `The postcode is ${spelled(area)}, ${numberToWords(+district)}. ${spelled(sector)}, ${spelled(unit)}.`,
      q: 'What is the postcode?',
      a: [`${area}${district} ${sector}${unit}`],
    };
  },
  teen: () => {
    const teen = pickOne([13, 14, 15, 16, 17, 18, 19]);
    const right = Math.random() < 0.5 ? teen : (teen - 10) * 10;
    const [said, answer] = pickOne([
      ['There are', 'students in the group|How many students are there?'],
      ['It is about', 'minutes from here|How many minutes is it from here?'],
      ['She waited for', 'days|How many days did she wait?'],
    ]);
    const [heard, qq] = answer.split('|');
    return {
      say: `${said} ${numberToWords(right)} ${heard}.`,
      q: qq,
      a: [String(right)],
      note: `${capitalize(numberToWords(teen))} and ${numberToWords((teen - 10) * 10)}: in the first one the end is strong and long, "-TEEN". In the second one the beginning is strong: "${TENS[teen - 10].toUpperCase()}".`,
    };
  },
  year: () => {
    const year = randomInt(1780, 2024);
    const yearInWords =
      year >= 2000 && year < 2010
        ? `two thousand${year % 100 ? ` and ${numberToWords(year % 100)}` : ''}`
        : numberToWords((year / 100) | 0) +
          (year % 100 ? ` ${year % 100 < 10 ? 'oh ' : ''}${numberToWords(year % 100)}` : ' hundred');
    return {
      say: `${pickOne(['The bridge was built in', 'The school opened in', 'He was born in'])} ${yearInWords}.`,
      q: 'Which year?',
      a: [String(year)],
    };
  },
  big: () => {
    const amount = pickOne([
      randomInt(11, 99) * 100 + randomInt(1, 9) * 1000,
      randomInt(101, 990) * 1000,
      randomInt(2, 9) * 1000 + randomInt(11, 99),
    ]);
    return {
      say: pickOne([
        `The town has a population of ${numberToWords(amount)}.`,
        `The project cost ${numberToWords(amount)} pounds.`,
        `More than ${numberToWords(amount)} people came.`,
      ]),
      q: 'Which number?',
      a: [String(amount)],
      show: amount.toLocaleString('en-US'),
    };
  },
  percent: (level) => {
    const whole = randomInt(11, 97);
    const decimal = level > 2 ? randomInt(1, 9) : 0;
    return {
      say:
        `${pickOne(['Unemployment fell to', 'About', 'Sales went up by'])} ${numberToWords(whole)}${decimal ? ` point ${ONES[decimal]}` : ''} per cent` +
        '.',
      q: 'Which percentage?',
      a: [decimal ? `${whole}.${decimal}` : String(whole)],
    };
  },
};

export const NUMBER_SETS = [
  ['time', 'price', 'name', 'phone', 'date', 'teen'],
  ['time', 'price', 'name', 'phone', 'date', 'teen', 'street', 'year'],
  ['time', 'price', 'name', 'phone', 'date', 'street', 'post', 'big', 'percent', 'teen'],
  ['time', 'price', 'name', 'phone', 'date', 'street', 'post', 'big', 'percent', 'year', 'teen'],
];

export const NUMBER_NAMES = {
  time: 'times',
  price: 'prices',
  phone: 'phone numbers',
  date: 'dates',
  name: 'names and spelling',
  street: 'addresses',
  post: 'postcodes',
  teen: 'thirteen or thirty',
  year: 'years',
  big: 'big numbers',
  percent: 'percentages',
};
