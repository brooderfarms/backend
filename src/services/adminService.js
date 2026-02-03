const db = require('../db');
const { sendEmail } = require('./mailer');
const { createAudit } = require('./audit');
const logger = require('../logger');

/**
 * Promote a user to admin.
 * - userIdToPromote: uuid string
 * - actor: object { id, email } performing the promotion
 *
 * Returns the updated user row (selected fields).
 */
async function promoteUser(actor, userIdToPromote) {
  // fetch target user
  const user = await db('users').where({ id: userIdToPromote }).first();
  if (!user) {
    const err = new Error('User not found');
    err.code = 'NOT_FOUND';
    throw err;
  }

  // update role
  await db('users').where({ id: userIdToPromote }).update({ role: 'admin' });
  const updated = await db('users').where({ id: userIdToPromote }).first();

  // create audit entry
  try {
    await createAudit(actor?.id || null, 'promote_user', 'user', userIdToPromote, { promotedBy: actor?.email || null });
  } catch (auditErr) {
    // don't fail promotion on audit error, but log it
    logger.warn('Failed creating audit for promoteUser', { err: auditErr });
  }

  // try emailing the promoted user
  try {
    await sendEmail({
      to: updated.email,
      subject: 'You have been promoted to admin',
      text: `Hello ${updated.name},\n\nYou have been granted the 'admin' role on the platform.\n\n- Team`,
      html: `<p>Hello ${updated.name},</p><p>You have been granted the <strong>admin</strong> role on the platform.</p>`
    });
  } catch (mailErr) {
    logger.warn('Failed to send promotion email', { err: mailErr, user: updated.email });
    // do not throw; promotion already applied
  }

  return { id: updated.id, name: updated.name, email: updated.email, role: updated.role };
}

module.exports = { promoteUser };