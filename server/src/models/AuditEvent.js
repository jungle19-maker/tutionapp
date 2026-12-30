import mongoose from 'mongoose';

const auditEventSchema = new mongoose.Schema(
  {
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, default: '' },
    summary: { type: String, required: true, maxlength: 500 },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
    actorEmail: { type: String, default: '' },
    ip: { type: String, default: '' },
  },
  { timestamps: true }
);

auditEventSchema.index({ createdAt: -1 });

export default mongoose.model('AuditEvent', auditEventSchema);
