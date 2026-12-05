const solver = require('./day-05');

// Code for single example
const EXAMPLE = '[9] [*9] [/2] [1->9] [oct] [bksp]';

test('Day 5', () => {
  expect(solver(EXAMPLE)).toEqual([ 4268, 35332647 ]);
});
