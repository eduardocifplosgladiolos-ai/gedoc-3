import calendar2026 from "../../data/calendars/2026-2027.json";
import centerDefaults from "../../data/center/gladiolos-defaults.json";
import rsaCurriculum from "../../data/curriculum/rsa-0857.json";
import rteCurriculum from "../../data/curriculum/rte-0854.json";
import syncedDb from "../../data/curriculum/db.json";
import type { CalendarConfig, CenterDefaults, CurriculumModule } from "./types";

const PILOT: CurriculumModule[] = [
  rsaCurriculum as CurriculumModule,
  rteCurriculum as CurriculumModule,
];

const PILOT_CODES = new Set(PILOT.map((m) => m.code));
const SYNCED_MODULES = ((syncedDb as { modules?: CurriculumModule[] }).modules || []).filter(
  (m) => !PILOT_CODES.has(m.code)
);

const CURRICULA: CurriculumModule[] = [...PILOT, ...SYNCED_MODULES];

export function getCatalog(): CurriculumModule[] {
  return CURRICULA;
}

export function getCatalogSyncedAt(): string | null {
  return (syncedDb as { syncedAt?: string }).syncedAt || null;
}

export function getCurriculumById(id: string): CurriculumModule | undefined {
  return CURRICULA.find((c) => c.id === id);
}

export function getCalendar(): CalendarConfig {
  return calendar2026 as CalendarConfig;
}

export function getCenterDefaults(): CenterDefaults {
  return centerDefaults as CenterDefaults;
}
