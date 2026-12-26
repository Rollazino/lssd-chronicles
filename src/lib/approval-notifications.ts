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

  return error?.message ?? null;
}
