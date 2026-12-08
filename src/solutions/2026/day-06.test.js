const solver = require('./day-06');

// Code for single example
const EXAMPLE = `7-8
6-9,8
1-4,6
5-7,6,2
9-2,4
3-1
8-3`;
const EXAMPLE_COORDS = [ [ 11, 20 ], [ 10, 22 ], [ 12, 20 ] ];

test('Day 6', () => {
  expect(solver(EXAMPLE, EXAMPLE_COORDS, '7')).toEqual([ 6, '12,22' ]);
});
