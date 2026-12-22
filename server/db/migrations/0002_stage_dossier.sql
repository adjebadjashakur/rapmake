CREATE TABLE "stage_days" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day_date" varchar(10) NOT NULL,
	"kind" varchar(20) NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stage_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"category" varchar(30) DEFAULT 'autre' NOT NULL,
	"status" varchar(20) DEFAULT 'a_faire' NOT NULL,
	"due_date" varchar(10),
	"notes" text,
	"file_name" varchar(255),
	"file_type" varchar(100),
	"file_size" integer,
	"file_path" varchar(500),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stage_milestones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(255) NOT NULL,
	"description" text,
	"due_date" varchar(10),
	"status" varchar(20) DEFAULT 'a_faire' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "school" varchar(255);--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "diploma" varchar(255);--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "pedagogical_tutor" varchar(255);--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "weekly_hours" integer;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "target_hours" integer;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "remote_policy" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "company_logo" varchar(500);--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "school_logo" varchar(500);--> statement-breakpoint
CREATE UNIQUE INDEX "stage_days_date_unique" ON "stage_days" USING btree ("day_date");--> statement-breakpoint
CREATE INDEX "stage_documents_due_idx" ON "stage_documents" USING btree ("due_date");--> statement-breakpoint
CREATE INDEX "stage_documents_status_idx" ON "stage_documents" USING btree ("status");--> statement-breakpoint
CREATE INDEX "stage_milestones_due_idx" ON "stage_milestones" USING btree ("due_date");