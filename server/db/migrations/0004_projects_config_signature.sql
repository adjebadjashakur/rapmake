ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "report_config" jsonb;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "signature_name" varchar(120);--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "signature_role" varchar(120);--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "signature_image" varchar(500);--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(150) NOT NULL,
	"code" varchar(30),
	"description" text,
	"color" varchar(7) DEFAULT '#2563eb' NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "project_id" uuid;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "custom_fields" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "include_signature" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "signer_name" varchar(120);--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "signer_role" varchar(120);--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "signature_date" varchar(10);--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "reports" ADD CONSTRAINT "reports_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;--> statement-breakpoint
DROP INDEX IF EXISTS "reports_date_unique";--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "reports_date_project_unique" ON "reports" USING btree ("report_date","project_id") WHERE "project_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "reports_date_unassigned_unique" ON "reports" USING btree ("report_date") WHERE "project_id" IS NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "reports_project_idx" ON "reports" USING btree ("project_id");
