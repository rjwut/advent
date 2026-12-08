const INPUT_REGEXP = /Seed: (?<seed>\w+)\nPassword start: (?<start>\d+)\nPassword length: (?<length>\d+)/;

/**
 * # [Advent of Code 2026 Day 8](https://adventofcode.com/2026/day/8)
 *
 * After the initial seed, each step `n` appends `n` characters to the sequence. The total number of
 * characters added in step `n` follows a triangular number pattern: 1, 3, 6, 10, 15, 21, and so on.
 * Here is the example sequence written in triangular form, with the triangular numbers called out:
 *
 * ```txt
 * Seed: abcde
 * n=1         a <-- 1
 * n=2        c b <-- 3
 * n=3       e d c <-- 6
 * n=4      c a e d <-- 10
 * n=5     e b c a e <-- 15
 * n=6    c d e b c a <-- 21
 * n=7   a c c d e b c <-- 28
 * n=8  d e a c c d e b <-- 36
 * n=9 b e d e a c c d e <-- 45
 *
 * So after `n` steps, the `n`th triangular number is the total number of characters added to the
 * sequence. So to find which value of `n` added a character at position `i`, we'd need to find the
 * smallest triangular number that is greater than or equal to `i`, then determine its position in
 * the triangular number sequence. You can solve for this with the inverse triangular number
 * formula, applying the `ceil()` function to account for the fact that `i` may not be a triangular
 * But first, we have to subtract the length of the seed from `i` so that it will line up with the
 * triangular number sequence:
 *
 * ```txt
 * i -= seed.length
 * n = ceil((sqrt(8 * (i - seed.length) + 1) - 1) / 2)
 * ```
 *
 * With the value of `n` determined, we need to identify the range of characters that were appended
 * in step `n`, so that we can calculate the offset of character within that range. Since the
 * characters are reversed when they're copied, we compute the offset from the end of the range:
 *
 * ```txt
 * t = (n * (n - 1)) / 2
 * offset = t + n - i
 * ```
 *
 * Now we apply that offset to the range of characters from which the appended characters were
 * copied:
 *
 * ```txt
 * i = n + offset;
 * ```
 *
 * The variable `i` now contains the index of the character from which the original character was
 * copied. We repeat this process until we reach a value of `i` that is within the original seed.
 * The character at that index is the character at the original `i` index.
 *
 * So to build the password, we simply iterate the indices of the range of chracters described in
 * the input, and for each one, perform the above process to find the original character from which
 * that character was copied. Concatenating them together provides the password. This process works
 * for both parts of the puzzle.
 *
 * @param {string} input - the puzzle input
 * @returns {any[]} - the puzzle answers
 */
module.exports = input => {
  const args = input.trim().match(INPUT_REGEXP).groups;
  const { seed } = args;
  const start = parseInt(args.start, 10);
  const length = parseInt(args.length, 10);
  return [
    findPassword(seed, start, length),
    findPassword(seed, start + 1e14, length),
  ];
};

/**
 * Retrieves the password for the given seed, start index, and length.
 *
 * @param {string} seed - the initial seed string
 * @param {number} start - the starting index for the password
 * @param {number} length - the length of the password to retrieve
 * @returns {string} - the retrieved password
 */
const findPassword = (seed, start, length) => {
  let password = '';
  const end = start + length;

  for (let index = start; index < end; index++) {
    let i = index;

    while (i > seed.length) {
      i -= seed.length;
      const n = Math.ceil((Math.sqrt(8 * i + 1) - 1) / 2);
      const t = (n * (n - 1)) / 2;
      const offset = t + n - i;
      i = n + offset;
    }

    password += seed[i - 1];
  }

  return password;
};
