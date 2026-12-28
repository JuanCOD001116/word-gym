// How one screen opens another. The features register their screens when the app starts (main.js) and call each other
// through here, so none of them has to import the rest and there are no circular imports.
const screens = {};

export const registerScreens = (all) => Object.assign(screens, all);

export const goHome = (...args) => screens.goHome(...args);
export const startActivity = (...args) => screens.startActivity(...args);
export const showQuestion = (...args) => screens.showQuestion(...args);
export const trainWeakest = (...args) => screens.trainWeakest(...args);
export const openSettings = (...args) => screens.openSettings(...args);
export const openCoach = (...args) => screens.openCoach(...args);
export const openListening = (...args) => screens.openListening(...args);
export const openReading = (...args) => screens.openReading(...args);
export const openDesk = (...args) => screens.openDesk(...args);
export const openSpeaking = (...args) => screens.openSpeaking(...args);
export const openSoundsRound = (...args) => screens.openSoundsRound(...args);
export const openTenQuestions = (...args) => screens.openTenQuestions(...args);
export const beginRound = (...args) => screens.beginRound(...args);
export const openLessons = (...args) => screens.openLessons(...args);
export const openWordCard = (...args) => screens.openWordCard(...args);
export const openSentence = (...args) => screens.openSentence(...args);
export const deepenWord = (...args) => screens.deepenWord(...args);
export const openLink = (...args) => screens.openLink(...args);
export const openNumbers = (...args) => screens.openNumbers(...args);
export const openEssayPlan = (...args) => screens.openEssayPlan(...args);
export const openSessionStep = (...args) => screens.openSessionStep(...args);
export const reconnect = (...args) => screens.reconnect(...args);
export const openChapter = (...args) => screens.openChapter(...args);
export const openBox = (...args) => screens.openBox(...args);
export const openFullPart = (...args) => screens.openFullPart(...args);
