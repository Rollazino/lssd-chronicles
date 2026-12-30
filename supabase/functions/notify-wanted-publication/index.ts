import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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
  const webhookValue = Deno.env.get("DISCORD_WANTED_PUBLICATION_WEBHOOK_URL");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !webhookValue) {
    return jsonResponse(500, { error: "Wanted-publication Discord notifications are not configured" });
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
    return jsonResponse(400, { error: "A valid published case is required" });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser();
  if (authError || !userData.user) return jsonResponse(401, { error: "The session is invalid or expired" });
  const { data: isAdmin, error: adminError } = await userClient.rpc("is_media_admin");
  if (adminError) return jsonResponse(500, { error: "The publisher's permissions could not be verified" });
  if (!isAdmin) return jsonResponse(403, { error: "Only an administrator can notify about a publication" });

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: item, error: itemError } = await serviceClient
    .from("wanted_cases")
    .select("id, case_type, case_number, person_name, summary, alert_level, status, published_at, expires_on")
    .eq("id", payload.id)
    .maybeSingle();
  if (itemError) return jsonResponse(500, { error: "The published case could not be verified" });
  if (!item || item.status !== "published" || !item.published_at) {
    return jsonResponse(403, { error: "Only a published case can trigger this notification" });
  }
  if (item.expires_on && item.expires_on < new Date().toISOString().slice(0, 10)) {
    return jsonResponse(403, { error: "An expired case cannot trigger this notification" });
  }

  const publishedAt = new Date(item.published_at);
  const ageInMilliseconds = Date.now() - publishedAt.getTime();
  if (!Number.isFinite(ageInMilliseconds) || ageInMilliseconds < -60_000 || ageInMilliseconds > 10 * 60_000) {
    return jsonResponse(403, { error: "The publication is too old to notify" });
  }

  const notificationKey = `publication:${item.id}:${publishedAt.toISOString()}`;
  const { error: claimError } = await serviceClient
    .from("discord_wanted_notification_claims")
    .insert({ notification_key: notificationKey });
  if (claimError?.code === "23505") return jsonResponse(200, { notified: true, duplicate: true });
  if (claimError) return jsonResponse(500, { error: "The notification could not be queued" });

  const siteUrl = Deno.env.get("SITE_URL")?.replace(/\/+$/, "");
  const caseType = item.case_type === "missing" ? "Pohřešovaná osoba" : "Hledaná osoba";
  const alertLabels: Record<string, Record<string, string>> = {
    wanted: {
      standard: "Běžné pátrání",
      elevated: "Nebezpečný",
      high: "Vysoce nebezpečný",
      critical: "Velmi nebezpečný",
    },
    missing: {
      standard: "Běžné pátrání",
      elevated: "Zvýšené obavy",
      high: "Vážné ohrožení",
      critical: "Bezprostřední ohrožení života",
    },
  };
  let discordResponse: Response;
  try {
    discordResponse = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [{
          title: `Nová výzva: ${caseType}`,
          description: [
            `**Osoba:** ${item.person_name}`,
            `**Číslo případu:** ${item.case_number}`,
            `**Úroveň pátrání:** ${alertLabels[item.case_type]?.[item.alert_level] ?? item.alert_level}`,
            `**Informace:** ${item.summary}`,
            "Další informace jsou na webu.",
          ].join("\n"),
          ...(siteUrl ? { url: `${siteUrl}/hledane-osoby` } : {}),
          color: item.case_type === "missing" ? 0xd99c21 : 0xb42335,
          timestamp: publishedAt.toISOString(),
        }],
        allowed_mentions: { parse: [] },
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
