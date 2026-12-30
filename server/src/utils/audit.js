import AuditEvent from '../models/AuditEvent.js';

export async function logAudit(req, { action, entityType, entityId = '', summary, meta = {} }) {
  try {
    await AuditEvent.create({
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      summary,
      meta,
      actor: req?.admin?._id || null,
      actorEmail: req?.admin?.email || '',
      ip: req?.ip || req?.socket?.remoteAddress || '',
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to record audit event:', err.message);
  }
}
