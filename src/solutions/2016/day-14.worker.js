/*
 * Worker script for generating MD5 hashes. The worker expects each message to contain an object
 * argument with the following properties:
 *
 * - `startIndex: number` - the starting index for this batch
 * - `batchSize: number` - the number of hashes to generate in this batch
 *
 * When its work is complete, it should post a message back to the parent port consisting of an
 * array of the string hashes it generated.
 */
const { parentPort, workerData } = require('worker_threads');
const crypto = require('crypto');

const { salt, stretch } = workerData;

parentPort.on('message', ({ startIndex, batchSize }) => {
  const batchResults = new Array(batchSize);

  for (let i = 0; i < batchSize; i++) {
    let hash = `${salt}${startIndex + i}`;

    for (let i = 0; i < stretch; i++) {
      hash = crypto.hash('md5', hash);
    }

    batchResults[i] = hash;
  }

  parentPort.postMessage(batchResults);
});
