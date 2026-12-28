// The kilos, the levels and what makes a day count.

export const DAILY_ANSWERS = 10;

export const DAILY_MINUTES = 15;

// only once a day
export const kilosFor = (right, rest) => right * 10 + rest * 5;

export const kilosForLevel = (level) => 50 * level * (level - 1);

export const GEAR = [
  [3, 'Headband'],
  [6, 'Lifting belt'],
  [9, 'Sunglasses'],
  [12, 'Medal'],
  [16, 'Crown'],
  [20, 'Cape'],
];

export const formatKilos = (kilos) => `${kilos.toLocaleString('en-US')} kg`;

export const TOPIC_LEVELS = ['Base', 'Builder', 'Strong', 'Champion'];
