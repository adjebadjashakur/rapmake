import { getPool } from "./client";

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    company VARCHAR(255),
    service VARCHAR(255),
    position VARCHAR(100),
    supervisor VARCHAR(255),
    start_date VARCHAR(10),
    end_date VARCHAR(10),
    subject VARCHAR(255),
    project VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_date VARCHAR(10) NOT NULL,
    start_time VARCHAR(5),
    end_time VARCHAR(5),
    key_update TEXT,
    summary TEXT,
    tasks JSONB DEFAULT '[]' NOT NULL,
    technologies JSONB DEFAULT '[]' NOT NULL,
    difficulties TEXT,
    solutions TEXT,
    tomorrow_plan TEXT,
    needs_help BOOLEAN DEFAULT FALSE NOT NULL,
    help_details TEXT,
    comments TEXT,
    status VARCHAR(20) DEFAULT 'brouillon' NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS attachments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_type VARCHAR(100) NOT NULL,
    file_size INTEGER NOT NULL,
    file_path VARCHAR(500) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS reports_date_idx ON reports(report_date);
CREATE INDEX IF NOT EXISTS reports_status_idx ON reports(status);
CREATE INDEX IF NOT EXISTS attachments_report_idx ON attachments(report_id);

INSERT INTO profiles (first_name, last_name, email, phone, company, service, position, supervisor, start_date, end_date, subject, project)
SELECT '', '', '', '', '', '', '', '', '', '', '', ''
WHERE NOT EXISTS (SELECT 1 FROM profiles LIMIT 1);
`;

let ensured: Promise<void> | null = null;

export async function ensureSchema(): Promise<void> {
  if (!ensured) {
    ensured = getPool()
      .query(SCHEMA_SQL)
      .then(() => undefined)
      .catch((error) => {
        // Allow retry on next call if DB was temporarily unavailable.
        ensured = null;
        throw error;
      });
  }
  return ensured;
}
