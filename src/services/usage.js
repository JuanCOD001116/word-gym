// How much this device has asked Gemini today.
import { localStore } from '../lib/local-store.js';
import { gemini } from './gemini.js';

export const deviceId = () => {
  let device = localStore.get('device', '');
  if (!device) {
    device = Math.random().toString(36).slice(2, 10);
    localStore.set('device', device);
  }
  return device;
};

export function usageOfToday() {
  const usage = gemini.usage();
  const stops = usage.stops.filter((stop) => stop[0] === usage.day);
  return {
    day: usage.day,
    device: deviceId(),
    ok: gemini.asked(),
    minute: stops.filter((stop) => stop[2] === 'minute').length,
    stopped: stops.some((stop) => stop[2] === 'day'),
  };
}
