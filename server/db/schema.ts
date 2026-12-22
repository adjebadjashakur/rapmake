import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import type { PdfSettings } from "../utils/pdfTheme";

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 50 }),
  company: varchar("company", { length: 255 }),
  service: varchar("service", { length: 255 }),
  position: varchar("position", { length: 100 }),
  supervisor: varchar("supervisor", { length: 255 }),
  startDate: varchar("start_date", { length: 10 }),
  endDate: varchar("end_date", { length: 10 }),
  subject: varchar("subject", { length: 255 }),
  project: varchar("project", { length: 255 }),
  school: varchar("school", { length: 255 }),
  diploma: varchar("diploma", { length: 255 }),
  pedagogicalTutor: varchar("pedagogical_tutor", { length: 255 }),
  weeklyHours: integer("weekly_hours"),
  targetHours: integer("target_hours"),
  remotePolicy: text("remote_policy"),
  companyLogo: varchar("company_logo", { length: 500 }),
  schoolLogo: varchar("school_logo", { length: 500 }),
  pdfSettings: jsonb("pdf_settings").$type<PdfSettings>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportDate: varchar("report_date", { length: 10 }).notNull(),
    startTime: varchar("start_time", { length: 5 }),
    endTime: varchar("end_time", { length: 5 }),
    keyUpdate: text("key_update"),
    summary: text("summary"),
    tasks: jsonb("tasks").$type<string[]>().default([]).notNull(),
    technologies: jsonb("technologies").$type<string[]>().default([]).notNull(),
    difficulties: text("difficulties"),
    solutions: text("solutions"),
    tomorrowPlan: text("tomorrow_plan"),
    needsHelp: boolean("needs_help").default(false).notNull(),
    helpDetails: text("help_details"),
    comments: text("comments"),
    status: varchar("status", { length: 20 }).default("brouillon").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("reports_date_unique").on(table.reportDate),
    index("reports_status_idx").on(table.status),
  ],
);

export const reportTemplates = pgTable("report_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull(),
  tasks: jsonb("tasks").$type<string[]>().default([]).notNull(),
  technologies: jsonb("technologies").$type<string[]>().default([]).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const attachments = pgTable(
  "attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportId: uuid("report_id")
      .references(() => reports.id, { onDelete: "cascade" })
      .notNull(),
    fileName: varchar("file_name", { length: 255 }).notNull(),
    fileType: varchar("file_type", { length: 100 }).notNull(),
    fileSize: integer("file_size").notNull(),
    filePath: varchar("file_path", { length: 500 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("attachments_report_idx").on(table.reportId)],
);

export const stageDocuments = pgTable(
  "stage_documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 255 }).notNull(),
    category: varchar("category", { length: 30 }).default("autre").notNull(),
    status: varchar("status", { length: 20 }).default("a_faire").notNull(),
    dueDate: varchar("due_date", { length: 10 }),
    notes: text("notes"),
    fileName: varchar("file_name", { length: 255 }),
    fileType: varchar("file_type", { length: 100 }),
    fileSize: integer("file_size"),
    filePath: varchar("file_path", { length: 500 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("stage_documents_due_idx").on(table.dueDate),
    index("stage_documents_status_idx").on(table.status),
  ],
);

export const stageMilestones = pgTable(
  "stage_milestones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    dueDate: varchar("due_date", { length: 10 }),
    status: varchar("status", { length: 20 }).default("a_faire").notNull(),
    progress: integer("progress").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("stage_milestones_due_idx").on(table.dueDate)],
);

export const stageDays = pgTable(
  "stage_days",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    dayDate: varchar("day_date", { length: 10 }).notNull(),
    kind: varchar("kind", { length: 20 }).notNull(),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [uniqueIndex("stage_days_date_unique").on(table.dayDate)],
);

export const profilesRelations = relations(profiles, ({ many }) => ({
  // Single profile for now
}));

export const reportsRelations = relations(reports, ({ many }) => ({
  attachments: many(attachments),
}));

export const attachmentsRelations = relations(attachments, ({ one }) => ({
  report: one(reports, {
    fields: [attachments.reportId],
    references: [reports.id],
  }),
}));

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type Report = typeof reports.$inferSelect;
export type NewReport = typeof reports.$inferInsert;
export type Attachment = typeof attachments.$inferSelect;
export type NewAttachment = typeof attachments.$inferInsert;
export type ReportTemplateRow = typeof reportTemplates.$inferSelect;
export type NewReportTemplateRow = typeof reportTemplates.$inferInsert;
export type StageDocument = typeof stageDocuments.$inferSelect;
export type NewStageDocument = typeof stageDocuments.$inferInsert;
export type StageMilestone = typeof stageMilestones.$inferSelect;
export type NewStageMilestone = typeof stageMilestones.$inferInsert;
export type StageDay = typeof stageDays.$inferSelect;
export type NewStageDay = typeof stageDays.$inferInsert;
