const SimpleGrid = require('../simple-grid');

const UP = Object.freeze([ -1, 0 ]);
const RIGHT = Object.freeze([ 0, 1 ]);
const DOWN = Object.freeze([ 1, 0 ]);
const LEFT = Object.freeze([ 0, -1 ]);
const DIRECTIONS = [ UP, RIGHT, DOWN, LEFT ];
const TRACES = new Map([
  [ '#', { cost:    0, connections: [ false, false, false, false ] } ],
  [ '|', { cost:    2, connections: [ true,  false, true,  false ] } ],
  [ '-', { cost:    3, connections: [ false, true,  false, true  ] } ],
  [ 'F', { cost:    5, connections: [ false, true,  true,  false ] } ],
  [ '7', { cost:    7, connections: [ false, false, true,  true  ] } ],
  [ 'L', { cost:   11, connections: [ true,  true,  false, false ] } ],
  [ 'J', { cost:   13, connections: [ true,  false, false, true  ] } ],
]);

/**
 * # [Advent of Code 2026 Day 9](https://adventofcode.com/2026/day/9)
 *
 * I represent the board as a grid of cells, each of which tracks the following information:
 *
 * - its position on the board
 * - what we know about the connection status of its four edges (`true` for connected, `false` for
 *   not connected, `null` for unknown)
 * - how many of its edges are in each of those three states (for speed)
 * - its base cost, if known
 *
 * When a connection (or lack of connection) is confirmed between two cells, both cells are updated
 * to reflect this. When the status of all four edges of a cell is known, that cell is considered
 * "solved" and its base cost is calculated. The grid is then populated with trace data from the
 * input, as well as marking all the edges of the grid is having no connections.
 *
 * The `Cell` class also has a `deduce()` method, which attempts to solve any unknown edges of the
 * cell, using the following rules:
 *
 * - If the cell is already solved, skip it.
 * - If the cell has two known connections already, mark any remaining unknown edges as not
 *   connected.
 * - If the cell has two known non-connections already, mark any remaining unknown edges as
 *   connected.
 *
 * The `Board` class which contains all the cells also has a `deduce()` method, which calls the
 * `deduce()` method on each cell. If a cell's state changes as a result, any adjacent cells that
 * were affected by that change are added to a stack. When all the cells have been evaluated, the
 * cells in the stack are re-evaluated, which may add more cells to the stack. This continues until
 * the stack is empty, which means that no more deductions are possible. This puts the board in the
 * correct state to compute the answer to part one.
 *
 * For part two, we are told that the traces form a
 * [Hamiltonian path](https://en.wikipedia.org/wiki/Hamiltonian_path). This additional information
 * gives us one more way to deduce connection information: A connection between two cells that
 * causes them to form a cycle that doesn't encompass all traces on the board is not allowed. To be
 * able to detect this situation, I changed the `Cell` class to track a group number, which is
 * shared by all traces which are contiguous to it. If you set a group number on a cell, all cells
 * in that contiguous group will be updated. I then assign a unique group number to each existing
 * group on the board. If a connection is formed between two cells that belong to different groups,
 * the two groups are merged.
 *
 * I also added a new rule to `deduce()`, which applies only to part two:
 *
 * - If two adjacent cells each have exactly one known connection (but not with each other) and
 *   belong to the same group, forbid connections between them, since this would create a cycle that
 *   would prevent the group from being connected to the Hamiltonian path.
 *
 * With this in place, running `deduce()` on the grid again solves it completely, allowing the
 * computation of the answer for part two.
 *
 * @param {string} input - the puzzle input
 * @returns {any[]} - the puzzle answers
 */
module.exports = input => {
  const board = new Board(input);
  board.deduce();
  const part1 = board.cost;
  board.groupTraces();

  do {
    if (!board.deduce()) {
      break;
    }
  } while (true);

  const part2 = board.cost;
  return [ part1, part2 ];
};

/**
 * Represents the entire board.
 */
class Board {
  #grid;
  #part;

  /**
   * Parse the puzzle input into a grid.
   *
   * @param {string} input - the puzzle input
   */
  constructor(input) {
    const chrGrid = new SimpleGrid({ data: input });
    this.#grid = new SimpleGrid({ rows: chrGrid.rows, cols: chrGrid.cols });
    this.#grid.forEach((_, r, c) => {
      this.#grid.set(r, c, new Cell(this, this.#grid, r, c));
    });
    chrGrid.forEach((chr, r, c) => {
      const cell = this.#grid.get(r, c);

      if (chr !== '.') {
        cell.set(chr);
      } else {
        if (r === 0) {
          cell.setDir(0, false);
        } else if (r === this.#grid.rows - 1) {
          cell.setDir(2, false);
        }

        if (c === 0) {
          cell.setDir(3, false);
        } else if (c === this.#grid.cols - 1) {
          cell.setDir(1, false);
        }
      }
    });
    this.#part = 1;
  }

  /**
   * @returns {number} - which part of the puzzle we're on
   */
  get part() {
    return this.#part;
  }

  /**
   * @returns {number} - the total cost of the known traces on the board
   */
  get cost() {
    return this.#grid.reduce((sum, cell) => sum + cell.cost, 0);
  }

  /**
   * Attempts to determine unknown cell edges in the board.
   */
  deduce() {
    const stack = [];
    this.#grid.forEach(cell => {
      cell.deduce(stack);
    });

    if (!stack.length) {
      return;
    }

    while (stack.length) {
      stack.pop().deduce(stack);
    }
  }

  /**
   * Assigns unique IDs to each group of contiguous traces on the board.
   */
  groupTraces() {
    this.#part = 2;
    let nextGroupId = 0;
    this.#grid.forEach(cell => {
      if (cell.isObstruction) {
        return;
      }

      if (cell.group !== null || !cell.solved) {
        return;
      }

      cell.group = nextGroupId++;
    });
  }
}

/**
 * Represents a single cell on the board, which may contain a trace or an obstruction.
 */
class Cell {
  #board;
  #grid;
  #r;
  #c;
  #dirs;
  #connected;
  #blocked;
  #unknown;
  #baseCost;
  #group;

  /**
   * @param {Board} board - the board instance
   * @param {SimpleGrid} grid - the parent grid for the cells
   * @param {number} r - the row index of the cell
   * @param {number} c - the column index of the cell
   */
  constructor(board, grid, r, c) {
    this.#board = board;
    this.#grid = grid;
    this.#r = r;
    this.#c = c;
    this.#dirs = [ null, null, null, null ];
    this.#connected = 0;
    this.#blocked = 0;
    this.#unknown = 4;
    this.#baseCost = 0;
    this.#group = null;
  }

  /**
   * @returns {number} - the cost of the cell (in microseconds of print time) based on its base cost
   * and position
   */
  get cost() {
    return this.#baseCost * (1 + this.#r + this.#c * 1000);
  }

  /**
   * @returns {number|null} - the group ID of the cell, or null if it hasn't been assigned
   */
  get group() {
    return this.#group;
  }

  /**
   * @param {number} group - the group ID to assign to the cell (and all other cells in the same
   * group)
   */
  set group(group) {
    if (this.#group === group) {
      return;
    }

    this.#group = group;
    const stack = [ this ];

    do {
      const cell = stack.pop();

      for (let dir = 0; dir < 4; dir++) {
        if (cell.#dirs[dir]) {
          const neighbor = cell.getNeighbor(dir);

          if (neighbor.group !== group) {
            neighbor.#group = group;
            stack.push(neighbor);
          }
        }
      }
    } while (stack.length);
  }

  /**
   * @returns {boolean} - `true` if the cell is fully solved (all edge states known), `false`
   * otherwise
   */
  get solved() {
    return this.#unknown === 0;
  }

  /**
   * @returns {boolean} - `true` if the cell is an obstruction (all edges blocked), `false`
   * otherwise
   */
  get isObstruction() {
    return this.#blocked === 4;
  }

  /**
   * @param {string} chr - the initial state of the cell, as read from the puzzle input
   */
  set(chr) {
    const traceType = TRACES.get(chr);

    if (traceType) {
      this.#baseCost = traceType.cost;
      traceType.connections.forEach((conn, dir) => {
        this.setDir(dir, conn);
      });
    }
  }

  /**
   * Sets the state of the indicated edge of this cell. This will also update the neighboring cell
   * in that direction, if any.
   *
   * @param {number} dir - the direction of the edge to set (0 = up, 1 = right, 2 = down, 3 = left)
   * @param {boolean} conn - the connection state to set for the edge (`true` for connected, `false`
   * for blocked)
   * @returns {Cell|null} - the neighboring cell in the specified direction, or `null` if there is
   * none
   */
  setDir(dir, conn) {
    this.#setDirForSelf(dir, conn);
    const neighbor = this.getNeighbor(dir);

    if (neighbor) {
      neighbor.#setDirForSelf((dir + 2) % 4, conn);

      if (conn) {
        if (this.group !== null) {
          neighbor.group = this.group;
        } else if (neighbor.group !== null) {
          this.group = neighbor.group;
        }
      }
    }

    return neighbor;
  }

  /**
   * Called by `setDir()` to set the state of the indicated edge for this cell only, without
   * updating the neighboring cell.
   *
   * @param {number} dir - the direction of the edge to set (0 = up, 1 = right, 2 = down, 3 = left)
   * @param {boolean} conn - the connection state to set for the edge (`true` for connected, `false`
   * for blocked)
   */
  #setDirForSelf(dir, conn) {
    if (conn === null) {
      throw new Error(
        `Can't set connection in direction ${dir} for cell (${this.#r}, ${this.#c}) to null`
      );
    }

    const curConn = this.#dirs[dir];

    if (curConn !== null) {
      if (curConn === conn) {
        return;
      }

      throw new Error(
        `Can't change connection in direction ${dir} for cell (${this.#r}, ${this.#c}) from ${curConn} to ${conn}`
      );
    }

    this.#dirs[dir] = conn;
    this.#unknown--;

    if (conn) {
      this.#connected++;
    } else {
      this.#blocked++;
    }

    if (!this.#unknown) {
      this.#baseCost = this.#matchToTrace()[1].cost;
    }
  }

  /**
   * Retrieves the cell adjacent to this one in the indicated direction, if any.
   *
   * @param {number} dir - the direction of the neighboring cell to retrieve (0 = up, 1 = right,
   * 2 = down, 3 = left)
   * @returns {Cell|null} - the neighboring cell in the specified direction, or `null` if there is
   * none
   */
  getNeighbor(dir) {
    const deltas = DIRECTIONS[dir];
    const r = this.#r + deltas[0];
    const c = this.#c + deltas[1];
    return this.#grid.inBounds(r, c) ? this.#grid.get(r, c) : null;
  }

  /**
   * Attempts to deduce the state of this cell's unknown connections based on the current board
   * state. If new information is discovered, neighboring cells that were affected will be pushed
   * onto the given stack.
   *
   * @param {Cell[]} stack - the stack of cells to process in the future
   */
  deduce(stack) {
    if (this.solved) {
      return;
    }

    if (this.#connected === 2) {
      this.#setUnknownsTo(false, stack);
      this.#blocked = 2;
      return;
    }

    if (this.#blocked === 2) {
      this.#setUnknownsTo(true, stack);
      this.#connected = 2;
      return;
    }

    if (this.#board.part === 1 || this.#connected !== 1) {
      return;
    }

    // This cell has one known connection. Check to see if any of the unknown connections lead to
    // cells that belong to the same group; if so, block the connection to avoid a cycle.
    this.#dirs.map((conn, dir) => conn === null ? dir : null)
      .filter(dir => dir !== null)
      .forEach(dir => {
        const neighbor = this.getNeighbor(dir);

        if (this.group === neighbor.group) {
          this.setDir(dir, false);
          stack.push(this);
          stack.push(neighbor);
        }
      });
  }

  /**
   * Sets all unknown edges to the given state, and pushes affected neighboring cells onto the given
   * stack.
   *
   * @param {boolean} conn - the state to set for all unknown edges
   * @param {Cell[]} stack - the stack of cells to process in the future
   */
  #setUnknownsTo(conn, stack) {
    for (let dir = 0; dir < 4; dir++) {
      if (this.#dirs[dir] === null) {
        stack.push(this.setDir(dir, conn));
      }
    }
  }

  /**
   * Matches this cell's state against the predefined trace types defined in the `TRACES` `Map`, and
   * returns the matching entry, if any.
   *
   * @returns {[ string, Object ]|null} - the matching trace entry, or `null` if no match is found
   */
  #matchToTrace() {
    for (const entry of TRACES) {
      if (this.#dirs.every((conn, i) => conn === entry[1].connections[i])) {
        return entry;
      }
    }

    return null;
  }
}
