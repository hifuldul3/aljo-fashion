# Razorpay setup

This project uses Razorpay Standard Checkout. The server creates every Razorpay order from the ALJO database order amount, verifies the returned payment signature, confirms the Razorpay payment status, and handles captured payment webhooks.

## Required environment variables

Set these in Vercel for the environments where you want online checkout enabled:

- `RAZORPAY_KEY_ID`: Razorpay API key ID. The test key is safe to expose to the browser through checkout; the server reads it from the environment.
- `RAZORPAY_KEY_SECRET`: Razorpay API secret. Keep this server-side and never commit it.
- `RAZORPAY_WEBHOOK_SECRET`: A webhook secret configured for the webhook endpoint. Keep this server-side and never commit it.

Online checkout remains disabled unless all three values are configured. Cash on Delivery continues to work.

## Razorpay Dashboard

1. Start with Razorpay Test Mode keys and complete a test payment.
2. Add a webhook with URL `https://aljo-fashion.vercel.app/api/payments/webhook`.
3. Subscribe to `payment.captured` and `payment.authorized` events.
4. Enter the webhook secret in Vercel as `RAZORPAY_WEBHOOK_SECRET`.
5. Enable automatic payment capture in Razorpay Dashboard when available; the server also attempts capture for authorized payments.

After successful test payments and account approval, replace the test API key ID and secret with Live Mode values in Vercel and verify live-mode webhook delivery. Do not place secret values in source control, issues, or chat.
