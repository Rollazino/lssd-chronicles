import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const discordMentionUserId = "275335685970460672";

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function getDiscordWebhook(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      && ["discord.com", "discordapp.com"].includes(url.hostname)
      && url.pathname.startsWith("/api/webhooks/")
      ? url
      : null;
  } catch {
    return null;
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse(405, { error: "Method not allowed" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const webhookValue = Deno.env.get("DISCORD_WANTED_REQUEST_WEBHOOK_URL")
    || Deno.env.get("DISCORD_APPROVAL_WEBHOOK_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !webhookValue) {
    return jsonResponse(500, { error: "Wanted-request Discord notifications are not configured" });
  }
  const webhook = getDiscordWebhook(webhookValue);
  if (!webhook) return jsonResponse(500, { error: "The Discord webhook URL is invalid" });

  const authorization = request.headers.get("Authorization");
  if (!authorization) return jsonResponse(401, { error: "Authentication is required" });

  let payload: { id?: unknown };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(400, { error: "A valid JSON body is required" });
  }
  if (
    typeof payload.id !== "string"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.id)
  ) {
    return jsonResponse(400, { error: "A valid wanted-case request is required" });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser();
  if (authError || !userData.user) return jsonResponse(401, { error: "The session is invalid or expired" });
  const { data: canManageWanted, error: permissionError } = await userClient.rpc(
    "has_web_permission",
    { permission_name: "wanted" },
  );
  if (permissionError) return jsonResponse(500, { error: "The requester's permissions could not be verified" });
  if (!canManageWanted) return jsonResponse(403, { error: "Wanted-section access is required" });

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: item, error: itemError } = await serviceClient
    .from("wanted_case_requests")
    .select("id, case_type, case_number, person_name, action, details, requester_id, created_at")
    .eq("id", payload.id)
    .maybeSingle();
  if (itemError) return jsonResponse(500, { error: "The wanted-case request could not be verified" });
  if (!item || item.requester_id !== userData.user.id) {
    return jsonResponse(403, { error: "This wanted-case request cannot be notified" });
  }

  const createdAt = new Date(item.created_at);
  if (!Number.isFinite(createdAt.getTime()) || Date.now() - createdAt.getTime() > 5 * 60 * 1000) {
    return jsonResponse(403, { error: "The wanted-case request is too old to notify" });
  }

  const notificationKey = `request:${item.id}`;
  const { error: claimError } = await serviceClient
    .from("discord_wanted_notification_claims")
    .insert({ notification_key: notificationKey });
  if (claimError?.code === "23505") return jsonResponse(200, { notified: true, duplicate: true });
  if (claimError) return jsonResponse(500, { error: "The notification could not be queued" });

  const actionLabels: Record<string, string> = {
    edit: "Úprava údajů",
    close: "Uzavření případu",
    delete: "Odstranění případu",
    other: "Jiné",
  };
  const siteUrl = Deno.env.get("SITE_URL")?.replace(/\/+$/, "");
  let discordResponse: Response;
  try {
    discordResponse = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `<@${discordMentionUserId}>`,
        embeds: [{
          title: "Nová žádost o změnu případu",
          description: [
            `**Typ:** ${item.case_type === "missing" ? "Pohřešovaná osoba" : "Hledaná osoba"}`,
            `**Případ:** ${item.case_number} · ${item.person_name}`,
            `**Požadavek:** ${actionLabels[item.action]}`,
            `**Odůvodnění / požadované změny:**\n${item.details}`,
          ].join("\n"),
          ...(siteUrl ? { url: `${siteUrl}/admin` } : {}),
          color: 0xc8923a,
          timestamp: createdAt.toISOString(),
        }],
        allowed_mentions: { parse: [], users: [discordMentionUserId] },
      }),
    });
  } catch {
    const { error: releaseError } = await serviceClient
      .from("discord_wanted_notification_claims")
      .delete()
      .eq("notification_key", notificationKey);
    return releaseError
      ? jsonResponse(500, { error: "Discord delivery failed and the retry claim could not be released" })
      : jsonResponse(502, { error: "Discord notification could not be delivered" });
  }

  if (!discordResponse.ok) {
    const { error: releaseError } = await serviceClient
      .from("discord_wanted_notification_claims")
      .delete()
      .eq("notification_key", notificationKey);
    return releaseError
      ? jsonResponse(500, { error: "Discord rejected the notification and the retry claim could not be released" })
      : jsonResponse(502, { error: `Discord rejected the notification (HTTP ${discordResponse.status})` });
  }

  return jsonResponse(200, { notified: true });
});
