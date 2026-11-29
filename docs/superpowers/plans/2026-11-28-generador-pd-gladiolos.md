# Generador de Programaciones Didácticas (CIFP Los Gladiolos) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a minimalist, login-free Next.js web application that lets teachers at CIFP Los Gladiolos create or update official `PC.01-POC.02 F1` Programaciones Didácticas from a previous PD (PDF/DOCX) or official TodoFP/BOE curriculum, with live 100% traceability validation and official `.docx` export.

**Architecture:** Three-layer separation — (1) static JSON Center/Calendar config + official base `.docx` template with 3 inline header logos in Arial, (2) normative Curriculum JSONs (RSA & RTE preloaded + PDF/text TodoFP/BOE importer), and (3) a minimal 4-step React wizard backed by `localStorage`/JSON persistence and Next.js API routes for PDF/DOCX parsing and OpenXML `.docx` generation. Works identically in local dev (`npm run dev`) and deployed on Vercel.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, `jszip`, `fast-xml-parser` (or clean XML helpers), `pdf-parse` (or `unpdf`), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-generador-pd-gladiolos-design.md`

## Global Constraints
- Project root: `C:\Users\emart\.gemini\antigravity\scratch\generador-pd-gladiolos`.
- Zero authentication, zero database: `localStorage` autosave + `.json` draft export/import only.
- Official template fidelity: `PC.01-POC.02 F1`, 100% **Arial** font in generated text, 3 centered `wp:inline` header logos (`hexágono`, `CIFP Los Gladiolos`, `Gobierno de Canarias`) preserved intact.
- Minimalist UI: fewest possible options, Spanish UI copy, WCAG AA contrast, responsive desktop + mobile, zero generic AI-slop aesthetics.
- Dual deployment: runs locally (`npm run dev`) and builds cleanly for Vercel (`npm run build`).
- Pilot scope v1: standard UT-based modules (`RSA` MEC 0857, `RTE` MEC 0854, plus generic TodoFP/BOE import); PIB/ABR deferred to v2.

## Review Focus
1. **Corrupt, scanned, or non-template PDF/DOCX uploaded as previous PD:** Must return a clear Spanish error message without crashing the app, leaving the current draft intact.
2. **Rounding/sum drift in percentages (e.g., UT 7 split across blocks summing 102% or internal AE sum ≠ UT weight):** Validator must flag exact delta and disable/warn on export until resolved or acknowledged.
3. **CE assigned to both a center UT and DUAL (duplicate) or left unassigned (orphan):** Validator must surface exact `RAx CE y)` list in real time.
4. **Module with variable number of UTs (e.g. 5 to 12 UTs) or 0% DUAL:** DOCX generator must dynamically build the UT fichas, Cuadro Resumen, and `RA/UT/AE` table columns without hardcoded 9/10-UT assumptions.
5. **Corrupt or schema-mismatched `.json` draft / `localStorage` payload:** App must gracefully fall back to a clean state and notify the user instead of white-screening.

---

## File Structure

- `package.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.ts` — Next.js + TypeScript + Tailwind + Vitest setup.
- `templates/PC01-POC02-F1-base.docx` — Clean base official template with 3 inline header logos and Arial styles.
- `data/calendars/2026-2027.json` — Official 2026–2027 school calendar for 1º and 2º GM/GS.
- `data/center/gladiolos-defaults.json` — Reusable generic sections (Ap. 4, 5, 6.1, 6.2, 6.3, 7, 12, 13).
- `data/curriculum/rsa-0857.json` & `data/curriculum/rte-0854.json` — Preloaded normative curricula for pilot modules.
- `src/lib/types.ts` — Shared TypeScript interfaces for drafts, curricula, calendars, and validation.
- `src/lib/validator.ts` — Pure traceability, weight, and calendar-hours validator.
- `src/lib/storage.ts` — `localStorage` autosave + `.json` draft import/export with runtime validation.
- `src/lib/parsers/parse-previous-pd.ts` — Extracts UTs, hours, weights, CEs, and resources from prior `.docx`/`.pdf` PDs.
- `src/lib/parsers/parse-curriculum.ts` — Extracts RAs, CEs, and basic contents from TodoFP/BOE PDF or pasted text.
- `src/lib/docx/generate-pd-docx.ts` — OpenXML generator producing the official `PC.01-POC.02 F1` `.docx`.
- `src/app/api/parse-previous-pd/route.ts` — API route for uploading prior PD.
- `src/app/api/parse-curriculum/route.ts` — API route for uploading/parsing curriculum PDF/text.
- `src/app/api/generate-docx/route.ts` — API route returning the generated `.docx`.
- `src/components/ValidationBar.tsx` — Sticky top bar showing live hours, `100%` weight, and `CEs X/N`.
- `src/components/Step1Start.tsx`, `Step2Units.tsx`, `Step3Traceability.tsx`, `Step4Export.tsx` — The 4 minimalist wizard steps.
- `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css` — App shell and typography/theme tokens.

---

### Task 1: Project Scaffold, Core Types, Base Template, and Pilot Data

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.ts`, `src/app/layout.tsx`, `src/app/globals.css`
- Create: `src/lib/types.ts`
- Create: `data/calendars/2026-2027.json`, `data/center/gladiolos-defaults.json`
- Create: `data/curriculum/rsa-0857.json`, `data/curriculum/rte-0854.json`
- Create: `templates/PC01-POC02-F1-base.docx` (copied from verified `rsa_pd_fixed_hdr.docx`)
- Test: `tests/data-integrity.test.ts`

**Interfaces:**
- Produces: `PdDraft`, `UnitOfWork`, `CeAssignment`, `CurriculumModule`, `CalendarConfig`, `CenterDefaults`, `ValidationResult` in `src/lib/types.ts`; static JSON data loaders `getCatalog()`, `getCalendar(year)`, `getCenterDefaults()` in `src/lib/catalog.ts`.

- [ ] **Step 1: Initialize Next.js + TypeScript + Tailwind + Vitest project and install `jszip` and `unpdf`**
  Run: `npx create-next-app@latest ...` (or manual `package.json` + `npm install`) in `C:\Users\emart\.gemini\antigravity\scratch\generador-pd-gladiolos`.
- [ ] **Step 2: Write `src/lib/types.ts` with all domain interfaces**
- [ ] **Step 3: Populate `data/calendars/2026-2027.json`, `data/center/gladiolos-defaults.json`, `data/curriculum/rsa-0857.json`, `data/curriculum/rte-0854.json`, `templates/PC01-POC02-F1-base.docx`, and `src/lib/catalog.ts`**
- [ ] **Step 4: Write failing/verification test `tests/data-integrity.test.ts`** asserting:
  - `rsa-0857` has 8 RAs and 66 total CEs.
  - `rte-0854` has 8 RAs and 64 total CEs.
  - `2026-2027` calendar defines `1GS` (FEOE `4 mayo – 16 junio 2027`, pérdida eval. continua `26–30 abril 2027`) and `2GS` (FEOE `8 feb – 30 abril 2027`, pérdida eval. continua `17–21 mayo 2027`).
  - `templates/PC01-POC02-F1-base.docx` exists and contains 3 `wp:inline` drawings in `word/header1.xml`.
- [ ] **Step 5: Run `npx vitest run tests/data-integrity.test.ts`** — Expected: PASS.

---

### Task 2: Real-Time Traceability & Calendar Validator

**Files:**
- Create: `src/lib/validator.ts`
- Test: `tests/validator.test.ts`

**Interfaces:**
- Consumes: `PdDraft`, `CurriculumModule`, `CalendarConfig`, `ValidationResult` from `src/lib/types.ts`.
- Produces: `validateDraft(draft: PdDraft, curriculum: CurriculumModule, calendar: CalendarConfig): ValidationResult`, `createPresetDraft(moduleId: 'rsa-0857' | 'rte-0854'): PdDraft`.

- [ ] **Step 1: Write failing tests in `tests/validator.test.ts`** covering:
  - RSA preset (`85%` center + `15%` DUAL, 66/66 CEs, 140h + 83h) → `isValid === true`, `orphanCes.length === 0`, `duplicateCes.length === 0`, `totalWeight === 100`.
  - RTE preset (`85%` center + `15%` DUAL, 64/64 CEs, 110h + 43h) → `isValid === true`.
  - Weight overflow (`102%`) and internal AE mismatch (`hdr 10%` vs `AE 9%`) → flagged in `errors`.
  - Orphan CE and duplicate CE (assigned to both center UT and DUAL) → exact `RAx-CEy` reported.
  - Block hours exceeding real calendar hours → warning emitted without blocking save.
- [ ] **Step 2: Run `npx vitest run tests/validator.test.ts`** — Expected: FAIL.
- [ ] **Step 3: Implement `validateDraft` and `createPresetDraft` in `src/lib/validator.ts`**.
- [ ] **Step 4: Run `npx vitest run tests/validator.test.ts`** — Expected: PASS.

---

### Task 3: Previous PD Importer (DOCX/PDF) & Curriculum Importer (TodoFP/BOE)

**Files:**
- Create: `src/lib/parsers/parse-previous-pd.ts`
- Create: `src/lib/parsers/parse-curriculum.ts`
- Create: `src/app/api/parse-previous-pd/route.ts`
- Create: `src/app/api/parse-curriculum/route.ts`
- Test: `tests/parsers.test.ts`

**Interfaces:**
- Consumes: `PdDraft`, `CurriculumModule` from `src/lib/types.ts`.
- Produces: `parsePreviousPdDocx(buffer: Buffer): Promise<ParsedPreviousPd>`, `parsePreviousPdPdf(buffer: Buffer): Promise<ParsedPreviousPd>`, `parseCurriculumText(rawText: string): CurriculumModule`, `parseCurriculumPdf(buffer: Buffer): Promise<CurriculumModule>`.

- [ ] **Step 1: Write failing tests in `tests/parsers.test.ts`** covering:
  - Parsing a real `PC.01-POC.02 F1` `.docx` extracts UT titles, hours, weights, and CEs.
  - Parsing a corrupt/non-template file returns a structured Spanish error message (never throws unhandled).
  - Parsing TodoFP/BOE text containing `Resultados de aprendizaje` + `Criterios de evaluación:` extracts all RAs (`1..N`) and CEs (`a)..z)`).
- [ ] **Step 2: Run `npx vitest run tests/parsers.test.ts`** — Expected: FAIL.
- [ ] **Step 3: Implement parsers and both Next.js API routes (`POST /api/parse-previous-pd` and `POST /api/parse-curriculum`)**.
- [ ] **Step 4: Run `npx vitest run tests/parsers.test.ts`** — Expected: PASS.

---

### Task 4: Official `PC.01-POC.02 F1` DOCX Generator

**Files:**
- Create: `src/lib/docx/xml-helpers.ts`
- Create: `src/lib/docx/generate-pd-docx.ts`
- Create: `src/app/api/generate-docx/route.ts`
- Test: `tests/docx-generator.test.ts`

**Interfaces:**
- Consumes: `PdDraft`, `CurriculumModule`, `CalendarConfig`, `CenterDefaults` from `src/lib/types.ts`; `validateDraft` from `src/lib/validator.ts`; `templates/PC01-POC02-F1-base.docx`.
- Produces: `generatePdDocx(draft: PdDraft, curriculum: CurriculumModule, calendar: CalendarConfig, center: CenterDefaults): Promise<Buffer>`.

- [ ] **Step 1: Write failing tests in `tests/docx-generator.test.ts`** covering:
  - Generating `.docx` for RSA preset and RTE preset produces valid ZIP containing `word/document.xml` and `word/header1.xml`.
  - `word/header1.xml` preserves all 3 `wp:inline` drawings and 0 `wp:anchor` drawings.
  - Generated XML contains Arial font declarations, correct module title, key modules in Ap. 6.1, official pérdida de evaluación continua date, dynamic UT fichas (testing a 5-UT custom draft and a 10-UT RSA draft), Cuadro Resumen, and `RA/UT/AE` weight table summing `100%`.
- [ ] **Step 2: Run `npx vitest run tests/docx-generator.test.ts`** — Expected: FAIL.
- [ ] **Step 3: Implement OpenXML helpers, `generatePdDocx`, and `POST /api/generate-docx`**.
- [ ] **Step 4: Run `npx vitest run tests/docx-generator.test.ts`** — Expected: PASS.

---

### Task 5: Minimalist 4-Step Wizard UI & Local Persistence

**Files:**
- Create: `src/lib/storage.ts`
- Create: `src/components/ValidationBar.tsx`
- Create: `src/components/Step1Start.tsx`
- Create: `src/components/Step2Units.tsx`
- Create: `src/components/Step3Traceability.tsx`
- Create: `src/components/Step4Export.tsx`
- Modify: `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`
- Test: `tests/storage.test.ts`

**Interfaces:**
- Consumes: `PdDraft`, `CurriculumModule`, `validateDraft`, `/api/parse-previous-pd`, `/api/parse-curriculum`, `/api/generate-docx`.
- Produces: Complete 4-step interactive UI with `localStorage` autosave, `.json` draft export/import (gracefully handling corrupt JSON), and `.docx` download.

- [ ] **Step 1: Write failing test `tests/storage.test.ts`** testing valid round-trip and corrupt JSON fallback.
- [ ] **Step 2: Implement `src/lib/storage.ts` and verify test passes**.
- [ ] **Step 3: Build clean, restrained institutional UI components** (`ValidationBar`, `Step1Start`, `Step2Units`, `Step3Traceability`, `Step4Export`) and wire them in `src/app/page.tsx` with clear Spanish labels, minimal controls, and WCAG AA contrast.
- [ ] **Step 4: Run `npx vitest run` and `npm run build`** — Expected: 0 errors.

---

### Task 6: End-to-End Browser & Build Verification

**Files:**
- Modify (if any visual/runtime issue found): UI or API files.

- [ ] **Step 1: Run full test suite (`npx vitest run`) and production build (`npm run build`)**.
- [ ] **Step 2: Start local dev server (`npm run dev`) and verify in real browser (desktop & mobile)** across all 4 steps:
  - Load RSA pilot, inspect Step 2 (UTs/hours/100%), Step 3 (66/66 CEs), Step 4 (export `.docx`), and test uploading a prior PD `.docx` + `.json` import/export.
  - Confirm zero console errors and clean visual layout.
