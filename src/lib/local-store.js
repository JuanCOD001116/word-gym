// What stays on this device. If the browser does not allow it, the app works the same.

export const localStore = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(`wg.${key}`)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(`wg.${key}`, JSON.stringify(value));
    } catch {}
  },
  del(key) {
    try {
      localStorage.removeItem(`wg.${key}`);
    } catch {}
  },
};
