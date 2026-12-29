ALTER TABLE "time_off" ADD COLUMN "status" text DEFAULT 'approved' NOT NULL;--> statement-breakpoint
ALTER TABLE "time_off" ADD COLUMN "request_id" text;--> statement-breakpoint
ALTER TABLE "time_off" ADD COLUMN "decided_by" text;--> statement-breakpoint
ALTER TABLE "time_off" ADD COLUMN "decided_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "time_off" ADD COLUMN "decline_note" text;