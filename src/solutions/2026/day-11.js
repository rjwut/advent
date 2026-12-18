const { split } = require('../util');

const OPERATIONS_PART_1 = {
  add: (acc, { x }) => acc + x,
  subtract: (acc, { x }) => x - acc,
  addIfLt: (acc, { x, y }) => acc + (acc < y ? x : 0),
  addIfGt: (acc, { x, y }) => acc + (acc > y ? x : 0),
  subtractIfLt: (acc, { x, y }) => (acc < y ? x - acc : acc),
  subtractIfGt: (acc, { x, y }) => (acc > y ? x - acc : acc),
};

const OPERATIONS_PART_2 = {
  add: (range, { x }) => [ [ range[0] - x, range[1] - x ] ],
  subtract: (range, { x }) => [ [ x - range[1], x - range[0] ] ],
  ifLt: (range, prevRange, y) => [
    intersect(prevRange, [ -Infinity, y - 1 ]),
    intersect(range, [ y, Infinity ]),
  ].filter(Boolean),
  ifGt: (range, prevRange, y) => [
    intersect(prevRange, [ y + 1, Infinity ]),
    intersect(range, [ -Infinity, y ])
  ].filter(Boolean),
  addIfLt: (range, args) => {
    const prevRange = OPERATIONS_PART_2.add(range, args)[0];
    return OPERATIONS_PART_2.ifLt(range, prevRange, args.y);
  },
  addIfGt: (range, args) => {
    const prevRange = OPERATIONS_PART_2.add(range, args)[0];
    return OPERATIONS_PART_2.ifGt(range, prevRange, args.y);
  },
  subtractIfLt: (range, args) => {
    const prevRange = OPERATIONS_PART_2.subtract(range, args)[0];
    return OPERATIONS_PART_2.ifLt(range, prevRange, args.y);
  },
  subtractIfGt: (range, args) => {
    const prevRange = OPERATIONS_PART_2.subtract(range, args)[0];
    return OPERATIONS_PART_2.ifGt(range, prevRange, args.y);
  },
};

/**
 * # [Advent of Code 2026 Day 11](https://adventofcode.com/2026/day/11)
 *
 * Part 1 is pretty simple: just start with the value of 2026 and apply each instruction in order.
 * But with part 2, it's revealed that instead of feeding 2026 into the program, we're actually
 * supposed to determine which input values can produce the final result of 2026.
 *
 * Think of each instruction as a black box: it accepts a value, performs some operation, and
 * produces an output. But since it's possible for multiple input values to produce the same output,
 * we need to consider ranges of values as inputs. And since the instructions are chained together
 * in sequence, we have to consider their output as ranges, as well. Thus, for part two, each
 * instruction accepts ranges of input values and produces ranges of output values. Our job is to
 * determine the ranges of input values that can be fed into the first instruction to ultimately
 * produce a single range containing only the value 2026 at the end.
 *
 * We accomplish this by starting with the desired final result ( `[ [2026,2026] ]` ) and working
 * backward through the program, determining what input values could produce the desired output at
 * each step. I will refer to a single input range for an instruction as `[in0,in1]`, and an
 * output range as `[out0,out1]`.
 *
 * For the operations without a condition attached, this is easy:
 *
 * - For the instruction `out = in + x`: [out0,out1] = [in0+x,in1+x]
 * - For the instruction `out = x - in`: [out0,out1] = [x-in1,x-in0]
 *
 * The conditional operations are more complex:
 *
 * - If the entire range satisfies the condition, it's treated the same as if the condition weren't
 *   present.
 * - If none of the range satisfies the condition, the range passes through unchanged.
 * - If only part of the range satisfies the condition, the range gets split into two sub-ranges:
 *   one that satisfies the condition and one that doesn't. Each is then computed separately.
 *
 * It's important to carefully handle these splits: off-by-one errors are easy to commit, and the
 * split needs to consider the range _before_ the operation is applied, not after. The computed
 * input ranges can be computed by first calculating `[ in0, in1 ]` without the conditional,
 * determining the resulting split ranges as follows:
 *
 * For the conditional clause "if acc < y":
 *
 * - Matches: in ∩ (-∞,y-1]
 * - Doesn't match: out ∩ [y,∞)
 *
 * For the conditional clause "if acc > y":
 *
 * - Matches: in ∩ [y+1,∞)
 * - Doesn't match: out ∩ (-∞,y]
 *
 * We repeat this for all input ranges we're tracking, then filter out any empty ranges and merge
 * any contiguous or intersecting ranges. This continues backward through the program until we've
 * processed all instructions. We can then compute the answer to part two by counting how many
 * integers are contained within the resulting ranges.
 *
 * @param {string} input - the puzzle input
 * @returns {any[]} - the puzzle answers
 */
module.exports = input => {
  const program = new Program(input);
  return [ program.runPart1(), program.runPart2() ];
};

/**
 * Parses and executes instructions.
 */
class Program {
  #instructions;

  /**
   * @param {string} input - the puzzle input
   */
  constructor(input) {
    this.#instructions = split(input).map((line => {
      const [ , , x1, operator, x2, , , comparator, y ] = line.split(' ');
      let op = operator === '+' ? 'add' : 'subtract';

      if (comparator) {
        op += comparator === '<' ? 'IfLt' : 'IfGt';
      }

      return {
        x: Number(operator === '+' ? x2 : x1),
        y: y === undefined ? undefined : Number(y),
        fn1: OPERATIONS_PART_1[op],
        fn2: OPERATIONS_PART_2[op],
      };
    }));
  }

  /**
   * @returns {number} - the answer to part 1
   */
  runPart1() {
    let acc = 2026;

    for (const instruction of this.#instructions) {
      acc = instruction.fn1(acc, instruction);
    }

    return acc;
  }

  /**
   * @returns {number} - the answer to part 2
   */
  runPart2() {
    let ranges = [ [ 2026, 2026 ] ];

    for (let i = this.#instructions.length - 1; i >= 0; i--) {
      const instruction = this.#instructions[i];
      ranges = mergeRanges(
        ranges.flatMap(
          range => instruction.fn2(range, instruction)
        ).filter(([ min, max ]) => min <= max)
      );
    }

    return ranges.reduce((count, range) => count + (range[1] - range[0] + 1), 0);
  }
}

/**
 * Computes the intersection between a bounded range and an unbounded range.
 *
 * @param {[ number, number ]} bounded - the bounded range
 * @param {[ number, number ]} unbounded - the unbounded range (either `[ -Infinity, max ]` or
 * `[ min, Infinity ]`)
 * @returns {[ number, number ] | null} - the intersection range, or `null` if no intersection
 * exists
 */
const intersect = (bounded, unbounded) => {
  if (unbounded[0] === -Infinity) {
    if (bounded[0] <= unbounded[1]) {
      return [ bounded[0], Math.min(bounded[1], unbounded[1]) ];
    }
  } else {
    if (bounded[1] >= unbounded[0]) {
      return [ Math.max(bounded[0], unbounded[0]), bounded[1] ];
    }
  }

  return null;
};

/**
 * Consolidates the given ranges into the minimum number of equivalent ranges, merging any ranges
 * which are contiguous or overlapping.
 *
 * @param {[ number, number ][]} ranges - the ranges to merge
 * @returns {[ number, number ][]} - the merged ranges
 */
const mergeRanges = ranges => {
  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [ ranges[0] ];

  for (const range of ranges.slice(1)) {
    const last = merged.at(-1);

    if (last[1] < range[0] - 1) {
      merged.push(range);
    } else {
      last[1] = Math.max(last[1], range[1]);
    }
  }

  return merged;
};
