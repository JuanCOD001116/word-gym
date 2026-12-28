// From marks to bands of IELTS, with an approximate table.

export const bandFromMarks = (skill, right, total) => {
  const marksOf40 = (right / total) * 40;
  const table =
    skill === 'listening'
      ? [
          [39, 9],
          [37, 8.5],
          [35, 8],
          [32, 7.5],
          [30, 7],
          [26, 6.5],
          [23, 6],
          [18, 5.5],
          [16, 5],
          [13, 4.5],
          [10, 4],
          [6, 3.5],
        ]
      : [
          [39, 9],
          [37, 8.5],
          [35, 8],
          [33, 7.5],
          [30, 7],
          [27, 6.5],
          [23, 6],
          [19, 5.5],
          [15, 5],
          [13, 4.5],
          [10, 4],
          [8, 3.5],
        ];
  return table.find(([limit]) => marksOf40 >= limit)?.[1] ?? 3;
};

export const roundToHalf = (value) => Math.round(value * 2) / 2;

export const toBand = (value) => Math.min(9, Math.max(1, roundToHalf(+value || 0)));

export const bandOfSession = (mark) =>
  mark.band ??
  (mark.total ? bandFromMarks(mark.skill === 'listening' ? 'listening' : 'reading', mark.correct, mark.total) : null);

export function bandsOfFullTest(parts) {
  const sum = (list, key) => list.reduce((total, mark) => total + (mark[key] || 0), 0);
  const of = (skill, ks) => {
    const list = ks.map((key) => parts[key]).filter(Boolean);
    return list.length ? bandFromMarks(skill, sum(list, 'correct'), sum(list, 'total')) : null;
  };
  const writing = [parts.w1?.band, parts.w2?.band, parts.w2?.band].filter(Boolean);
  const bands = {
    listening: of('listening', ['l1', 'l2', 'l3', 'l4']),
    reading: of('reading', ['r1', 'r2', 'r3']),
    writing: writing.length ? roundToHalf(writing.reduce((a, b) => a + b) / writing.length) : null,
    speaking: parts.s1?.band || null,
  };
  const list = Object.values(bands).filter(Boolean);
  return {
    B: Object.fromEntries(Object.entries(bands).filter(([, band]) => band)),
    all: list.length ? roundToHalf(list.reduce((a, b) => a + b) / list.length) : null,
    four: list.length === 4,
  };
}
