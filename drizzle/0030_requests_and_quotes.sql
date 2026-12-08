CREATE TABLE "quote" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"property_id" text NOT NULL,
	"number" text NOT NULL,
	"request_id" text,
	"job_id" text,
	"created_by" text NOT NULL,
	"service_name" text NOT NULL,
	"words" text,
	"lines" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"amount" integer DEFAULT 0 NOT NULL,
	"tax" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"created_on" date NOT NULL,
	"sent_on" date,
	"sent_via" text,
	"decided_on" date,
	"outcome" text,
	"decided_by" text,
	"replaced_by_quote_id" text,
	"replaces_quote_id" text,
	"archived_at" timestamp with time zone,
	"archive_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "request" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"first_name" text NOT NULL,
	"last_name" text,
	"phone" text,
	"email" text,
	"contact" text DEFAULT 'both' NOT NULL,
	"street" text,
	"town" text,
	"zip" text,
	"service_key" text,
	"service_name" text,
	"words" text,
	"source" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"seen_at" timestamp with time zone,
	"archived_at" timestamp with time zone,
	"archive_reason" text,
	"became_job_id" text,
	"became_quote_id" text,
	"customer_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "request_photo" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"request_id" text NOT NULL,
	"blob_key" text NOT NULL,
	"content_type" text NOT NULL,
	"bytes" integer NOT NULL,
	"added_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "job" ADD COLUMN "quote_id" text;--> statement-breakpoint
ALTER TABLE "quote" ADD CONSTRAINT "quote_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote" ADD CONSTRAINT "quote_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote" ADD CONSTRAINT "quote_property_id_property_id_fk" FOREIGN KEY ("property_id") REFERENCES "public"."property"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "request" ADD CONSTRAINT "request_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "request_photo" ADD CONSTRAINT "request_photo_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "request_photo" ADD CONSTRAINT "request_photo_request_id_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."request"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "quote_org_number_unique" ON "quote" USING btree ("organization_id","number");--> statement-breakpoint
CREATE INDEX "quote_org_customer_idx" ON "quote" USING btree ("organization_id","customer_id");--> statement-breakpoint
CREATE INDEX "quote_request_idx" ON "quote" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "request_org_received_idx" ON "request" USING btree ("organization_id","received_at");--> statement-breakpoint
CREATE INDEX "request_photo_request_idx" ON "request_photo" USING btree ("organization_id","request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "request_photo_blob_key_unique" ON "request_photo" USING btree ("blob_key");