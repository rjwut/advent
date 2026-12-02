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
