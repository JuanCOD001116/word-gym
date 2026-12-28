// What this device can do now. The services fill it when the app starts (main.js), so the rules that choose an exercise
// do not need to know who speaks or who corrects.

export const abilities = {
  canSpeak: false,
  canAskGemini: () => false,
};
