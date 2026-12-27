import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const kinds = ["media", "announcement", "wanted", "command", "endofwatch"] as const;
type ApprovalKind = (typeof kinds)[number];
const discordMentionUserId = "275335685970460672";

type PendingItem = {
  id: string;
  status: string;
  created_by: string;
  created_at: string;
  updated_at?: string;
  title?: string;
  case_number?: string;
  case_type?: string;
  section?: string;
};

const tableForKind: Record<ApprovalKind, string> = {
  media: "media_press_releases",
  announcement: "home_announcements",
  wanted: "wanted_cases",
  command: "site_content_submissions",
  endofwatch: "site_content_submissions",
};

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse(405, { error: "Method not allowed" });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const webhookUrl = Deno.env.get("DISCORD_APPROVAL_WEBHOOK_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !webhookUrl) {
    return jsonResponse(500, { error: "Approval notifications are not configured" });
  }

  let webhook: URL;
  try {
    webhook = new URL(webhookUrl);
  } catch {
    return jsonResponse(500, { error: "The Discord webhook URL is invalid" });
  }
  if (
    webhook.protocol !== "https:" ||
    !["discord.com", "discordapp.com"].includes(webhook.hostname) ||
    !webhook.pathname.startsWith("/api/webhooks/")
  ) {
    return jsonResponse(500, { error: "The Discord webhook URL is invalid" });
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) {
    return jsonResponse(401, { error: "Authentication is required" });
  }

  let payload: { kind?: unknown; id?: unknown };
  try {
    payload = await request.json();
  } catch {
    return jsonResponse(400, { error: "A valid JSON body is required" });
  }

  if (
    typeof payload.kind !== "string" ||
    !kinds.includes(payload.kind as ApprovalKind) ||
    typeof payload.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.id)
  ) {
    return jsonResponse(400, { error: "A valid approval item is required" });
  }

  const kind = payload.kind as ApprovalKind;
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser();
  if (authError || !userData.user) {
    return jsonResponse(401, { error: "The session is invalid or expired" });
  }

  const columns = kind === "wanted"
    ? "id, status, created_by, created_at, updated_at, case_number, case_type"
    : kind === "command" || kind === "endofwatch"
      ? "id, status, created_by, created_at, section"
      : "id, status, created_by, created_at, updated_at, title";
  const { data: item, error: itemError } = await userClient
    .from(tableForKind[kind])
    .select(columns)
    .eq("id", payload.id)
    .maybeSingle();

  if (itemError) {
    return jsonResponse(500, { error: "The approval item could not be verified" });
  }
  if (!item || item.status !== "pending") {
    return jsonResponse(403, { error: "This pending item cannot be notified" });
  }

  const pendingItem = item as PendingItem;
  if (pendingItem.created_by !== userData.user.id) {
    const { data: isAdmin, error: adminError } = await userClient.rpc("is_media_admin");
    if (adminError) {
      return jsonResponse(500, { error: "The submitter's permissions could not be verified" });
    }
    if (!isAdmin) {
      return jsonResponse(403, { error: "This pending item cannot be notified" });
    }
  }

  if ((kind === "command" || kind === "endofwatch") && pendingItem.section !== kind) {
    return jsonResponse(403, { error: "This pending item cannot be notified" });
  }

  const eventTime = new Date(pendingItem.updated_at ?? pendingItem.created_at);
  if (!Number.isFinite(eventTime.getTime()) || Date.now() - eventTime.getTime() > 5 * 60 * 1000) {
    return jsonResponse(403, { error: "The pending item is too old to notify" });
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const notificationKey = `${kind}:${pendingItem.id}:${eventTime.toISOString()}`;
  const { error: claimError } = await serviceClient
    .from("discord_approval_notifications")
    .insert({ notification_key: notificationKey });

  if (claimError?.code === "23505") {
    return jsonResponse(200, { notified: true, duplicate: true });
  }
  if (claimError) {
    return jsonResponse(500, { error: "The notification could not be queued" });
  }

  const sectionName: Record<ApprovalKind, string> = {
    media: "Média",
    announcement: "Oznámení úvodní stránky",
    wanted: "Hledané osoby",
    command: "Command",
    endofwatch: "End of Watch",
  };
  const itemName = kind === "wanted"
    ? `${pendingItem.case_type === "missing" ? "Pohřešovaná osoba" : "Hledaná osoba"} – ${pendingItem.case_number}`
    : kind === "command" || kind === "endofwatch"
      ? `Návrh změny – ${sectionName[kind]}`
      : pendingItem.title ?? sectionName[kind];
  const siteUrl = Deno.env.get("SITE_URL")?.replace(/\/+$/, "");
  let discordResponse: Response;
  try {
    discordResponse = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `<@${discordMentionUserId}>`,
        allowed_mentions: { parse: [], users: [discordMentionUserId] },
        embeds: [{
          title: "Čeká položka ke schválení",
          description: `**Sekce:** ${sectionName[kind]}\n**Položka:** ${itemName}`,
          ...(siteUrl ? { url: `${siteUrl}/admin` } : {}),
          color: 0xc8923a,
        }],
      }),
    });
  } catch {
    const { error: releaseError } = await serviceClient
      .from("discord_approval_notifications")
      .delete()
      .eq("notification_key", notificationKey);
    return releaseError
      ? jsonResponse(500, { error: "Discord delivery failed and the retry claim could not be released" })
      : jsonResponse(502, { error: "Discord notification could not be delivered" });
  }

  if (!discordResponse.ok) {
    let discordError = "";
    try {
      discordError = (await discordResponse.text()).slice(0, 500);
    } catch {
      discordError = "";
    }
    const { error: releaseError } = await serviceClient
      .from("discord_approval_notifications")
      .delete()
      .eq("notification_key", notificationKey);
    return releaseError
      ? jsonResponse(500, { error: "Discord rejected the notification and the retry claim could not be released" })
      : jsonResponse(502, {
          error: `Discord rejected the notification (HTTP ${discordResponse.status})${discordError ? `: ${discordError}` : ""}`,
        });
  }

  return jsonResponse(200, { notified: true });
});
