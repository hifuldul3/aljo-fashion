# Razorpay setup

This project uses Razorpay Standard Checkout. The server creates every Razorpay order from the ALJO database order amount, verifies the returned payment signature, confirms the Razorpay payment status, and handles captured payment webhooks.

## Required environment variables

Set these in Vercel for the environments where you want online checkout enabled:

- `RAZORPAY_KEY_ID`: Razorpay API key ID. The test key is safe to expose to the browser through checkout; the server reads it from the environment.
- `RAZORPAY_KEY_SECRET`: Razorpay API secret. Keep this server-side and never commit it.
- `RAZORPAY_WEBHOOK_SECRET`: A webhook secret configured for the webhook endpoint. Keep this server-side and never commit it.

Online checkout remains disabled unless all three values are configured. Cash on Delivery continues to work.

## Test the PR preview

1. Use Razorpay Test Mode API keys and set all three variables in Vercel's **Preview** environment only.
2. Redeploy the PR preview after saving the variables. Do not use the Vercel Production redeploy action for this step.
3. In Razorpay Test Mode, configure a webhook to the exact Vercel Preview deployment URL followed by `/api/payments/webhook`.
4. Subscribe to `payment.captured` and `payment.authorized`. Use the same generated webhook secret in Razorpay and as `RAZORPAY_WEBHOOK_SECRET`.
5. If Vercel Deployment Protection blocks Razorpay, add a Deployment Protection Exception for only that exact Preview domain. Remove the exception after testing.
6. Complete a test payment and confirm the order is marked paid only after Razorpay confirms capture.

## Production setup

After test payments pass and the Razorpay account is approved, set Live Mode API keys and a Live Mode webhook secret in Vercel's **Production** environment. Configure the Production webhook at `https://aljo-fashion.vercel.app/api/payments/webhook` for `payment.captured` and `payment.authorized`. Do not place secret values in source control, issues, or chat.
