const solver = require('./day-02');

const EXAMPLES = [
  { input: 'obbvb',              part: 1, output:  16 },
  { input: 'roygbv',             part: 1, output:  11 },
  { input: 'vbgyor',             part: 1, output:  30 },
  { input: 'vvvvvv',             part: 1, output:  35 },
  { input: 'rybryb',             part: 2, output:  32 },
  { input: 'vrvbvg',             part: 2, output:  33 },
  { input: 'groovyyoyo',         part: 2, output:  55 },
  { input: 'roygbvroygbvroygbv', part: 2, output: 103 },
];

EXAMPLES.forEach(({ input, part, output }, i) => {
  test(`Day 2, example ${i}`, () => {
    expect(solver(input, part)).toEqual(output);
  });
});
