/**
 * BullMQ worker process: processes transferQueue jobs (doTransfer)
 * Implements exponential backoff via job options when adding jobs.
 */
require('dotenv').config();
const { Worker } = require('bullmq');
const { connection } = require('./queues');
const db = require('./db');
const { performTransfer } = require('./services/payments');
const { sendAdminNotification } = require('./services/mailer');

const worker = new Worker('transferQueue', async job => {
  const { transferId } = job.data;
  try {
    await performTransfer(transferId);
    return { ok: true };
  } catch (err) {
    // Notify admins on repeated failure when attempts exhausted
    console.error('Transfer job failed', err);
    if (job.attemptsMade + 1 >= job.opts.attempts) {
      const transfer = await db('transfers').where({ id: transferId }).first();
      const donation = await db('donations').where({ id: transfer.donation_id }).first();
      await sendAdminNotification('Transfer failed permanently', `Transfer ${transferId} failed after retries. Donation ${donation.id}`, `<pre>${JSON.stringify(transfer.response || err, null, 2)}</pre>`).catch(console.error);
    }
    throw err;
  }
}, { connection });

worker.on('completed', job => console.log('Transfer job completed', job.id));
worker.on('failed', (job, err) => console.error('Transfer job failed', job.id, err));
console.log('Worker started');