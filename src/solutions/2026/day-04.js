const { split } = require('../util');

/**
 * # [Advent of Code 2026 Day 4](https://adventofcode.com/2026/day/4)
 *
 * The brute force approach would involve generating instruction sequences to try and test them
 * against the barcode. However, each additional instruction multiplies the number of combinations
 * by six, resulting in exponential growth that quickly becomes infeasible. Instead, we can do the
 * opposite: starting with a length of `1`, generate an empty array of instructions, and fill it as
 * you iterate through the barcode. If the current color in the barcode is `?`, we simply skip it.
 * Otherwise, we compare that color against the corresponding instruction. If the current
 * instruction is empty, we write the current color into that slot. Otherwise, we continue if the
 * colors match. If they don't, the current instruction length won't work and abort and move to the
 * next length. This process continues until we find a length that works for the entire barcode.
 *
 * For part one, we determine the minimum instruction length for the barcode represented by each
 * line and sum them to get the answer. For part two, we concatenate all the lines and treat it as
 * a single barcode.
 *
 * @param {string} input - the puzzle input
 * @returns {any[]} - the puzzle answers
 */
module.exports = input => {
  const codes = split(input);
  return [
    codes.reduce(
      (sum, code) => sum + findMinimumInstructionLength(code), 0
    ),
    findMinimumInstructionLength(codes.join('')),
  ];
};

/**
 * Computes the minimum instruction length required to match the given barcode.
 *
 * @param {string} barcode - the barcode to match
 * @returns {number} - the minimum instruction length
 */
const findMinimumInstructionLength = barcode => {
  barcode = [ ...barcode ];
  let length = 1;

  do {
    let ok = true;
    const instructions = Array.from({ length });

    for (let i = 0; i < barcode.length; i++) {
      const chr = barcode[i];

      if (chr === '?' || chr === instructions[i % length]) {
        continue;
      }

      const instructionIndex = i % length;
      const instruction = instructions[instructionIndex];

      if (instruction) {
        if (chr !== instruction) {
          ok = false;
          break;
        }
      } else {
        instructions[instructionIndex] = chr;
      }
    }

    if (ok) {
      break;
    }

    length++;
  } while (true);

  return length;
};
