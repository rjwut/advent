const COLORS = 'roygbv';

/**
 * # [Advent of Code 2026 Day 2](https://adventofcode.com/2026/day/2)
 *
 * I represented each color as an index value: `0` for `r`ed, `1` for `o`range, and so on. I then
 * wrote a function that accepts the current index (`i0`) and the target index (`i1`) and computes
 * the distance that would be traveled: just `i1 - i0`, adding `6` if `i1` is less than `i0` to
 * account for the wraparound on the color wheel. After converting the input to an array of color
 * indexes, the answer for part one can be computed simply by iterating through the array, computing
 * the distances for each, and summing them.
 *
 * Part two is simplified upon recognizing that the optimal solution will always be to exhaust all
 * instances of the current color you're on, then trying the previous color on the color wheel and
 * exhausting of those instances, and so on. Since we start with `r`, the order they should be
 * consumed is: `r`, `v`, `b`, `g`, `y`, `o`.
 *
 * The second thing that can simplify the computation is recognizing that the distance traveled to
 * exhaust all instances of the next color is the distance from the current color to the next, plus
 * `6` times the number of additional instances of that color.
 *
 * The algorithm for part two is:
 *
 * 1. Count how many instances there are of each color.
 * 2. Start with the current color `r` and compute the distance to exhaust all instances of it (`6`
 *    times the number of `r` instances).
 * 3. Check the previous color on the color wheel. If its count is greater than `0`, add to the
 *    total distance:
 *    - the distance between the current color and that color
 *    - `6` times the number of additional instances of that color beyond the first
 * 4. If step 3 added anything to the total distance, set the current color to the one just
 *    processed.
 * 5. Repeat steps 3 and 4 until all colors have been processed.
 *
 * @param {string} input - the puzzle input
 * @returns {any[]} - the puzzle answers
 */
module.exports = (input, part) => {
  input = [ ...input.trim() ];

  if (part) {
    return PARTS[part - 1](input);
  }

  return PARTS.map(fn => fn(input));
};

/**
 * Computes the answer for part 1.
 *
 * @param {number[]} input - the puzzle input, converted to an array of color indices
 * @returns {number} - the total distance traveled for part 1
 */
const part1 = input => {
  const indices = input.map(c => COLORS.indexOf(c));
  let distance = 0;
  let curIndex = 0;
  indices.forEach(nextIndex => {
    distance += computeDistance(curIndex, nextIndex);
    curIndex = nextIndex;
  });
  return distance;
};

/**
 * Computes the answer for part 2.
 *
 * @param {number[]} input - the puzzle input, converted to an array of color indices
 * @returns {number} - the total distance traveled for part 2
 */
const part2 = input => {
  const indexCounts = new Array(COLORS.length).fill(0);
  input.forEach(c => {
    indexCounts[COLORS.indexOf(c)]++;
  });
  let distance = COLORS.length * indexCounts[0];
  let curIndex = 0;

  for (let i = COLORS.length - 1; i > 0; i--) {
    const count = indexCounts[i];

    if (count) {
      distance += computeDistance(curIndex, i) + COLORS.length * (count - 1);
      curIndex = i;
    }
  }

  return distance;
};

const PARTS = [ part1, part2 ];

/**
 * Computes the distance between two indices on the color wheel.
 *
 * @param {number} i0 - the starting color index
 * @param {number} i1 - the ending color index
 * @returns {number} - the distance between the two color indices
 */
const computeDistance = (i0, i1) => i1 + (i1 > i0 ? 0 : COLORS.length) - i0;
