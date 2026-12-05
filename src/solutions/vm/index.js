const { EventEmitter } = require('events');
const DefaultParser = require('./parser.default');

const Event = Object.freeze({
  BLOCKED: 'blocked',
  OUTPUT: 'output',
  POSTOP: 'postop',
  POSTSTEP: 'poststep',
  PREOP: 'preop',
  PRESTEP: 'prestep',
  TERMINATED: 'terminated',
  UNBLOCKED: 'unblocked',
});
const IpIncrement = Object.freeze({
  NEVER: 'never',
  UNCHANGED: 'unchanged',
  ALWAYS: 'always',
});
const State = Object.freeze({
  READY: 'ready',
  RUNNING: 'running',
  BLOCKED: 'blocked',
  TERMINATED: 'terminated',
});
const IP_INCREMENT_VALUES = new Set(Object.values(IpIncrement));

/**
 * A class for virtual machines. See [README.md](README.md) for details.
 */
class Vm extends EventEmitter {
  /**
   * @returns {Object} - an enum-like object representing the possible VM event names
   */
  static get Event() {
    return Event;
  }

  /**
   * @returns {Object} - an enum-like object representing the possible IP increment modes
   */
  static get IpIncrement() {
    return IpIncrement;
  }

  /**
   * @returns {Object} - an enum-like object representing the possible VM states
   */
  static get State() {
    return State;
  }

  #options;
  #ip;
  #registers;
  #program;
  #input;
  #output;
  #state;
  #error;
  #patches;
  #zero;

  /**
   * Creates a new `Vm`.
   *
   * @param {Object} options - the options for the VM
   */
  constructor(options) {
    super();
    this.#options = {
      bigint: false,
      bindIp: undefined,
      ipIncrement: IpIncrement.UNCHANGED,
      parser: new DefaultParser(),
      registerNames: undefined,
      throwUnheardErrors: true,
      ...options,
    };

    if (!IP_INCREMENT_VALUES.has(this.#options.ipIncrement)) {
      throw new Error(`Invalid ipIncrement option value: ${this.#options.ipIncrement}`);
    }

    this.#ip = 0;
    this.#registers = new Map();
    this.#zero = this.#options.bigint ? 0n : 0;

    if (this.#options.bindIp !== undefined) {
      if (this.#options.bigint) {
        throw new Error('Cannot bind IP to a register in bigint mode');
      }
    }

    this.#options.registerNames?.forEach(name => {
      this.#registers.set(name, this.#zero);
    });
    this.#input = [];
    this.#output = [];
    this.#state = State.READY;
    this.#error = null;
    this.#patches = new Map();
  }

  /**
   * Loads the given source program. The source can be any value that can be parsed by the `Vm`'s
   * parser. Successfully loading a program will also cause the `Vm` to reset.
   *
   * @param {any} source - the program to load
   * @throws {Error} - if the program failed to parse
   */
  load(source) {
    this.#program = this.#options.parser.parse(source, this.#options.bigint);
    this.reset();
  }

  /**
   * Returns the VM state, which is one of the following:
   *
   * - `Vm.State.READY`: The VM is ready to execute instructions.
   * - `Vm.State.RUNNING`: The VM is currently executing.
   * - `Vm.State.BLOCKED`: The VM is blocked on input.
   * - `Vm.State.TERMINATED`: The VM has terminated.
   *
   * An enum-like object representing these states is available at `Vm.State`.
   *
   * @returns {string} - the current state
   */
  get state() {
    return this.#state;
  }

  /**
   * @returns {Error|null} - the `Error` that caused the `Vm` to terminate; or `null` if the `Vm`
   * has not terminated or terminated normally
   */
  get error() {
    return this.#error;
  }

  /**
   * @returns {Parser} - the `Parser` instance
   */
  get parser() {
    return this.#options.parser;
  }

  /**
   * @returns {Program|undefined} - the `Program` instance, or `undefined` if none is loaded
   */
  get program() {
    return this.#program;
  }

  /**
   * @returns {number} - the current value of the instruction pointer register
   */
  get ip() {
    return this.#ip;
  }

  /**
   * @param {number} ip - the new value of the instruction pointer register
   * @throws {TypeError} - if `offset` is not an integer
   */
  set ip(ip) {
    if (!Number.isInteger(ip)) {
      throw new TypeError('Not an integer: ' + ip);
    }

    this.#ip = ip;

    if (this.#options.bindIp !== undefined) {
      this.setRegister(this.#options.bindIp, ip);
    }
  }

  /**
   * Checks for the presence of the named register.
   *
   * @param {string} name - the register to check for
   * @returns {boolean} - whether the register exists
   */
  hasRegister(name) {
    return this.#registers.has(name);
  }

  /**
   * Returns the value of the named register.
   *
   * @param {string} name - the name of the register
   * @returns {number|bigint} - the register's value
   * @throws {Error} - if there's no register with that name
   */
  getRegister(name) {
    const value = this.#registers.get(name);

    if (value === undefined) {
      if (this.#options.registerNames === undefined) {
        this.#registers.set(name, this.#zero);
        return this.#zero;
      }

      throw new Error(`Register does not exist: ${name}`);
    }

    return value;
  }

  /**
   * Sets the value of the named register.
   *
   * @param {string} name - the name of the register
   * @param {number|bigint} value - the value to set
   * @throws {Error} - if there's no register with that name
   * @throws {Error} - if `value` is not an integer
   */
  setRegister(name, value) {
    this.getRegister(name); // assert that the register exists
    value = this.#coerceValue(value);
    this.#registers.set(name, value);

    if (name === this.#options.bindIp) {
      this.#ip = value;
    }
  }

  /**
   * Adds the given value to the current value of the named register.
   *
   * @param {string} name - the name of the register
   * @param {number|bigint} value - the value to add
   * @throws {Error} - if there's no register with that name
   * @throws {Error} - if `value` is not an integer
   */
  addRegister(name, value) {
    const oldValue = this.getRegister(name);
    this.#registers.set(name, oldValue + this.#coerceValue(value));
  }

  /**
   * Returns a plain object containing the current state of the registers (including the
   * instruction pointer).
   *
   * @returns {Object} - the registers state
   */
  exportRegisters() {
    return Object.fromEntries(this.#registers);
  }

  /**
   * A convenience method that accepts an argument value and returns the value itself if it's a
   * number, or the value of the named register if it's a string.
   *
   * @param {number|string} arg - the argument to evaluate
   * @returns {number} - the corresponding value
   */
  eval(arg) {
    const argType = typeof arg;

    if (argType === 'number' || argType === 'bigint') {
      return arg;
    }

    return this.getRegister(arg);
  }

  /**
   * Enqueues an input value to be consumed by the program. If the `Vm` is blocked, invoking this
   * will unblock it.
   *
   * @param {number|bigint} value - the value to enqueue
   * @throws {TypeError} - if the value is not an integer
   */
  enqueueInput(value) {
    if (this.#state === State.TERMINATED) {
      throw new Error('Program already terminated');
    }

    this.#input.push(this.#coerceValue(value));
    const unblocked = this.#state === State.BLOCKED;
    this.#state = State.READY;

    if (unblocked) {
      this.emit(Event.UNBLOCKED);
    }
  }

  /**
   * Reads an input value from the input queue. If there is no input available, the `Vm` will
   * block.
   *
   * @returns {number|bigint|undefined} - the input value, or `undefined` if we've blocked
   * @throws {Error} - if the program is terminated or we're already blocked on input
   */
  readInput() {
    if (this.#state === State.TERMINATED) {
      throw new Error('Program already terminated');
    }

    if (this.#state === State.BLOCKED) {
      throw new Error('VM is blocked on input');
    }

    if (this.#input.length) {
      return this.#input.shift();
    } else {
      this.#state = State.BLOCKED;
      this.emit(Event.BLOCKED);
    }
  }

  /**
   * Causes the VM to emit an `output` event with the given value.
   *
   * @param {number|bigint} value - the value to output
   * @throws {Error} - if program is terminated or blocked on input
   * @throws {TypeError} - if `value` is not an integer
   */
  output(value) {
    if (this.#state === State.TERMINATED) {
      throw new Error('Program already terminated');
    }

    if (this.#state === State.BLOCKED) {
      throw new Error('VM is blocked on input');
    }

    this.emit(Event.OUTPUT, this.#coerceValue(value));
    this.#output.push(value);
  }

  /**
   * @returns {number} - the number of entries in the output queue
   */
  get outputLength() {
    return this.#output.length;
  }

  /**
   * @returns {number[]|bigint[]} - a copy of the output array (the output is not dequeued)
   */
  cloneOutput() {
    return [ ...this.#output ];
  }

  /**
   * @returns {number|bigint} - the next dequeued output value
   */
  dequeueOutput() {
    return this.#output.shift();
  }

  /**
   * @returns {number[]|bigint[]} - a copy of the output array (which is now dequeued)
   */
  dequeueAllOutput() {
    const output = this.#output;
    this.#output = [];
    return output;
  }

  /**
   * Advances execution by one instruction.
   *
   * @throws {Error} - if `Vm.state` is `Vm.State.TERMINATED` or `Vm.State.BLOCKED`
   */
  step() {
    this.#assertCanRun();
    this.#state = State.RUNNING;
    this.#step();

    if (this.#state === State.RUNNING) {
      this.#state = State.READY;
    }
  }

  /**
   * Executes instructions until the `Vm` blocks on input or terminates.
   */
  run() {
    this.#assertCanRun();
    this.#state = State.RUNNING;

    do {
      this.#step();
    } while(this.#state === State.RUNNING);
  }

  /**
   * Halts execution of the `Vm` while it's running, without terminating it. Execution may be
   * resumed by invoking `step()` or `run()`.
   */
  halt() {
    if (this.#state !== State.RUNNING) {
      throw new Error('Can\'t halt when not running');
    }

    this.#state = State.READY;
  }

  /**
   * Causes the `Vm` to stop running.
   *
   * @param {Error} [error] - the `Error` to report, if any
   */
  terminate(error) {
    this.#state = State.TERMINATED;
    this.#error = error ?? null;
    this.emit(Event.TERMINATED, error);

    if (error && this.#options.throwUnheardErrors && !this.listenerCount(Event.TERMINATED)) {
      throw error;
    }
  }

  /**
   * Replaces an instruction with a function. When the instruction pointer reaches the given
   * offset, the given function will be executed instead of the instruction.
   *
   * @param {number} offset - the offset to patch
   * @param {Function} fn - the patch function
   */
  patch(offset, fn) {
    this.#patches.set(offset, fn);
  }

  /**
   * Resets the `Vm`. This does the following:
   *
   * - Sets the instruction pointer to `0`.
   * - Sets all registers to `0`.
   * - Clears the input and output queues.
   * - Sets the state to `'ready'`.
   * - Clears the value of the `error` property.
   *
   * All other state remains as-is.
   */
  reset() {
    this.#registers.clear();
    this.#options.registerNames?.forEach(name => {
      this.#registers.set(name, this.#zero);
    });
    this.#ip = 0;
    this.#input = [];
    this.#output = [];
    this.#state = State.READY;
    this.#error = null;
  }

  /**
   * Asserts that the given value is an integer, and coercing it to a number or bigint as
   * appropriate.
   *
   * @param {number|bigint} value - the value to test
   * @returns {number|bigint} - the value, possibly converted to a `bigint`
   * @throws {TypeError} - if `value` is not an integer
   */
  #coerceValue(value) {
    const valueType = typeof value;

    if (valueType === 'bigint' || Number.isInteger(value)) {
      return this.#options.bigint ? BigInt(value) : Number(value);
    }

    throw new TypeError(`Not an integer: ${value}`);
  }

  /**
   * Performs a single execution step. Unlike `step()`, this method performs no state checking
   * first.
   */
  #step() {
    this.emit(Event.PRESTEP);
    const ip = this.ip;

    if (ip < 0 || ip >= this.#program.length) {
      this.terminate();
      return;
    }

    try {
      // Has this instruction been patched?
      const patch = this.#patches.get(ip);

      if (patch) {
        patch(this);
      } else {
        this.emit(Event.PREOP);
        this.#program.execute(this, ip);
        this.emit(Event.POSTOP);
      }

      // Determine whether we should increment the instruction pointer.
      if (this.#state === State.RUNNING && this.#options.ipIncrement !== IpIncrement.NEVER) {
        if (this.#options.ipIncrement === IpIncrement.ALWAYS || this.ip === ip) {
          this.ip++;
        }
      }

      this.emit(Event.POSTSTEP);
    } catch (error) {
      this.terminate(error);
    }
  }

  /**
   * @throws {Error} - if the `Vm` can't run right now.
   */
  #assertCanRun() {
    if (this.#state === State.TERMINATED) {
      throw new Error('Program has already terminated');
    }

    if (this.#state === State.BLOCKED) {
      throw new Error('VM is blocked on input');
    }

    if (this.#state === State.RUNNING) {
      throw new Error('Program is already running');
    }
  }
}

module.exports = Vm;
