const solver = require('./day-12');

// Code for single example
const EXAMPLE = `Room "T":

92tt9
2929t
TTt2T
ttt29
99t9t

##.##
##..#
..#..
#...#
##.##


Room "t":

t9tt9
9t2tt
t9t9t
tt22t
9tt29

##.##
##..#
..#..
#..##
##.##


Room "9":

92229
ttt9t
t2ttt
t9t29
9tt9t

##.##
###.#
..#..
#.###
##.##


Room "2":

92299
222t2
222t2
9t222
29229

##.##
#..##
..#..
##..#
##.##`;

test('Day 12, one level of recursion', () => {
  expect(solver(EXAMPLE, 1)).toEqual([ 40, undefined ]);
});

test('Day 12, full recursion', () => {
  expect(solver(EXAMPLE)).toEqual([ 19472200, undefined ]);
});
