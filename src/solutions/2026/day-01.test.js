const solver = require('./day-01');

// Code for single example
const EXAMPLE = `57
57
55
57
76
78
57
45
43
78
43
76
43
78
57
45
57
76
43
43
76`;

test('Day 1', () => {
  expect(solver(EXAMPLE)).toEqual([ 186276, 193050 ]);
});

// Code for multiple examples
/*
const EXAMPLES = [
  { input: '', output: [ undefined, undefined ] },
];

EXAMPLES.forEach(({ input, output }, i) => {
  test(`Day 1, example ${i}`, () => {
    expect(solver(input)).toEqual(output);
  });
});
*/
