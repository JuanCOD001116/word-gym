// Chance: shuffle a list, or take one of it.

export const shuffle = (list) => {
  list = [...list];
  for (let i = list.length; i-- > 1;) {
    const j = (Math.random() * (i + 1)) | 0;
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};

export const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

export const pickOne = (list) => list[(Math.random() * list.length) | 0];
