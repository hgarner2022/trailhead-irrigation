ALTER TABLE "quote" ADD COLUMN "deposit_amount" integer;--> statement-breakpoint
ALTER TABLE "quote" ADD COLUMN "deposit_percent" double precision;--> statement-breakpoint
ALTER TABLE "quote" ADD COLUMN "deposit_payment_id" text;--> statement-breakpoint
ALTER TABLE "quote" ADD COLUMN "stripe_checkout_session_id" text;--> statement-breakpoint
ALTER TABLE "quote" ADD COLUMN "stripe_payment_intent_id" text;