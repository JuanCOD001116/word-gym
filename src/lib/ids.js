// Names for things that are saved: different on every device, and in order of time.

/** "20270101193600123-k3f9" */
export const newId = () => `${new Date().toISOString().replace(/\D/g, '')}-${Math.random().toString(36).slice(2, 6)}`;
