const solver = require('./day-09');

const EXAMPLES = [
  {
    input: `...#..
......
F...F.
L..7..
......
...#..`,
    output: [ 290521, 662985 ],
  },
/*
  {
    input: `F-7
|#|
L-J`,
    output: [ 50104, 50104 ],
  },
  */
  {
    input: `..........
.|.F..|...
..|....-..
...L.F-..J
L...#...-.
.....-...|
..7#L..|..
|.........
..||..-.-.
..........`,
    output: [ 1853455, 2663193 ],
  },
];

EXAMPLES.forEach(({ input, output }, i) => {
  test(`Day 9, example ${i}`, () => {
    expect(solver(input)).toEqual(output);
  });
});
