const solver = require('./day-08');

// Code for single example
const EXAMPLE = `Seed: abcde
Password start: 60
Password length: 8`;

test('Day 8', () => {
  expect(solver(EXAMPLE)).toEqual([ 'dceacbed', 'edebcaac' ]);
});
