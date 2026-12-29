import type { SupabaseClient } from "@supabase/supabase-js";

export const isPublicWebPushConfigured = Boolean(import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY);

export type PublicPushKind = "article" | "announcement" | "wanted";

export async function getPublicPushFunctionError(error: { message: string; context?: unknown }): Promise<string> {
  if (error.context instanceof Response) {
    try {
      const body = await error.context.clone().json() as { error?: unknown };
      if (typeof body.error === "string" && body.error) return body.error;
    } catch {
      // Keep the Supabase client error when the response is not JSON.
    }
  }
  return error.message;
}

export async function notifyPublicPush(
  client: SupabaseClient,
  kind: PublicPushKind,
  id: string,
): Promise<string | null> {
  if (!isPublicWebPushConfigured) return null;

  const { data, error } = await client.functions.invoke("public-web-push", {
    body: { action: "notify", kind, id },
  });
  if (error) return await getPublicPushFunctionError(error);
  if (typeof data?.failed === "number" && data.failed > 0) {
    return `Push oznámení se nepodařilo doručit na ${data.failed} zařízení.`;
  }
  return null;
}
