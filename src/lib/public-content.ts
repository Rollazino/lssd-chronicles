import type { SupabaseClient } from "@supabase/supabase-js";

export type WantedCaseType = "wanted" | "missing";
export type WantedCaseStatus = "draft" | "pending" | "published" | "rejected" | "resolved";

export type WantedCase = {
  id: string;
  case_type: WantedCaseType;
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
  status: WantedCaseStatus;
  expires_on: string | null;
  view_count: number;
  created_by?: string;
  created_at: string;
};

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
