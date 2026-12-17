const SimpleGrid = require('../simple-grid');
const aStar = require('../a-star');

const DIRECTIONS = [
  [ -1, 0 ],
  [ 0, 1 ],
  [ 1, 0 ],
  [ 0, -1 ],
];

/**
 * # [Advent of Code 2026 Day 10](https://adventofcode.com/2026/day/10)
 *
 * Note: I'm dissatisfied with the run time for my solution, which currently takes around three
 * minutes.
 *
 * While the puzzle text makes it seem like two robots could potentially attempt to occupy the same
 * space, the actual input makes that impossible, as each robot occupies its own completely enclosed
 * subregion. The subregions are laid out horizontally within the region, with straight boundary
 * walls between them. So we can split a region into subregions by detecting these vertical walls.
 * The initial step of the input parsing, then, is to read each region into a grid, iterate the
 * columns to look for the separator walls, and split the grid into region subgrids accordingly.
 *
 * For each subregion, we then build a graph that represents the navigable spaces within that
 * subregion. I do this with a breadth-first search from the goal node, recording the distance
 * traveled in each node. This results in a data structure that not only can be used in pathfinding,
 * but also allows us to quickly look up the distance of any cell from the goal.
 *
 * We now have enough information to solve part one easily: Retrieve the distance for each
 * subregion's start node. Sum the distances for each region's subregions, and multiply the sums to
 * get the answer.
 *
 * Part two changes the requirements so that instead of each robot being commanded separately, the
 * same commands are issued to all robots in a region simultaneously. A robot whose path is blocked
 * by a wall will not move, and a robot that is in a shelter will move back out if commanded to do
 * so. The goal state is reached when all robots are in their respective shelters simultaneously.
 *
 * We can represent the state of all robots in a region by concatenating each robot's position into
 * a single slash-separated string. For example, all the robots start at `(1,1)` in their respective
 * subregions, so for a region with three subregions, the start state would be `1,1/1,1/1,1`. We use
 * the A* algorithm to find the shortest sequence of commands that moves all robots to the goal
 * state. Edges are calculated dynamically by determining where each robot would end up for a given
 * move command and concatenating the resulting positions into a new state string. The heuristic
 * function uses the distances we computed earlier and selects the longest distance of any robot
 * from its shelter. The answer to part two is computed by multiplying together the lengths of the
 * move sequences for each region.
 *
 * @param {string} input - the puzzle input
 * @returns {any[]} - the puzzle answers
 */
module.exports = input => {
  const regions = parse(input);
  const part1 = regions.reduce(
    (product, region) => product * region.reduce(
      (sum, subregion) => sum + subregion.graph.get(subregion.startId).distance, 0
    ), 1
  );
  const part2 = regions.reduce((product, region) => product * solvePart2(region), 1);
  return [ part1, part2 ];
};

/**
 * Parses the input into an array of regions, each of which is an array of subregions. Subregions
 * are represented by objects as returned by `buildSubregion()`.
 *
 * @param {string} input - the puzzle input
 * @returns {Object[][]} - the parsing results
 */
const parse = input => input.replaceAll('\r', '')
  .split('\n\n').map(parseRegion);

/**
 * Splits a given `SimpleGrid` represeting a region into subregions, and delegates parsing of the
 * subregions to `buildSubregion()`.
 *
 * @param {SimpleGrid} region - the region grid
 * @returns {Object[]} - an array of subregion objects
 */
const parseRegion = region => {
  const grid = new SimpleGrid({ data: region.trim() });
  const subregions = [];
  let cStart = 0, cEnd = cStart + 1;

  do {
    // Find the separating walls between subregions
    let foundWall = true;

    for (let r = 0; r < grid.rows; r++) {
      if (grid.get(r, cEnd) !== '#') {
        foundWall = false;
        break;
      }
    }

    if (foundWall) {
      // Creates a separate grid for the subregion and passes it to buildSubregion()
      subregions.push(buildSubregion(
        grid.slice(0, cStart, grid.rows, cEnd - cStart + 1)
      ));
      cStart = cEnd;
    }

    cEnd++;
  } while (cEnd < grid.cols);

  return subregions;
};

/**
 * Builds a subregion graph from the given `SimpleGrid`, and returns an object describing it:
 *
 * - `graph: Map<string, Object>`: a `Map` representing the navigable spaces within the subregion,
 *   keyed by node ID; value objects have the following properties:
 *   - `id: string`: the node ID
 *   - `coords: [number, number]`: the row and column coordinates of the node
 *   - `distance: number`: this node's distance from the goal node
 *   - `edges: { node: string }[]`: the adjacent navigable cells (format expected by my A* function)
 * - `startId: string`: the ID of the starting cell
 * - `goalId: string`: the ID of the goal cell
 *
 * The graph is built using a breadth-first search from the goal node, computing the distance from
 * each node to the goal. The distance data is used for the A* heuristic function.
 *
 * @param {SimpleGrid} grid - the subregion grid
 * @returns {Object} - an object describing the subregion
 */
const buildSubregion = grid => {
  const goal = grid.coordsOf('S');
  const goalCoords = [ goal.r, goal.c ];
  const subregion = {
    graph: new Map(),
    goalId: goalCoords.join(','),
  };

  let queue = [ goalCoords ];
  let distance = 0;

  do {
    const nextQueue = [];

    for (const coords of queue) {
      const id = coords.join(',')
      const node = { id, coords, distance, edges: [] };
      DIRECTIONS.forEach(delta => {
        const rAdj = coords[0] + delta[0];
        const cAdj = coords[1] + delta[1];
        const chrAdj = grid.inBounds(rAdj, cAdj) ? grid.get(rAdj, cAdj) : '#';

        if (chrAdj === '#') {
          return;
        }

        const idAdj = `${rAdj},${cAdj}`;
        node.edges.push({ node: idAdj });

        if (!subregion.graph.has(idAdj)) {
          nextQueue.push([rAdj, cAdj]);

          if (chrAdj === '@') {
            subregion.startId = idAdj;
          }
        }
      });
      subregion.graph.set(id, node);
    }

    queue = nextQueue;
    distance++;
  } while (queue.length);

  return subregion;
};

/**
 * Runs an A* search across all subregions in the given region simultaneously, and returns the
 * length of the shortest move sequence that gets all robots to their shelters.
 *
 * @param {Object[]} region - an array of subregion objects
 * @returns {number} - the length of the optimal move sequence
 */
const solvePart2 = region => {
  const startId = region.map(({ startId }) => startId).join('/');
  const goalId = region.map(({ goalId }) => goalId).join('/');
  const getEdges = nodeId => {
    const subnodes = nodeId.split('/').map((subnodeId, i) => region[i].graph.get(subnodeId));
    const edges = [];
    DIRECTIONS.forEach(delta => {
      const nextNodeId = subnodes.map((subnode, i) => {
        const rAdj = subnode.coords[0] + delta[0];
        const cAdj = subnode.coords[1] + delta[1];
        const nextSubnodeId = `${rAdj},${cAdj}`;
        return region[i].graph.has(nextSubnodeId) ? nextSubnodeId : subnode.id;
      }).join('/');

      if (nextNodeId !== nodeId) {
        edges.push({ node: nextNodeId });
      }
    });
    return edges;
  };
  const heuristic = node => {
    const subnodeIds = node.split('/');
    return region.reduce(
      (max, subregion, i) => Math.max(
        max,
        subregion.graph.get(subnodeIds[i]).distance
      ),
      0
    );
  };
  return aStar(startId, goalId, getEdges, heuristic).cost;
};
