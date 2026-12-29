import type { SupabaseClient } from "@supabase/supabase-js";

export const isPublicWebPushConfigured = Boolean(import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY);

export type PublicPushKind = "article" | "announcement" | "wanted";

export async function notifyPublicPush(
  client: SupabaseClient,
  kind: PublicPushKind,
  id: string,
): Promise<string | null> {
  if (!isPublicWebPushConfigured) return null;

  const { data, error } = await client.functions.invoke("public-web-push", {
    body: { action: "notify", kind, id },
  });
  if (error) return error.message;
  if (typeof data?.failed === "number" && data.failed > 0) {
    return `Push oznámení se nepodařilo doručit na ${data.failed} zařízení.`;
  }
  return null;
}
