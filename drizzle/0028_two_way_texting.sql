CREATE TABLE "inbound_message" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"customer_id" text,
	"from_phone" text NOT NULL,
	"body" text NOT NULL,
	"twilio_sid" text NOT NULL,
	"media_count" integer DEFAULT 0 NOT NULL,
	"ambiguous" boolean DEFAULT false NOT NULL,
	"keyword" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	"read_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "message_log" ADD COLUMN "sent_by" text;--> statement-breakpoint
ALTER TABLE "inbound_message" ADD CONSTRAINT "inbound_message_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbound_message" ADD CONSTRAINT "inbound_message_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inbound_message_sid_unique" ON "inbound_message" USING btree ("organization_id","twilio_sid");--> statement-breakpoint
CREATE INDEX "inbound_message_customer_idx" ON "inbound_message" USING btree ("organization_id","customer_id","received_at");--> statement-breakpoint
CREATE INDEX "inbound_message_phone_idx" ON "inbound_message" USING btree ("organization_id","from_phone","received_at");