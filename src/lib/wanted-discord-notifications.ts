import type { SupabaseClient } from "@supabase/supabase-js";

async function getFunctionError(error: { message: string; context?: unknown }): Promise<string> {
  if (error.context instanceof Response) {
    try {
      const body = await error.context.clone().json() as { error?: unknown };
      if (typeof body.error === "string" && body.error.trim()) return body.error;
    } catch {
      // Keep the Supabase client error when the response is not JSON.
    }
  }
  return error.message || "The Discord notification request failed";
}

async function invokeNotification(
  client: SupabaseClient,
  functionName: string,
  id: string,
): Promise<string | null> {
  const { error } = await client.functions.invoke(functionName, { body: { id } });
  return error ? getFunctionError(error) : null;
}

export function notifyWantedCaseRequest(client: SupabaseClient, id: string): Promise<string | null> {
  return invokeNotification(client, "notify-wanted-request", id);
}

export function notifyWantedPublication(client: SupabaseClient, id: string): Promise<string | null> {
  return invokeNotification(client, "notify-wanted-publication", id);
}
