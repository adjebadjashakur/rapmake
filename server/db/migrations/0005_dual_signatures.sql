ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "supervisor_signature_name" varchar(120);--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "supervisor_signature_role" varchar(120);--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "supervisor_signature_image" varchar(500);--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "include_supervisor_signature" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "supervisor_signer_name" varchar(120);--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "supervisor_signer_role" varchar(120);--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "supervisor_signature_date" varchar(10);