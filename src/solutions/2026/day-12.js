const SimpleGrid = require('../simple-grid');

const DIRECTIONS = [
  { // north
    delta: [ -1, 0 ],
    exit: size =>  [ 0, Math.floor(size / 2) ],
  },
  { // east
    delta: [ 0, 1 ],
    exit: size => [ Math.floor(size / 2), size - 1 ],
  },
  { // south
    delta: [ 1, 0 ],
    exit: size => [ size - 1, Math.floor(size / 2) ],
  },
  { // west
    delta: [ 0, -1 ],
    exit: size => [ Math.floor(size / 2), 0 ],
  },
];

/**
 * # [Advent of Code 2026 Day 12](https://adventofcode.com/2026/day/12)
 *
 * There is a detail about the input that isn't explicitly stated in the puzzle text: while you can
 * theoretically enter and exit from any of the doors, in practice, only the doors aligned with the
 * exact center of the room are actually connected; all other paths are blocked. This is true at all
 * levels of recursion, which means that of the many possible west doors to enter the workshop, only
 * the center one is actually usable. So at every level of recursion, every room has only four
 * possible doors. I represent these as the integers `0` (north), `1` (east), `2` (south), and `3`
 * (west).
 *
 * There are a total of 10 levels to the workshop. I designate the outermost level as level `9`,
 * followed by recursive expansions `8` through `1`, and finally the mundane room level `0`. With
 * the example input requiring a total of 19,472,200 steps to traverse from the workshop entrance to
 * the receiving department, and the actual input being much larger, this clearly indicates that a
 * naive traversal approach will not finish in a reasonable amount of time.
 *
 * The actual input has 36 different rooms, each with its own recursive and mundane layouts. With a
 * total of 10 levels, that means that there are only a total of 360 individual room layouts to
 * solve. There are also at most four possible ways to enter, and from each of those, three possible
 * exits, making 12 total traversal possibilities per layout. This means that the absolute maximum
 * number of possible unique traversals is 36 rooms * 10 levels * 12 possibilities = 4,320. (In
 * reality, many of these possibilities are blocked, meaning that the actual number of viable
 * traversals is significantly smaller.) If we memoize the results, we can avoid redundant
 * calculations and greatly speed up traversal.
 *
 * We'll represent each layout as a grid, using my existing `SimpleGrid` class, and store them in a
 * `Map` keyed by room ID. Then we'll write a breadth-first search for traversing the grids,
 * specifying the level, room ID, and entrance direction, and returning the lengths of the shortest
 * paths to each exit.
 *
 * For instance, if you enter room `T` in the example input at level `0` (mundane) from the west,
 * the distances to the exits will be returned as `[ 8, 6, 4, 0 ]`. The west exit has a distance of
 * `0` because we're already there; we'll ignore `0` distances during traversal to avoid
 * backtracking. If an exit isn't reachable from the current entrance, the distance for that exit
 * will be `Infinity`; traversal will skip these.
 *
 * Traversing mundane rooms is straightforward: our search is blocked by `#` cells and continues
 * along `.` cells. Recursive rooms are a little more complex: Instead of looking at neighboring
 * cells to determine which directions we can move, we recurse into the next level down for the
 * current room and examine the distances to the exits that are reported: exits reporting
 * non-infinite distances are reachable, so as we traverse the current room, we add those distances
 * to our path length, plus one for the step into the adjacent room.
 *
 * Our main `search()` method accepts the current level, room ID, and entrance direction, and checks
 * if the result is already cached; if so, it returns the cached distances immediately. Otherwise,
 * it delegates the computation to `#mundaneSearch()` if the level is `0`, or `#recursiveSearch()`
 * otherwise. The `#recursiveSearch()` method itself invokes `search()` when it recurses into the
 * next level to take advantage of any previously cached results.
 *
 * Another detail I discovered after I already solved it was that there are no cycles: there is only
 * one way to reach any particular cell from a given starting point, so as long as you block
 * backtracking, you won't revisit any cell. I was checking for cycles by keeping track of visited
 * cells. Since my recursive room search logic was already checking for backtracking, this was
 * redundant, so I simply dropped the visited cells tracking. For the mundane rooms, checking for
 * backtracking would require significantly reworking the logic, so I just kept the visited cells
 * tracking for them.
 *
 * @param {string} input - the puzzle input
 * @param {number} [startLevel=9] - the starting level
 * @returns {any[]} - the puzzle answers
 */
module.exports = (input, startLevel = 9) => {
  const workshop = new Workshop(input);
  return [ workshop.search(startLevel, 'T', 3)[1], undefined ];
};

/**
 * This class encapsulates the workshop layout data.
 */
class Workshop {
  static exits;
  static goals;

  #rooms;
  #cache;

  /**
   * Parses the input and initializes the workshop layout data.
   *
   * @param {string} input - the puzzle input
   */
  constructor(input) {
    const chunks = input
      .replaceAll('\r', '')
      .split('\n\n')
      .map(chunk => chunk.trim());
    this.#rooms = new Map();
    this.#cache = new Map();

    for (let i = 0; i < chunks.length; i += 3) {
      const id = chunks[i].charAt(6);
      const recursive = new SimpleGrid({ data: chunks[ i + 1 ] });
      const mundane = new SimpleGrid({ data: chunks[ i + 2 ] });

      if (i === 0) {
        Workshop.exits = DIRECTIONS.map(dir => dir.exit(recursive.rows));
        Workshop.goals = [ ...Workshop.exits.slice(2), ...Workshop.exits.slice(0, 2) ]
          .map(exit => exit.join(','));
      }

      this.#rooms.set(id, { recursive, mundane });
    }
  }

  /**
   * Returns the shortest distances from the indicated entrance to the room's exits at the indicated
   * level. Note that one element of the returned array corresponds to the entrance and thus will
   * always be zero, and some exits may not be reachable, in which case they will be `Infinity`.
   *
   * This method memoizes the results to improve performance; cache misses are delegated to
   * `#recursiveSearch()` (for non-zero levels) or `#mundaneSearch()` (for level `0` only). The
   * `#recursiveSearch()` method will invoke `search()` again for the next recursion level.
   *
   * @param {number} level - the recursion level
   * @param {string} roomId - the ID of the room to traverse
   * @param {number} enterDir - the index of the entrance direction
   * @returns {number[]} - the shortest distances to each exit: `[ north, east, south, west ]`
   */
  search(level, roomId, enterDir) {
    const key = `${level},${roomId},${enterDir}`;
    const cached = this.#cache.get(key);

    if (cached !== undefined) {
      return cached; // cache hit
    }

    const result = level === 0 ?
      this.#mundaneSearch(roomId, enterDir) :
      this.#recursiveSearch(level, roomId, enterDir);
    this.#cache.set(key, result);
    return result;
  }

  /**
   * Pathfinding implementation for the recursive levels of the workshop. This is invoked for
   * non-zero recursion levels only; level `0` is handled by `#mundaneSearch()`.
   *
   * @param {number} level - the recursion level
   * @param {string} roomId - the ID of the room to traverse
   * @param {number} enterDir - the index of the entrance direction
   * @returns {number[]} - the shortest distances to each exit: `[ north, east, south, west ]`
   */
  #recursiveSearch(level, roomId, enterDir) {
    const nextLevel = level - 1;
    const room = this.#rooms.get(roomId).recursive;
    const distances = new Array(4).fill(Infinity);
    const start = Workshop.exits[enterDir];
    const goals = Workshop.exits.map(exit => exit.join(','));
    const queue = [ { coords: start, dir: enterDir, distance: 0 } ];

    do {
      const { coords, dir, distance } = queue.shift();
      const key = coords.join(',');
      const nextRoomId = room.get(coords[0], coords[1]);

      // Get distances to exits by recursively searching at the next level down
      const recursiveDistances = this.search(nextLevel, nextRoomId, dir);
      const goalIndex = goals.indexOf(key);

      if (goalIndex !== -1) {
        // We've reach an exit in the current room; add the distance from the recursive search for
        // this cell to the accumulated distance, and set that as the distance to this exit.
        distances[goalIndex] = distance + recursiveDistances[goalIndex];

        if (distances.every(d => d !== Infinity)) {
          return distances; // all exits found; stop searching
        }
      }

      // Expand search to neighboring cells
      recursiveDistances.forEach((recursiveDistance, i) => {
        if (recursiveDistance === 0 || recursiveDistance === Infinity) {
          return; // don't backtrack, and skip unreachable exits
        }

        const [ dr, dc ] = DIRECTIONS[i].delta;
        const nextCoords = [ coords[0] + dr, coords[1] + dc ];
        const nextDir = (i + 2) % 4;
        const nextDistance = distance + recursiveDistance + 1; // +1 for step into next room

        if (!room.inBounds(nextCoords[0], nextCoords[1])) {
          return; // don't leave the grid
        }

        queue.push({
          coords: nextCoords,
          dir: nextDir,
          distance: nextDistance,
        });
      });
    } while (queue.length);

    // Not all exits were reachable, so some distances will still be Infinity.
    return distances;
  }

  /**
   * Pathfinding implementation for the mundane (level 0) layout of the named room in the workshop.
   *
   * @param {string} roomId - the ID of the room to traverse
   * @param {number} enterDir - the index of the entrance direction
   * @returns {number[]} - the shortest distances to each exit: `[ north, east, south, west ]`
   */
  #mundaneSearch(roomId, enterDir) {
    const room = this.#rooms.get(roomId).mundane;
    const distances = new Array(4).fill(Infinity);
    const start = Workshop.exits[enterDir];
    const goals = Workshop.exits.map(exit => exit.join(','));
    let frontier = [ start ];
    const seen = new Set();
    let distance = 0;

    do {
      const nextFrontier = [];

      for (const coords of frontier) {
        const key = coords.join(',');
        seen.add(key);

        if (goals.includes(key)) {
          const exitIndex = goals.indexOf(key);
          distances[exitIndex] = distance;

          if (distances.every(d => d !== Infinity)) {
            return distances; // all exits found; stop searching
          }
        }

        DIRECTIONS.forEach(({ delta }) => {
          const r = coords[0] + delta[0];
          const c = coords[1] + delta[1];

          if (!room.inBounds(r, c) || room.get(r, c) !== '.') {
            return; // don't leave the grid or walk into walls
          }

          const nextCoords = [ r, c ];
          const nextKey = nextCoords.join(',');

          if (seen.has(nextKey)) {
            return; // don't backtrack
          }

          seen.add(nextKey);
          nextFrontier.push(nextCoords);
        });
      }

      frontier = nextFrontier;
      distance++;
    } while (frontier.length);

    // Not all exits were reachable, so some distances will still be Infinity.
    return distances;
  }
}
