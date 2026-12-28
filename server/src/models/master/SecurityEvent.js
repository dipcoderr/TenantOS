import mongoose from 'mongoose';

const securityEventSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'],
      default: 'info',
    },
    targetSubdomain: { type: String, default: '' },
    tokenSubdomain: { type: String, default: '' },
    actorEmail: { type: String, default: '' },
    ip: { type: String, default: '' },
    path: { type: String, default: '' },
    method: { type: String, default: '' },
    reason: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export function getSecurityEventModel(masterConn) {
  return (
    masterConn.models.SecurityEvent ||
    masterConn.model('SecurityEvent', securityEventSchema)
  );
}
