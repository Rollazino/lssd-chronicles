import type { SupabaseClient } from "@supabase/supabase-js";

export type WantedCaseType = "wanted" | "missing";
export type WantedCaseStatus = "draft" | "pending" | "published" | "rejected" | "resolved";
export type WantedCaseAlertLevel = "standard" | "elevated" | "high" | "critical";
export type PhotoPosition = { x: number; y: number };

export const WANTED_ALERT_OPTIONS: Record<
  WantedCaseType,
  { value: WantedCaseAlertLevel; label: string }[]
> = {
  wanted: [
    { value: "standard", label: "Běžné pátrání" },
    { value: "elevated", label: "Nebezpečný" },
    { value: "high", label: "Vysoce nebezpečný" },
    { value: "critical", label: "Velmi nebezpečný" },
  ],
  missing: [
    { value: "standard", label: "Běžné pátrání" },
    { value: "elevated", label: "Zvýšené obavy" },
    { value: "high", label: "Vážné ohrožení" },
    { value: "critical", label: "Bezprostřední ohrožení života" },
  ],
};

export const WANTED_ALERT_BADGE_CLASSES: Record<WantedCaseAlertLevel, string> = {
  standard: "border-slate-500/40 bg-slate-500/10 text-slate-700 dark:text-slate-200",
  elevated: "border-amber-500/50 bg-amber-400/20 text-amber-900 dark:text-amber-200",
  high: "border-orange-600/50 bg-orange-600/15 text-orange-800 dark:text-orange-200",
  critical: "border-red-700/60 bg-red-700 text-white",
};

export function getWantedAlertLabel(
  caseType: WantedCaseType,
  level: WantedCaseAlertLevel,
): string {
  return WANTED_ALERT_OPTIONS[caseType].find((option) => option.value === level)?.label
    ?? WANTED_ALERT_OPTIONS[caseType][0].label;
}

export type WantedCase = {
  id: string;
  case_type: WantedCaseType;
  alert_level: WantedCaseAlertLevel;
  case_number: string;
  person_name: string;
  age: number | null;
  summary: string;
  physical_description: string;
  last_seen_location: string;
  last_seen_date: string | null;
  contact_information: string;
  aliases: string;
  reward: string;
  build: string;
  origin: string;
  height_weight: string;
  hair_eyes: string;
  charges: string[];
  photo_url: string;
  photo_paths: string[];
  photo_positions: PhotoPosition[];
  status: WantedCaseStatus;
  expires_on: string | null;
  view_count: number;
  created_by?: string;
  created_at: string;
};

export function normalizePhotoPositions(
  positions: PhotoPosition[] | null | undefined,
  photoCount: number,
): PhotoPosition[] {
  return Array.from({ length: photoCount }, (_, index) => {
    const position = positions?.[index];
    return {
      x: Number.isFinite(position?.x) ? Math.min(100, Math.max(0, position.x)) : 50,
      y: Number.isFinite(position?.y) ? Math.min(100, Math.max(0, position.y)) : 50,
    };
  });
}

export function formatRewardInput(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  return BigInt(digits).toLocaleString("en-US");
}

export function formatRewardDisplay(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "Bez odměny";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(BigInt(digits));
}

export async function recordPublicContentView(
  client: SupabaseClient,
  contentType: "article" | "announcement" | "wanted",
  contentId: string,
): Promise<boolean> {
  const key = `lssd-viewed-${contentType}-${contentId}`;
  try {
    if (window.localStorage.getItem(key)) return false;
  } catch {
    // Continue counting if browser storage is unavailable.
  }

  const { error } = await client.rpc("record_public_content_view", {
    content_type: contentType,
    content_id: contentId,
  });
  if (error) {
    console.error("Unable to record public content view:", error.message);
    return false;
  }

  try {
    window.localStorage.setItem(key, "1");
  } catch {
    // The database count succeeded; only the per-browser deduplication is unavailable.
  }
  return true;
}

export async function recordStaticContentView(
  client: SupabaseClient,
  contentKey: string,
): Promise<number | null> {
  const storageKey = `lssd-viewed-${contentKey}`;
  try {
    if (window.localStorage.getItem(storageKey)) return null;
  } catch {
    // Continue counting if browser storage is unavailable.
  }

  const { data, error } = await client.rpc("record_static_content_view", {
    p_content_key: contentKey,
  });
  if (error) {
    console.error("Unable to record static media article view:", error.message);
    return null;
  }

  try {
    window.localStorage.setItem(storageKey, "1");
  } catch {
    // The database count succeeded; only the per-browser deduplication is unavailable.
  }
  if (data === null) return null;
  const count = Number(data);
  return Number.isFinite(count) ? count : null;
}
