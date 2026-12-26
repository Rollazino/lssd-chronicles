import type { SupabaseClient } from "@supabase/supabase-js";

export type ApprovalNotificationKind =
  | "media"
  | "announcement"
  | "wanted"
  | "command"
  | "endofwatch";

export async function notifyApproval(
  client: SupabaseClient,
  kind: ApprovalNotificationKind,
  id: string,
): Promise<string | null> {
  const { error } = await client.functions.invoke("notify-approval", {
    body: { kind, id },
  });

  if (!error) {
    return null;
  }

  const context = "context" in error ? error.context : undefined;
  if (context instanceof Response) {
    try {
      const body = await context.clone().json() as { error?: unknown };
      if (typeof body.error === "string" && body.error.trim()) {
        return body.error;
      }
    } catch {
      // Fall through to the SDK message when the response has no JSON body.
    }
  }

  return error.message || "The approval notification request failed";
}
