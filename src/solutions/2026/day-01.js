const { split } = require('../util');

/**
 * # [Advent of Code 2026 Day 1](https://adventofcode.com/2026/day/1)
 *
 * Both parts require us to count how many times each value occurs in the given list, then select
 * three values in the list to multiply together. Part 1 wants the three most frequently-occurring
 * values, while part 2 wants the three least frequently-occurring values. We iterate the array and
 * track how many times we've seen any given value in a `Map`. Once all the values are iterated, we
 * put the `Map` entries into an array, sort them by count, then map them to just the values instead
 * of the `[ value, count ]` pairs from the `Map`. Then we just extract the first three values and
 * the last three values, and multiply each group of three together to produce the answers to both
 * parts.
 *
 * @param {string} input - the puzzle input
 * @returns {any[]} - the puzzle answers
 */
module.exports = input => {
  // Build a Map of the number of times each value occurs
  const countMap = split(input, { parseInt: true }).reduce(
    (counts, n) => {
      counts.set(n, (counts.get(n) ?? 0) + 1);
      return counts;
    },
    new Map()
  );
  // Sort them by count in descending order and extract just the values
  const sortedValues = [ ...countMap.entries() ]
    .sort((a, b) => b[1] - a[1])
    .map(([ n ]) => n);
  // Grab the first and last three values and multiply each group together
  return [
    sortedValues.slice(0, 3),
    sortedValues.slice(-3)
  ].map(group => group.reduce(
    (product, n) => product * n, 1)
  );
};
