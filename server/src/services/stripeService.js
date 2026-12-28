import Stripe from 'stripe';
import crypto from 'crypto';
import { env } from '../config/env.js';

let stripeClient = null;

export function isStripeConfigured() {
  return Boolean(env.stripeSecretKey && env.stripeSecretKey.trim().length > 0);
}

export function getStripeClient() {
  if (!isStripeConfigured()) return null;
  if (!stripeClient) {
    stripeClient = new Stripe(env.stripeSecretKey, {
      apiVersion: '2024-12-18.acacia',
    });
  }
  return stripeClient;
}

/**
 * Ensures a tenant has a Stripe customer when Stripe is configured.
 * In local sandbox mode, returns a deterministic synthetic customer ID.
 */
export async function ensureStripeCustomer(tenant) {
  if (tenant.billing?.stripeCustomerId) {
    return tenant.billing.stripeCustomerId;
  }

  const client = getStripeClient();
  if (!client) {
    return `cus_sandbox_${tenant.subdomain}`;
  }

  const customer = await client.customers.create({
    name: tenant.name,
    metadata: {
      tenantId: tenant._id.toString(),
      subdomain: tenant.subdomain,
      dbName: tenant.dbName,
    },
  });

  return customer.id;
}

/**
 * Reports metered API usage to Stripe Billing Meter Events API.
 * Uses an idempotency key per tenant + sync timestamp so cron retries never double-bill.
 */
export async function reportMeteredApiUsage({ tenant, quantity, idempotencyKey }) {
  const client = getStripeClient();
  const eventName = tenant.billing?.stripeMeterEventName || env.stripeMeterEventName;

  if (!client) {
    return {
      mode: 'sandbox-simulated',
      stripeEventId: `evt_sim_${crypto.randomBytes(6).toString('hex')}`,
      customerId: tenant.billing?.stripeCustomerId || `cus_sandbox_${tenant.subdomain}`,
      eventName,
      quantity,
    };
  }

  const customerId = await ensureStripeCustomer(tenant);
  const meterEvent = await client.billing.meterEvents.create(
    {
      event_name: eventName,
      payload: {
        stripe_customer_id: customerId,
        value: String(quantity),
      },
      timestamp: Math.floor(Date.now() / 1000),
      identifier: idempotencyKey,
    },
    { idempotencyKey }
  );

  return {
    mode: 'stripe-live',
    stripeEventId: meterEvent.identifier || idempotencyKey,
    customerId,
    eventName,
    quantity,
  };
}

/**
 * Creates a Stripe Checkout Session for plan upgrades when live keys are configured,
 * or returns a structured sandbox checkout summary for local development.
 */
export async function createPlanCheckoutSession({ tenant, planKey, planConfig, userEmail }) {
  const client = getStripeClient();
  const successUrl = `${env.clientBaseUrl}/billing?checkout=success&plan=${planKey}`;
  const cancelUrl = `${env.clientBaseUrl}/billing?checkout=cancelled`;

  if (!client) {
    return {
      mode: 'sandbox-simulated',
      sessionId: `cs_sim_${crypto.randomBytes(8).toString('hex')}`,
      url: null,
      message: 'Stripe secret key not set; plan update completed in local sandbox mode.',
    };
  }

  const customerId = await ensureStripeCustomer(tenant);
  const session = await client.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    customer_email: customerId ? undefined : userEmail,
    line_items: [
      {
        price_data: {
          currency: 'usd',
          unit_amount: planConfig.monthlyPriceUsd * 100,
          recurring: { interval: 'month' },
          product_data: {
            name: `TenantOS ${planConfig.label} Plan`,
            description: `${planConfig.seatLimit} seats · ${planConfig.apiQuota.toLocaleString()} metered API calls/mo`,
          },
        },
        quantity: 1,
      },
    ],
    metadata: {
      tenantId: tenant._id.toString(),
      subdomain: tenant.subdomain,
      planKey,
    },
    success_url: successUrl,
    cancel_url: cancelUrl,
  });

  return {
    mode: 'stripe-live',
    sessionId: session.id,
    url: session.url,
  };
}

/**
 * Verifies Stripe webhook signatures when STRIPE_WEBHOOK_SECRET is configured.
 */
export function constructStripeWebhookEvent(rawBody, signatureHeader) {
  const client = getStripeClient();
  if (!client || !env.stripeWebhookSecret) {
    throw new Error('Stripe webhook verification is not configured.');
  }
  return client.webhooks.constructEvent(rawBody, signatureHeader, env.stripeWebhookSecret);
}
