ALTER TABLE "service" ADD COLUMN "price_unit" text DEFAULT 'fixed' NOT NULL;--> statement-breakpoint
-- Sprinkler repair is charged by the hour (the owner: "$145 an hour, plus parts"); every other service keeps its fixed price.
UPDATE "service" SET "price_unit" = 'hour' WHERE "kind" = 'repair';
