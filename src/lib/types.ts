export type CourseLevel = "1GS" | "2GS" | "1GM" | "2GM";

export interface CurriculumCe {
  letter: string; // 'a', 'b', ...
  text: string;
}

export interface CurriculumRa {
  number: number; // 1..N
  title: string;
  ces: CurriculumCe[];
}

export interface CurriculumModule {
  id: string;
  family: string; // e.g. 'Sanidad'
  cycleShort: string; // e.g. 'CFGS Prótesis Dentales'
  code: string; // e.g. '0857'
  acronym: string; // e.g. 'RSA'
  name: string;
  cycle: string; // e.g. '2º CFGS TÉCNICO EN PRÓTESIS DENTALES (DUAL)'
  level: CourseLevel;
  defaultWeeklyHours: number;
  defaultCenterHours: number;
  defaultDualHours: number;
  competenceUnit: string;
  competencies: string[];
  objectives: string[];
  ras: CurriculumRa[];
  basicContents: { block: string; items: string[] }[];
  teachingGuidelines?: string[];
}

export interface CalendarBlock {
  id: string;
  label: string;
  dateRange: string;
  weeks: number;
  evaluation: "1ª" | "2ª" | "3ª";
}

export interface LevelCalendar {
  level: CourseLevel;
  label: string;
  feoeRange: string;
  feoeDays: number;
  lossContinuousEvalWeek: string;
  finalEvalDate: string;
  blocks: CalendarBlock[];
}

export interface CalendarConfig {
  schoolYear: string; // '2026-2027'
  centerName: string;
  levels: Record<CourseLevel, LevelCalendar>;
}

export interface CenterDefaults {
  centerName: string;
  editionLabel: string;
  editionDate: string;
  adaptationsText: string[];
  methodologyText: string[];
  extraordinaryText: string[];
  dualAccessTemplate: {
    academicCriteria: string;
    objectiveCriteria: string;
    absencesText: string;
    keyModulesCondition: string;
    lossEvalCondition: string;
    accidentCondition: string;
    clarificationNote: string;
  };
  recoveryText: string[];
  lossContinuousEvalText: string[];
  pdEvaluationText: string[];
  values: { number: number; title: string }[];
  networks: { number: number; title: string }[];
}

export interface EvaluationItem {
  id: string;
  label: string;
  weight: number; // integer %
}

export interface UnitOfWork {
  id: string;
  number: number;
  title: string;
  evaluation: "1ª" | "2ª" | "3ª";
  hours: number;
  weight: number; // integer %
  isDual: boolean;
  examWeight: number; // Prueba objetiva % (preset)
  activitiesWeight: number; // Actividades en el aula % (preset)
  notebookWeight: number; // Cuaderno de prácticas % (preset)
  evaluationItems?: EvaluationItem[]; // Pruebas personalizadas por UT (si existe, sustituye al trío preset)
  procedures: string[];
  concepts: string[];
  teachingActivities: string[];
}

export interface CeAssignment {
  raNumber: number;
  ceLetter: string;
  unitId: string; // points to UnitOfWork.id (either center UT or DUAL UT)
  activityGroup: "AE1" | "AE2" | "DUAL";
}

export interface PdDraft {
  id: string;
  schoolYear: string;
  moduleId: string;
  customCurriculum?: CurriculumModule;
  customCalendar?: CalendarConfig;
  level: CourseLevel;
  weeklyHours: number;
  dualHours: number;
  keyModules: string;
  keyModulesEval: "primera" | "segunda";
  prlUnitLabel: string; // e.g. 'UT 9 / RA8' or 'UT 8 / RA8'
  units: UnitOfWork[];
  ceAssignments: CeAssignment[];
  extracurricular: { t1: string; t2: string; t3: string };
  complementary: { t1: string; t2: string; t3: string };
  spaces: string[];
  materials: string[];
  itEquipment: string[];
  /** Custom edited text per apartado number (1..14) for live PD editing & templates */
  sectionOverrides?: Record<number, string>;
  updatedAt: string;
}

export type SectionScope = "generic" | "module";

export interface PdSectionMeta {
  number: number;
  shortTitle: string;
  title: string;
  scope: SectionScope;
  description: string;
}

export interface PdTemplateFile {
  kind: "gedoc3-template";
  version: 1;
  name: string;
  createdAt: string;
  genericOverrides: Record<number, string>;
  spaces?: string[];
  materials?: string[];
  itEquipment?: string[];
}

export interface RaWeightSummary {
  raNumber: number;
  centerWeight: number;
  dualWeight: number;
  totalWeight: number;
  coveredCes: number;
  totalCes: number;
}

export interface ValidationResult {
  isValid: boolean;
  totalWeight: number;
  centerWeight: number;
  dualWeight: number;
  totalCenterHours: number;
  totalDualHours: number;
  examTotal: number;
  activitiesTotal: number;
  notebookTotal: number;
  instrumentTotals: Record<string, number>;
  totalCes: number;
  coveredCes: number;
  orphanCes: { raNumber: number; ceLetter: string }[];
  duplicateCes: { raNumber: number; ceLetter: string }[];
  unitMismatches: { unitNumber: number; unitWeight: number; aeSum: number }[];
  raSummaries: RaWeightSummary[];
  errors: string[];
  warnings: string[];
}
