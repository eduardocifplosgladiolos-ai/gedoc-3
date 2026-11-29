import type { PdDraft } from "./types";

const STORAGE_KEY = "gladiolos_pd_draft_v1";

export function isValidDraftShape(obj: unknown): obj is PdDraft {
  if (!obj || typeof obj !== "object") return false;
  const d = obj as Record<string, unknown>;
  return (
    typeof d.id === "string" &&
    typeof d.schoolYear === "string" &&
    typeof d.moduleId === "string" &&
    Array.isArray(d.units) &&
    Array.isArray(d.ceAssignments)
  );
}

export function parseDraftJson(raw: string): { ok: true; draft: PdDraft } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw);
    if (!isValidDraftShape(parsed)) {
      return { ok: false, error: "El archivo JSON no tiene un formato de borrador de PD válido." };
    }
    return { ok: true, draft: parsed };
  } catch {
    return { ok: false, error: "No se pudo leer el archivo JSON (está dañado o incompleto)." };
  }
}

export function saveDraftToStorage(draft: PdDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }));
  } catch {
    // ignore quota errors
  }
}

export function loadDraftFromStorage(): PdDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const res = parseDraftJson(raw);
    return res.ok ? res.draft : null;
  } catch {
    return null;
  }
}

export function clearDraftStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
