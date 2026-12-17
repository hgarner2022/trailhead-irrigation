ALTER TABLE "customer" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "do_not_service_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "do_not_service_reason" text;--> statement-breakpoint
ALTER TABLE "customer" ADD COLUMN "contact_by" text;