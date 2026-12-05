const { add } = require('../math2');

const BUTTON_REGEXP = /\[(.+?)\]/g;

/**
 * # [Advent of Code 2026 Day 5](https://adventofcode.com/2026/day/5)
 *
 * The first step is to match the text on each button with a regular expression, then convert each
 * to a function which performs the action that button represents on a given display value. These
 * functions are stored in an array. It's important to note that the most the current display value
 * can be increased would be by a `[9]` button, which updates the display to `values * 10 + 9`.
 * Therefore, the display will never have more digits than the number of button presses.
 *
 * We set up an array `states` containing the display states we are going to process, which starts
 * at `[ 0 ]`. We also create two `Set`s to keep track of which display values have already been
 * seen so far: one for all seen values, and one for values seen within the first three button
 * presses. Both start out containing only the value `0`. Finally, we create a variable `presses` to
 * keep track of how many button presses have been made.
 *
 * We will walk the solution tree using a breadth-first search: first find all the states reachable
 * with one button press, then two button presses, and so on. Every new state discovered is added to
 * the `seen` `Set` to avoid revisiting the same state multiple times, and the
 * `seenWithinThreePresses` `Set` if we're in the first three passes.
 *
 * Within each iteration of this outer loop, we loop over all the current display states in `states`
 * and for each of those states we apply each button function to generate the next set of states,
 * pruning any branch leading to a state we've already seen or which produces a value greater than
 * `9999`. (This is safe for both parts because we've already established that there can never be
 * more digits than button presses, so the condition of exceeding `9999` can't happen with part one,
 * where we press at most three buttons). When we discover new states, we add them to our `Set`(s)
 * and to an array that represents the states that will be process in the next pass.
 *
 * At the end of a pass, if we discovered any new states during this pass, we replace `states` with
 * that new array. This continues until we have a pass were no new states are discovered. At that
 * point, the answers to both parts can be computed simply by summing all the values in
 * `seenWithinThreePresses` and `seen`, respectively.
 *
 * @param {string} input - the puzzle input
 * @returns {any[]} - the puzzle answers
 */
module.exports = input => {
  const buttons = [ ...input.matchAll(BUTTON_REGEXP) ].map(matchToFn);
  let states = [ 0 ], nextStates;
  const seen = new Set([0]);
  const seenWithinThreePresses = new Set([0]);
  let presses = 0;

  do {
    nextStates = [];
    presses++;
    states.forEach(display => {
      buttons.forEach(button => {
        const value = button(display);

        if (value > 9999 || seen.has(value)) {
          return;
        }

        seen.add(value);
        nextStates.push(value);

        if (presses < 4) {
          seenWithinThreePresses.add(value);
        }
      });
    });
    states = nextStates;
  } while (nextStates.length);

  return [ [ ...seenWithinThreePresses ], [ ...seen ] ].map(add);
};

/**
 * Converts a button `RegExp` match to a function that executes the button's action on a given
 * display value.
 *
 * @param {RegExpMatchArray} match - the `RegExp` match for a button
 * @returns {Function} - a function that performs the described action
 */
const matchToFn = match => {
  const [ , button ] = match;

  if (button === 'oct') {
    return oct;
  }

  if (button === 'bksp') {
    return bksp;
  }

  if (button.startsWith('*')) {
    const factor = parseInt(button.slice(1), 10);
    return value => value * factor;
  }

  if (button.startsWith('/')) {
    const divisor = parseInt(button.slice(1), 10);
    return value => Math.floor(value / divisor);
  }

  if (button.length === 1) {
    const digit = parseInt(button, 10);
    return value => value * 10 + digit;
  }

  const parts = button.split('->');
  return value => parseInt(value.toString(10).replaceAll(...parts), 10);
};

/**
 * Performs the action of the `[oct]` button.
 *
 * @param {number} value - the current display value
 * @returns {number} - the new display value after applying the `[oct]` button's action
 */
const oct = value => parseInt(value.toString(8), 10);

/**
 * Performs the action of the `[bksp]` button.
 *
 * @param {number} value - the current display value
 * @returns {number} - the new display value after applying the `[bksp]` button's action
 */
const bksp = value => Math.floor(value / 10);
