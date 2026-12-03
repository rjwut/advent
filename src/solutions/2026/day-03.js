const SimpleGrid = require('../simple-grid');

/**
 * # [Advent of Code 2026 Day 3](https://adventofcode.com/2026/day/3)
 *
 * I used my existing `SimpleGrid` class to represent the grid and provide iteration and bounds
 * checking functionality for my solution. Part one asks us to find squares aligned with the grid,
 * while part two wants us to count squares at any orientation. I originally wrote separate
 * solutions for each part. However, since the algorithm for part 2 will also find all squares for
 * part 1, I decided to only run the part 2 algorithm, and simply check each discovered square to
 * see if it is grid-aligned and therefore also counts for part 1.
 *
 * In order to ensure that each square is only counted once, we designate one corner in each
 * solution square as corner 0. For simplicity, corner 0 will be the corner that is encountered
 * first when iterating over the grid from top to bottom and left to right, and corners 1, 2, and 3
 * are the remaining corners in clockwise order. So for a grid-aligned square, corner 0 is the
 * top-left one, corner 1 is the top-right one, corner 2 is the bottom-right one, and corner 3 is
 * the bottom-left one.
 *
 * We start by iterating over the grid to search for tree candidates for corner 0. We don't check
 * the cells in the rightmost column or the bottom row, since they cannot serve as corner 0 of any
 * square. Once we've discovered a candidate corner 0 at `(r0, c0)`, we must search for corner 1.
 * Since we've already designated corner 0 as the first corner encountered during iteration, all
 * other corners must come after it in the iteration order, and this limits the cells we'd have to
 * search to find corner 1. We only need to consider the cells that in columns to the right of
 * corner 0 and on the same row or below it. Any other cells would result in a different corner than
 * corner 0 being encountered first in the iteration order.
 *
 * We iterate each of the candidate cells for corner 1 and check them for trees. When we find a
 * corner 1 candidate tree at `(r1, c1)`, we compute the row and column deltas between the two
 * corners:
 *
 * ```txt
 * dr = r1 - r0
 * dc = c1 - c0
 * ```
 *
 * With these deltas, we can determine the positions of the other two corners:
 *
 * ```txt
 * r2 = r1 + dc
 * c2 = c1 - dr
 * r3 = r2 - dr
 * c3 = c2 - dc
 * ```
 *
 * If corners 2 and 3 are both inside the bounds of the grid and contain trees, we've found a
 * candidate square for part two and increment the square counter. If `dr` is `0`, it is a
 * grid-aligned square, which means it counts for part one as well. Once the full grid has been
 * iterated with this algorithm, the counters will contain the answers for both parts.
 *
 * @param {string} input - the puzzle input
 * @param {number} [part] - the part of the puzzle to solve (1 or 2), or omit for both parts
 * @returns {any|any[]} - the puzzle answer(s)
 */
module.exports = (input, part) => {
  const grid = new SimpleGrid({ data: input });
  let gridAlignedCount = 0, count = 0;
  grid.forEachInRegion(0, 0, grid.rows - 1, grid.cols - 1, (v0, r0, c0) => {
    if (v0 === '.') {
      return;
    }

    grid.forEachInRegion(r0, c0 + 1, grid.rows - r0, grid.cols - c0 - 1, (v1, r1, c1) => {
      if (v1 === '.') {
        return;
      }

      const dr = r1 - r0;
      const dc = c1 - c0;
      const r2 = r1 + dc;
      const c2 = c1 - dr;

      if (!grid.inBounds(r2, c2) || grid.get(r2, c2) === '.') {
        return;
      }

      const r3 = r2 - dr;
      const c3 = c2 - dc;

      if (!grid.inBounds(r3, c3) || grid.get(r3, c3) === '.') {
        return;
      }

      count++;

      if (dr === 0) {
        gridAlignedCount++;
      }
    });
  });

  if (part) {
    return part === 1 ? gridAlignedCount : count;
  }

  return [ gridAlignedCount, count ];
};
