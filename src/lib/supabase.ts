import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);
export const PRESS_RELEASE_IMAGE_BUCKET = "media-press-release-images";

export type MediaArticleFormat = "standard" | "holiday" | "memorial" | "announcement" | "warning";
export type MediaArticleSection = {
  title: string;
  content: string;
  image_paths?: string[];
  accent_color?: string;
  images?: string[];
};

let supabaseClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabasePublishableKey) {
    return null;
  }

  if (!supabaseClient) {
    supabaseClient = createClient(supabaseUrl, supabasePublishableKey);
  }

  return supabaseClient;
}

export type MediaPressRelease = {
  id: string;
  date: string;
  title: string;
  excerpt: string;
  category: string;
  content: string;
  author: string;
  article_format: MediaArticleFormat;
  is_important: boolean;
  important_color?: string;
  important_icon?: string;
  important_color?: string;
  important_icon?: string;
  sections: MediaArticleSection[];
  status: "draft" | "pending" | "published" | "rejected";
  image_paths: string[];
  created_by: string;
  created_at: string;
};
