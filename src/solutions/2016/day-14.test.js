const solver = require('./day-14');

const EXAMPLE = 'abc';

test('Day 14', async () => {
  return expect(solver(EXAMPLE)).resolves.toEqual([ 22728, 22551 ]);
}, 10_000);
