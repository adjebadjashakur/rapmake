export type ReminderSettings = {
  enabled: boolean;
  time: string;
  weekdays: number[];
};

export const REMINDER_STORAGE_KEY = "rapmake.report-reminders.v1";
const DEFAULT_REMINDER: ReminderSettings = {
  enabled: false,
  time: "17:00",
  weekdays: [1, 2, 3, 4, 5],
};

export function readReminderSettings(): ReminderSettings {
  try {
    const stored = JSON.parse(
      localStorage.getItem(REMINDER_STORAGE_KEY) || "null",
    ) as Partial<ReminderSettings> | null;
    if (!stored) return DEFAULT_REMINDER;
    return {
      enabled: stored.enabled === true,
      time:
        typeof stored.time === "string" && /^\d{2}:\d{2}$/.test(stored.time)
          ? stored.time
          : DEFAULT_REMINDER.time,
      weekdays: Array.isArray(stored.weekdays)
        ? stored.weekdays.filter(
            (day): day is number =>
              Number.isInteger(day) && day >= 1 && day <= 5,
          )
        : DEFAULT_REMINDER.weekdays,
    };
  } catch {
    return DEFAULT_REMINDER;
  }
}

export function writeReminderSettings(settings: ReminderSettings) {
  localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(settings));
}
