CREATE TABLE "jev_suggestion" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"run_id" text NOT NULL,
	"question" text NOT NULL,
	"mode" text NOT NULL,
	"model" text NOT NULL,
	"visit_id" text,
	"property_id" text,
	"service_key" text,
	"town" text,
	"answered" boolean NOT NULL,
	"rule_day" date,
	"rule_start" text,
	"rule_person_id" text,
	"rule_added" integer,
	"jev_day" date,
	"jev_start" text,
	"jev_person_id" text,
	"jev_added" integer,
	"ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "jev_suggestion" ADD CONSTRAINT "jev_suggestion_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "jev_suggestion_org_created_idx" ON "jev_suggestion" USING btree ("organization_id","created_at");