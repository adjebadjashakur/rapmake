export type ReportTemplate = {
  id: string;
  name: string;
  tasks: string[];
  technologies: string[];
};

const STORAGE_KEY = "rapmake.report-templates.v1";

export function readReportTemplates(): ReportTemplate[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]",
    );
    if (!Array.isArray(stored)) return [];
    return stored.filter(
      (item): item is ReportTemplate =>
        !!item &&
        typeof item.id === "string" &&
        typeof item.name === "string" &&
        Array.isArray(item.tasks) &&
        Array.isArray(item.technologies),
    );
  } catch {
    return [];
  }
}

export function writeReportTemplates(templates: ReportTemplate[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
}
