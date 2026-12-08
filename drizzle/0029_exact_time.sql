CREATE TABLE "slot_hold" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"person_id" text NOT NULL,
	"day" date NOT NULL,
	"start_time" text NOT NULL,
	"minutes" integer NOT NULL,
	"holder" text NOT NULL,
	"booking_key" text NOT NULL,
	"kind" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "visit" ADD COLUMN "start_chosen_by" text;--> statement-breakpoint
ALTER TABLE "visit" ADD COLUMN "start_chosen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "slot_hold" ADD CONSTRAINT "slot_hold_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "slot_hold" ADD CONSTRAINT "slot_hold_person_id_person_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."person"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "slot_hold_slot_unique" ON "slot_hold" USING btree ("organization_id","person_id","day","start_time");--> statement-breakpoint
CREATE INDEX "slot_hold_holder_idx" ON "slot_hold" USING btree ("organization_id","holder","booking_key");