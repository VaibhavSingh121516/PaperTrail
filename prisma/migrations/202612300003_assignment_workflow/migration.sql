BEGIN;
CREATE TYPE "Service" AS ENUM ('POLICE_CERT', 'APOSTILLE', 'FINGERPRINT');
ALTER TABLE "Order" ADD COLUMN "service" "Service", ADD COLUMN "receivedDate" TEXT;

-- Convert current state and saved resume points. Historical events and raw JSON are immutable.
CREATE FUNCTION pg_temp.current_stage(value TEXT) RETURNS TEXT
LANGUAGE SQL IMMUTABLE AS $$
  SELECT CASE value WHEN 'In review' THEN 'Documents checked'
                    WHEN 'Completed' THEN 'Issued'
                    WHEN 'Held' THEN 'On hold'
                    ELSE value END
$$;
UPDATE "Order" SET
  "sourceStatus" = pg_temp.current_stage("sourceStatus"),
  "override" = pg_temp.current_stage("override"),
  "resumeStage" = pg_temp.current_stage("resumeStage"),
  "revision" = "revision" + 1
WHERE "sourceStatus" IN ('In review','Completed','Held')
   OR "override" IN ('In review','Completed','Held')
   OR "resumeStage" IN ('In review','Completed','Held');

-- Retain any historical, unrecognized values for staff review. Enforce canonical values on new writes.
ALTER TABLE "Order"
  ADD CONSTRAINT "order_source_stage" CHECK ("sourceStatus" IN ('Received','Documents checked','Submitted','Issued','Delivered','On hold')) NOT VALID,
  ADD CONSTRAINT "order_override_stage" CHECK ("override" IN ('Received','Documents checked','Submitted','Issued','Delivered','On hold')) NOT VALID,
  ADD CONSTRAINT "order_resume_stage" CHECK ("resumeStage" IN ('Received','Documents checked','Submitted','Issued')) NOT VALID;
COMMIT;
