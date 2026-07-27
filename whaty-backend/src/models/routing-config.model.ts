import { Schema, model, Types } from 'mongoose';

export const ROUTING_STRATEGIES = ['round_robin', 'least_busy'] as const;
export type RoutingStrategy = (typeof ROUTING_STRATEGIES)[number];

export interface RoutingConfigDoc {
  orgId: Types.ObjectId;
  /** When true, brand-new conversations are auto-assigned to an agent in the pool. */
  enabled: boolean;
  strategy: RoutingStrategy;
  /** The pool of agents eligible for auto-assignment (empty → all active agents). */
  agentIds: Types.ObjectId[];
  /** Cursor used by the round-robin strategy. */
  cursor: number;
  createdAt: Date;
  updatedAt: Date;
}

const routingConfigSchema = new Schema<RoutingConfigDoc>(
  {
    orgId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, unique: true },
    enabled: { type: Boolean, default: false },
    strategy: { type: String, enum: ROUTING_STRATEGIES, default: 'round_robin' },
    agentIds: { type: [Schema.Types.ObjectId], ref: 'User', default: [] },
    cursor: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const RoutingConfig = model('RoutingConfig', routingConfigSchema);
