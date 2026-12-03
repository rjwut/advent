const solver = require('./day-03');

const EXAMPLES = [
  { part: 1, input: '#...#\n.....\n.....\n.....\n#...#', output: 1 },
  { part: 1, input: '.#..#\n.....\n.....\n.#..#\n.....', output: 1 },
  { part: 1, input: '.....\n.....\n.##..\n.##..\n.....', output: 1 },
  { part: 1, input: '#.###\n.##.#\n##.##\n.#.#.\n.##.#', output: 1 },
  { part: 1, input: '#..#\n.##.\n.##.\n#..#', output: 2 },
  { part: 1, input: '#...#\n.....\n..#.#\n.....\n#.#.#', output: 2 },
  { part: 1, input: '#...#..\n.......\n..#...#\n.......\n#...#..\n.......\n..#...#', output: 2 },
  { part: 1, input: '.##..\n.##.#\n.....\n#.##.\n..##.', output: 2 },
  { part: 1, input: '#.#.#\n.....\n#.#.#\n.....\n#.#.#', output: 5 },
  { part: 1, input: '#####\n#####\n#####\n#####\n#####', output: 30 },
  { part: 2, input: '#...#\n.....\n.....\n.....\n#...#', output: 1 },
  { part: 2, input: '.#...\n....#\n.....\n#....\n...#.', output: 1 },
  { part: 2, input: '..#..\n.....\n#...#\n.....\n..#..', output: 1 },
  { part: 2, input: '....#..\n.......\n#......\n.......\n......#\n.......\n..#....', output: 1 },
  { part: 2, input: '#..#..#\n.......\n.......\n#..#..#\n.......\n.......\n#..#..#', output: 6 },
  { part: 2, input: '..#....\n....#..\n.#....#\n...#...\n#....#.\n..#....\n....#..', output: 6 },
  { part: 2, input: '#.###\n.##.#\n##.##\n.#.#.\n.##.#', output: 5 },
  { part: 2, input: '#######\n#######\n#######\n#######\n#######\n#######\n#######', output: 196 },
];

EXAMPLES.forEach(({ part, input, output }, i) => {
  test(`Day 3, example ${i}`, () => {
    expect(solver(input, part)).toEqual(output);
  });
});

