const db = require('../db');

async function createAudit(actorId, action, targetType = null, targetId = null, meta = null) {
  const [row] = await db('audits').insert({
    actor_id: actorId,
    action,
    target_type: targetType,
    target_id: targetId,
    meta: meta ? JSON.stringify(meta) : null
  }).returning('*');
  return row;
}

module.exports = { createAudit };