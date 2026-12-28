import { Router } from 'express';
import { getMasterDb } from '../db/masterConnection.js';
import { getTenantModel } from '../models/master/Tenant.js';
import { constructStripeWebhookEvent } from '../services/stripeService.js';

const router = Router();

/**
 * POST /api/webhooks/stripe
 * Uses raw body (mounted before express.json() in app.js) to verify Stripe signatures.
 */
router.post('/stripe', async (req, res) => {
  const sig = req.headers['stripe-signature'];
  if (!sig) {
    return res.status(400).json({ error: 'Missing Stripe-Signature header.', code: 'MISSING_SIGNATURE' });
  }

  let event;
  try {
    event = constructStripeWebhookEvent(req.body, sig);
  } catch (err) {
    return res.status(400).json({ error: err.message, code: 'INVALID_WEBHOOK' });
  }

  const Tenant = getTenantModel(getMasterDb());
  const obj = event.data?.object || {};

  try {
    if (event.type === 'checkout.session.completed' && obj.metadata?.tenantId) {
      const planKey = obj.metadata.planKey;
      await Tenant.findByIdAndUpdate(obj.metadata.tenantId, {
        $set: {
          'billing.stripeCustomerId': obj.customer || '',
          'billing.stripeSubscriptionId': obj.subscription || '',
          'billing.status': 'active',
          ...(planKey ? { 'billing.plan': planKey } : {}),
        },
      });
    } else if (event.type === 'invoice.payment_failed' && obj.customer) {
      await Tenant.findOneAndUpdate(
        { 'billing.stripeCustomerId': obj.customer },
        { $set: { 'billing.status': 'past_due' } }
      );
    } else if (event.type === 'invoice.paid' && obj.customer) {
      await Tenant.findOneAndUpdate(
        { 'billing.stripeCustomerId': obj.customer },
        { $set: { 'billing.status': 'active' } }
      );
    }
  } catch (err) {
    console.error('[StripeWebhook] Failed to process event:', err.message);
    return res.status(500).json({ error: 'Webhook processing error.' });
  }

  return res.json({ received: true, type: event.type });
});

export default router;
