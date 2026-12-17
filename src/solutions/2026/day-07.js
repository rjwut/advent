const { split } = require('../util');
const z3 = require('z3-solver');

const INSTRUCTION_PATTERNS = [
  {
    type: 'absolute',
    regexp: /^(?<dependent>.+) is at (?<x>[-+]?\d+),(?<y>[-+]?\d+)$/,
  },
  {
    type: 'relative',
    regexp: /^(?<dependent>.+) is (?<dx>[-+]?\d+),(?<dy>[-+]?\d+) from (?<dependency>.+)$/,
  },
  {
    type: 'between',
    regexp: /^(?<dependent>.+) is between (?<dependency1>.+) and (?<dependency2>.+)$/,
  },
];

/**
 * # [Advent of Code 2026 Day 7](https://adventofcode.com/2026/day/7)
 *
 * This is (unfortunately) another puzzle that involves solving a system of linear equations. I
 * spent a lot of time writing code to deduce when some points were alias of one another, or when
 * two "between" instructions described four collinear points, but it got ugly really fast and
 * eventually I decided to resort to Z3, which made the solution trivial. I'm not a huge fan of
 * puzzles where the solution can be as trivial as feeding it to a third-party library, but here we
 * are.
 *
 * Each instruction translates to two linear equations:
 *
 * - Absolute: "A is at X,Y"
 *   - A_x = X
 *   - A_y = Y
 * - Relative: "A is DX,DY from B"
 *   - A_x = B_x + DX
 *   - A_y = B_y + DY
 * - Between: "A is between B and C"
 *   - A_x = 0.5 * B_x + 0.5 * C_x
 *   - A_y = 0.5 * B_y + 0.5 * C_y
 *
 * All we have to do is translate these to Z3 constraints, feed them to the solver, then extract the
 * values for `SHOVEL` and `X` to get the solutions.
 *
 * @param {string} input - the puzzle input
 * @param {boolean} example - whether this is the example input
 * @returns {Promise<string|string[]>} - the puzzle answer(s)
 */
module.exports = async (input, example) => {
  const { Context, em } = await z3.init();
  const ctx = new Context('main');

  try {
    const solver = new Solver(ctx, input);
    await solver.solve();
    const shovel = solver.get('SHOVEL');
    return example ? shovel : [ shovel, solver.get('X') ];
  } catch (err) {
    console.error(err);
    throw err;
  } finally {
    em.PThread.terminateAllThreads(); // https://github.com/Z3Prover/z3/issues/6701
  }
};

/**
 * Class that handles interaction with the Z3 library for the puzzle.
 */
class Solver {
  #ctx;
  #solver;

  /**
   * @param {Context} ctx - the Z3 context to use
   * @param {string} input - the puzzle input
   */
  constructor(ctx, input) {
    this.#ctx = ctx;
    this.#parse(input);
  }

  /**
   * @returns {Promise<void>} - resolves when Z3 has finished solving the system
   */
  async solve() {
    return this.#solver.check();
  }

  /**
   * @param {string} point - the name of the point to retrieve
   * @returns {string} - the coordinates of the point in the format "x,y"
   */
  get(point) {
    const model = this.#solver.model();
    return [ 'x', 'y' ].map(
      v => Number(model.get(this.#ctx.Real.const(`${point}_${v}`)))
    ).join(',');
  }

  /**
   * Creates a Z3 `Solver` and parses the puzzle input into constraints for it.
   *
   * @param {string} input - the puzzle input
   */
  #parse(input) {
    this.#solver = new this.#ctx.Solver();
    split(input).forEach(line => {
      for (const pattern of INSTRUCTION_PATTERNS) {
        const match = line.match(pattern.regexp);

        if (match) {
          const { groups } = match;

          for (const key in groups) {
            if (key.length < 3) {
              groups[ key ] = Number(groups[ key ]);
            }
          }

          if (pattern.type === 'absolute') {
            this.#buildAbsoluteEquation(groups);
            return;
          }

          if (pattern.type === 'relative') {
            this.#buildRelativeEquation(groups);
            return;
          }

          this.#buildBetweenEquation(groups);
          return;
        }
      }

      throw new Error(`Unrecognized instruction: "${line}"`);
    });
  }

  /**
   * Adds constraints to the solver for an instruction that gives the absolute position of a point.
   *
   * @param {Object} args - the arguments parsed from the instruction
   * @param {string} args.dependent - the name of the dependent point
   * @param {number} args.x - the x-coordinate of the point
   * @param {number} args.y - the y-coordinate of the point
   */
  #buildAbsoluteEquation({ dependent, x, y }) {
    const xConst = this.#ctx.Real.const(`${dependent}_x`);
    const yConst = this.#ctx.Real.const(`${dependent}_y`);
    this.#solver.add(xConst.eq(x));
    this.#solver.add(yConst.eq(y));
  }

  /**
   * Adds constraints to the solver for an instruction that gives the position of a point relative
   * to another point.
   *
   * @param {Object} args - the arguments parsed from the instruction
   * @param {string} args.dependent - the name of the dependent point
   * @param {string} args.dependency - the name of the dependency point
   * @param {number} args.dx - the x-offset from the dependency point
   * @param {number} args.dy - the y-offset from the dependency point
   */
  #buildRelativeEquation({ dependent, dependency, dx, dy }) {
    const xConst = this.#ctx.Real.const(`${dependent}_x`);
    const yConst = this.#ctx.Real.const(`${dependent}_y`);
    const depXConst = this.#ctx.Real.const(`${dependency}_x`);
    const depYConst = this.#ctx.Real.const(`${dependency}_y`);
    this.#solver.add(xConst.eq(depXConst.add(dx)));
    this.#solver.add(yConst.eq(depYConst.add(dy)));
  }

  /**
   * Adds constraints to the solver for an instruction that declares a point to be exactly between
   * two other points.
   *
   * @param {Object} args - the arguments parsed from the instruction
   * @param {string} args.dependent - the name of the dependent point
   * @param {string} args.dependency1 - the name of the first dependency point
   * @param {string} args.dependency2 - the name of the second dependency point
   */
  #buildBetweenEquation({ dependent, dependency1, dependency2 }) {
    const xConst = this.#ctx.Real.const(`${dependent}_x`);
    const yConst = this.#ctx.Real.const(`${dependent}_y`);
    const dep1XConst = this.#ctx.Real.const(`${dependency1}_x`);
    const dep1YConst = this.#ctx.Real.const(`${dependency1}_y`);
    const dep2XConst = this.#ctx.Real.const(`${dependency2}_x`);
    const dep2YConst = this.#ctx.Real.const(`${dependency2}_y`);
    this.#solver.add(xConst.eq(dep1XConst.add(dep2XConst).div(2)));
    this.#solver.add(yConst.eq(dep1YConst.add(dep2YConst).div(2)));
  }
}
