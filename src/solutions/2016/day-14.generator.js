const { Worker } = require('worker_threads');
const { availableParallelism } = require('os');
const path = require('path');

const WORKER_PATH = path.resolve(__dirname, 'day-14.worker.js');

/**
 * Node's `crypto.hash()` is a wrapper around OpenSSL. Each invocation results in the input being
 * marshalled across the V8-to-C++ bridge and an OpenSSL context being created, which is
 * computationally much more expensive than the actual hash computation itself.
 *
 * To mitigate this, I parallelize hash computation across multiple worker threads and perform the
 * work in batches. The resulting hashes are cached in this object to be provided on demand.
 * Whenever `next()` is invoked and the requested hash is not yet available in the cache, a hash
 * generation batch is kicked off, and we wait for it to finish before returning the next hash.
 */
class HashGenerator {
  #workers;
  #cache;
  #batchSize;
  #index;

  /**
   * @param {string} salt - the salt value for the hashes
   * @param {number} stretch - the number of times to apply the hash function
   * @param {number} batchSize - the number of hashes each worker should generate in a batch
   */
  constructor(salt, stretch, batchSize) {
    this.#workers = Array.from(
      { length: availableParallelism() },
      () => new Worker(WORKER_PATH, { workerData: { salt, stretch } }),
    );
    this.#cache = [];
    this.#batchSize = batchSize;
    this.#index = -1;
  }

  /**
   * @returns {number} - the index of the hash most recently produced by `next()`
   */
  get index() {
    return this.#index;
  }

  /**
   * @returns {Promise<string>} - the next hash in the sequence
   */
  async next() {
    if (this.#index + 1 >= this.#cache.length) {
      await this.#generate();
    }

    return this.#cache[++this.#index];
  }

  /**
   * Generates a new batch of hashes.
   *
   * @returns {Promise<void>} - resolves when generation is complete
   */
  async #generate() {
    let i = this.#cache.length;
    const tasks = this.#workers.map(worker => {
      const promise = this.#dispatch(worker, i);
      i += this.#batchSize;
      return promise;
    });
    await Promise.all(tasks);
  }

  /**
   * Sends a batch of hashing work to a worker.
   *
   * @param {Worker} worker - the worker thread to send the batch to
   * @param {number} startIndex - the starting index for this batch
   * @returns {Promise<void>} - resolves when the worker has completed the batch
   */
  async #dispatch(worker, startIndex) {
    return new Promise(resolve => {
      worker.once('message', results => {
        for (let i = 0; i < results.length; i++) {
          this.#cache[startIndex + i] = results[i];
        }

        resolve();
      });
      worker.postMessage({ startIndex, batchSize: this.#batchSize });
    });
  }

  /**
   * Destroys all worker threads so that the process can exit cleanly.
   */
  async dispose() {
    await Promise.all(this.#workers.map(worker => worker.terminate()));
  }
}

module.exports = HashGenerator;
