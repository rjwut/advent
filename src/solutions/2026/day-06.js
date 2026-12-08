const { split } = require('../util');
const SimpleGrid = require('../simple-grid');

const DEFAULT_LIGHT_COORDS = [
  [ 47, 30 ],
  [ 29, 59 ],
  [ 56, 35 ],
];

const ORIENTATIONS = [
  grid => grid,
  grid => grid.rotate(1),
  grid => grid.rotate(1),
  grid => grid.rotate(1),
  grid => grid.flipRows(),
  grid => grid.rotate(1),
  grid => grid.rotate(1),
  grid => grid.rotate(1),
];

/**
 * # [Advent of Code 2026 Day 6](https://adventofcode.com/2026/day/6)
 *
 * ## Step 1: Parse the input into a graph.
 *
 * For this, I split the input into lines, and split each line on the regular expression `/[-,]/` to
 * produce an array for each line where the zeroeth element is the node ID and the remaining
 * elements are the IDs of its neighbors. Then I stored them in a `Map`, with node IDs for keys and
 * arrays of neighbor IDs for values.
 *
 * ## Step 2: Arrange the graph nodes into a grid.the graph nodes into a grid.
 *
 * This was the most complex part of the solution:
 *
 * 1. Determine the size of the grid (square root of the number of nodes).
 * 2. Allocate a square grid of that size.
 * 3. Create a `Map` called `placed` to keep track of the coordinates of each placed node.
 * 4. Find any node with only two neighbors and place it at `(0,0)`.
 * 5. Arbitrarily place its two neighbors at `(0,1)` and `(1,0)`.
 * 6. Create a queue initially containing the nodes placed in step 5.
 * 7. Loop until the queue is empty:
 *    1. Pop a node from the queue; call it `node`.
 *    2. Retrieve `node`'s coordinates from `placed`, call them `(r,c)`.
 *    3. Iterate `toPlace` over the neighbors of `node` that aren't in `placed`:
 *       1. If two of `toPlace`'s neighbors are placed: place the `toPlace` node at the only
 *          unoccupied location that is adjacent to both of those placed neighbors.
 *       2. If only one of `toPlace`'s neighbors is placed:
 *          1. If `r` is `0`, place the `toPlace` node at `(0, c+1)`; otherwise, place it at
 *             `(r+1, 0)`.
 *       3. Push `toPlace` into the queue.
 *
 * ## Step 3: Find the center node's ID.
 *
 * This is easy now that the grid has been built; just look at what's stored in the grid's center
 * cell.
 *
 * ## Step 4: Find the correct orientation of the grid.
 *
 * The three light coordinates we've been provided give us the relative positions of those three
 * lights on a correctly-oriented grid. The coordinates of a correctly-oriented grid should simply
 * be a translation of the coordinates used by the lights. After computing deltas between light 1
 * and the other two lights, we can then determine whether a grid is oriented correctly by locating
 * those lights in the grid and checking whether their deltas match the deltas from the light
 * coordinates provided by the puzzle.
 *
 * My `SimpleGrid` class already handles flipping and rotating the grid, so if the original grid
 * doesn't match, we rotate it and try again. If after the third rotation it still doesn't match, we
 * flip the grid and repeat the tests and rotations.
 *
 * ## Step 5: Compute the coordinate offset.
 *
 * Subtract the coordinates of light 1 in the grid from its corresponding coordinates in the puzzle
 * text. This gives the amount by which the grid coordinates should be adjusted to match the puzzle
 * coordinates.
 *
 * ## Step 6: Locate the target light in the grid and offset its coordinates.
 *
 * The result is the coordinates of the target light in the puzzle's coordinate system, which is the
 * answer to part two.
 *
 * @param {string} input - the puzzle input
 * @returns {any[]} - the puzzle answers
 */
module.exports = (input, lightCoords = DEFAULT_LIGHT_COORDS, targetLight = '2026') => {
  const graph = new Graph(input);
  const grid = graph.toGrid();
  const centerCoord = (grid.rows - 1) / 2;
  const center = grid.get(centerCoord, centerCoord);
  const { grid: grid2, offset } = findCorrectOrientation(grid, lightCoords);
  const { r, c } = grid2.coordsOf(targetLight);
  return [ center, `${r + offset[0]},${c + offset[1]}` ];
};

/**
 * A class which parses the input into a graph, and which can convert the graph into a grid
 * representation.
 */
class Graph {
  #graphMap;
  #size;

  /**
   * Parses the input into a graph representation.
   *
   * @param {string} input - the puzzle input containing the graph edges
   */
  constructor(input) {
    this.#graphMap = new Map();
    const lines = split(input);
    lines.map(
      line => line.split(/[-,]/)
    ).forEach(([node, ...neighbors]) => {
      neighbors.forEach(neighbor => this.#addEdge(node, neighbor));
    });
    this.#size = Math.sqrt(this.#graphMap.size);
  }

  /**
   * Converts the graph into a grid using the algorithm described in the class documentation.
   *
   * @returns {SimpleGrid} - the resulting grid with nodes
   */
  toGrid() {
    const grid = new SimpleGrid({ rows: this.#size, cols: this.#size });
    const placed = new Map();
    const place = (node, r, c) => {
      grid.set(r, c, node);
      placed.set(node, [ r, c ]);
    };
    const [ anchor, adjacent ] = [ ...this.#graphMap.entries() ]
      .find(([ , edges ]) => edges.size === 2);
    const queue = [ ...adjacent ];
    place(anchor, 0, 0);
    place(queue[0], 0, 1);
    place(queue[1], 1, 0);

    do {
      const node = queue.shift();
      const [ r, c ] = placed.get(node);
      this.#graphMap.get(node).forEach(toPlace => {
        if (placed.has(toPlace)) {
          return;
        }

        const placedNeighbors = [ ...this.#graphMap.get(toPlace) ]
          .filter(n => placed.has(n));

        if (placedNeighbors.length === 2) {
          // Place toPlace at the only unoccupied location adjacent to both placed neighbors
          const [ r1, c1 ] = placed.get(placedNeighbors[0]);
          const [ r2, c2 ] = placed.get(placedNeighbors[1]);
          const slot1 = [ r1, c2 ];
          const slot2 = [ r2, c1 ];
          const slot = grid.get(slot1[0], slot1[1]) ? slot2 : slot1;
          place(toPlace, slot[0], slot[1]);
        } else {
          place(toPlace, r === 0 ? 0 : r + 1, c === 0 ? 0 : c + 1);
        }

        queue.push(toPlace);
      });
    } while (queue.length);

    return grid;
  }

  /**
   * Adds an edge between the two named nodes in the graph. If either node does not exist, it is
   * created.
   *
   * @param {string} node0 - the ID of the first node
   * @param {string} node1 - the ID of the second node
   */
  #addEdge(node0, node1) {
    this.#get(node0).add(node1);
    this.#get(node1).add(node0);
  }

  /**
   * Retrieves the IDs of the neighbors of the named node. If the node doesn't exist in the graph,
   * it is created.
   *
   * @param {string} node - the ID of the node whose neighbors are to be retrieved
   * @returns {Set<string>} - the neighbor IDs for the specified node
   */
  #get(node) {
    let edges = this.#graphMap.get(node);

    if (!edges) {
      edges = new Set();
      this.#graphMap.set(node, edges);
    }

    return edges;
  }
}

/**
 * Flips and rotates the grid as necessary until it determines which orientation will allow it to
 * match the given light coordinates.
 *
 * @param {SimpleGrid} grid - the grid to be oriented
 * @param {number[][]} lightCoords - the coordinates of the lights to match
 * @returns {{ grid: SimpleGrid, offset: number[] }} - the correctly oriented grid and the offset to
 * match the original coordinates
 */
const findCorrectOrientation = (grid, lightCoords) => {
  const [ coords1, coords2, coords3 ] = lightCoords;
  const deltas2 = [ coords2[0] - coords1[0], coords2[1] - coords1[1] ];
  const deltas3 = [ coords3[0] - coords1[0], coords3[1] - coords1[1] ];

  for (const orientFn of ORIENTATIONS) {
    grid = orientFn(grid);
    const { r: r1, c: c1 } = grid.coordsOf('1');
    const { r: r2, c: c2 } = grid.coordsOf('2');

    if (r2 - r1 !== deltas2[0] || c2 - c1 !== deltas2[1]) {
      continue;
    }

    const { r: r3, c: c3 } = grid.coordsOf('3');

    if (r3 - r1 !== deltas3[0] || c3 - c1 !== deltas3[1]) {
      continue;
    }


    const offset = [ coords1[0] - r1, coords1[1] - c1 ];
    return { grid, offset };
  }

  throw new Error('No correct orientation found');
};
