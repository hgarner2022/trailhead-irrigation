-- Data only. A Season Pass visit was made with no length, so a booked 90 or 120 minute turn-on was read as the kind's 60 minutes
-- and the next visit could be offered on top of it. Every visit with no length takes the minutes of the service its own line names.
-- A length somebody set is left alone; a visit whose line names no service keeps none (readers still fall back to the kind).
UPDATE "visit" v SET "duration_minutes" = found.minutes
FROM (
  SELECT l."visit_id", max(sv."slot_minutes") AS minutes
  FROM "line_item" l JOIN "service" sv ON sv."id" = l."service_id"
  WHERE l."visit_id" IS NOT NULL AND l."cancelled_at" IS NULL
  GROUP BY l."visit_id"
) found
WHERE v."id" = found."visit_id" AND v."duration_minutes" IS NULL;
