import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const publicKinds = ["article", "announcement", "wanted"] as const;
type PublicKind = (typeof publicKinds)[number];
type PushSubscriptionInput = {
  endpoint?: unknown;
  keys?: { p256dh?: unknown; auth?: unknown };
};
type PushSubscriptionRecord = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

const jsonResponse = (status: number, body: Record<string, unknown>, headers: HeadersInit) => {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Content-Type", "application/json");
  return new Response(JSON.stringify(body), { status, headers: responseHeaders });
};

function isAllowedPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:"
      && (
        host === "fcm.googleapis.com"
        || host === "updates.push.services.mozilla.com"
        || host === "push.services.mozilla.com"
        || host === "web.push.apple.com"
        || host.endsWith(".notify.windows.com")
      );
  } catch {
    return false;
  }
}

function hasExpectedKey(value: unknown, byteLength: number): value is string {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) return false;
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    return decoded.length === byteLength;
  } catch {
    return false;
  }
}

Deno.serve(async (request) => {
  const siteUrl = Deno.env.get("SITE_URL");
  let siteOrigin: string;
  try {
    if (!siteUrl) throw new Error("SITE_URL is missing");
    siteOrigin = new URL(siteUrl).origin;
  } catch {
    return jsonResponse(500, { error: "SITE_URL must be configured as a valid site URL" }, {});
  }

  const allowedOrigins = new Set([siteOrigin, "http://localhost:5173"]);
  const siteHostname = new URL(siteOrigin).hostname;
  if (siteHostname.startsWith("www.")) {
    allowedOrigins.add(`${new URL(siteOrigin).protocol}//${siteHostname.slice(4)}`);
  } else if (!siteHostname.includes("localhost")) {
    allowedOrigins.add(`${new URL(siteOrigin).protocol}//www.${siteHostname}`);
  }
  for (const origin of (Deno.env.get("ALLOWED_PUSH_ORIGINS") ?? "").split(",")) {
    try {
      allowedOrigins.add(new URL(origin.trim()).origin);
    } catch {
      // Ignore empty or invalid optional origins.
    }
  }
  const requestOrigin = request.headers.get("Origin");
  const originAllowed = !requestOrigin || allowedOrigins.has(requestOrigin);
  const corsHeaders = new Headers({
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  });
  if (requestOrigin && originAllowed) corsHeaders.set("Access-Control-Allow-Origin", requestOrigin);
  else corsHeaders.set("Access-Control-Allow-Origin", siteOrigin);

  if (!originAllowed) return jsonResponse(403, { error: "This site is not allowed to use push notifications" }, corsHeaders);
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse(405, { error: "Method not allowed" }, corsHeaders);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidSubject = Deno.env.get("VAPID_SUBJECT");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return jsonResponse(500, { error: "Public web push is not fully configured" }, corsHeaders);
  }

  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  } catch {
    return jsonResponse(500, { error: "The VAPID configuration is invalid" }, corsHeaders);
  }

  let payload: {
    action?: unknown;
    endpoint?: unknown;
    subscription?: PushSubscriptionInput;
    kind?: unknown;
    id?: unknown;
  };
  try {
    const body = await request.text();
    if (body.length > 8192) return jsonResponse(413, { error: "The request is too large" }, corsHeaders);
    payload = JSON.parse(body);
  } catch {
    return jsonResponse(400, { error: "A valid JSON body is required" }, corsHeaders);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (payload.action === "subscribe") {
    const subscription = payload.subscription;
    const endpoint = subscription?.endpoint;
    const p256dh = subscription?.keys?.p256dh;
    const auth = subscription?.keys?.auth;
    if (!isAllowedPushEndpoint(endpoint) || !hasExpectedKey(p256dh, 65) || !hasExpectedKey(auth, 16)) {
      return jsonResponse(400, { error: "The push subscription is invalid" }, corsHeaders);
    }

    const { error } = await serviceClient.from("public_push_subscriptions").upsert({
      endpoint,
      p256dh,
      auth,
      updated_at: new Date().toISOString(),
    });
    if (error) return jsonResponse(500, { error: "The push subscription could not be saved" }, corsHeaders);
    return jsonResponse(200, { subscribed: true }, corsHeaders);
  }

  if (payload.action === "unsubscribe") {
    if (!isAllowedPushEndpoint(payload.endpoint)) {
      return jsonResponse(400, { error: "The push subscription is invalid" }, corsHeaders);
    }
    const { error } = await serviceClient
      .from("public_push_subscriptions")
      .delete()
      .eq("endpoint", payload.endpoint);
    if (error) return jsonResponse(500, { error: "The push subscription could not be removed" }, corsHeaders);
    return jsonResponse(200, { subscribed: false }, corsHeaders);
  }

  if (
    payload.action !== "notify"
    || typeof payload.kind !== "string"
    || !publicKinds.includes(payload.kind as PublicKind)
    || typeof payload.id !== "string"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.id)
  ) {
    return jsonResponse(400, { error: "A valid push action is required" }, corsHeaders);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) return jsonResponse(401, { error: "Authentication is required" }, corsHeaders);
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: userData, error: authError } = await userClient.auth.getUser();
  if (authError || !userData.user) return jsonResponse(401, { error: "The session is invalid or expired" }, corsHeaders);
  const { data: isAdmin, error: adminError } = await userClient.rpc("is_media_admin");
  if (adminError || !isAdmin) return jsonResponse(403, { error: "Only an administrator can send public notifications" }, corsHeaders);

  const kind = payload.kind as PublicKind;
  const table = kind === "article"
    ? "media_press_releases"
    : kind === "announcement"
      ? "home_announcements"
      : "wanted_cases";
  const columns = kind === "article"
    ? "id, title, status, published_at"
    : kind === "announcement"
      ? "id, title, status, published_at"
      : "id, case_type, case_number, person_name, status, published_at, expires_on";
  const { data: item, error: itemError } = await serviceClient
    .from(table)
    .select(columns)
    .eq("id", payload.id)
    .maybeSingle();
  if (itemError) {
    console.error("Published item verification failed:", {
      kind,
      id: payload.id,
      message: itemError.message,
      code: itemError.code,
      details: itemError.details,
      hint: itemError.hint,
    });
    return jsonResponse(500, { error: `The published item could not be verified: ${itemError.message}` }, corsHeaders);
  }
  if (!item || item.status !== "published") {
    return jsonResponse(403, { error: "Only a published item can trigger a push notification" }, corsHeaders);
  }
  if (!item.published_at) {
    const initializedPublishedAt = new Date().toISOString();
    const { error: timestampError } = await serviceClient
      .from(table)
      .update({ published_at: initializedPublishedAt })
      .eq("id", payload.id)
      .eq("status", "published");
    if (timestampError) {
      console.error("Published timestamp could not be initialized:", timestampError);
      return jsonResponse(500, { error: "The publication timestamp could not be initialized" }, corsHeaders);
    }
    item.published_at = initializedPublishedAt;
  }
  if (kind === "wanted" && item.expires_on && item.expires_on < new Date().toISOString().slice(0, 10)) {
    return jsonResponse(403, { error: "An expired case cannot trigger a push notification" }, corsHeaders);
  }

  const publishedAt = new Date(item.published_at);
  const ageInMilliseconds = Date.now() - publishedAt.getTime();
  if (!Number.isFinite(ageInMilliseconds) || ageInMilliseconds < -60_000 || ageInMilliseconds > 10 * 60_000) {
    return jsonResponse(403, { error: "The publication is too old to trigger a push notification" }, corsHeaders);
  }

  const notificationKey = `${kind}:${item.id}:${publishedAt.toISOString()}`;
  const title = kind === "article"
    ? "Nový článek"
    : kind === "announcement"
      ? "Nové oznámení"
      : item.case_type === "missing"
        ? `Pohřešovaná osoba – ${item.person_name}`
        : `Hledaná osoba – ${item.person_name}`;
  const body = kind === "wanted"
    ? `Nový případ ${item.case_number}. Otevřete web pro podrobnosti.`
    : item.title;
  const url = kind === "article" ? "/media" : kind === "announcement" ? "/#oznameni" : "/hledane-osoby";
  const message = JSON.stringify({ title, body, url, tag: notificationKey });
  const subscriptions: PushSubscriptionRecord[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await serviceClient
      .from("public_push_subscriptions")
      .select("endpoint, p256dh, auth")
      .range(offset, offset + 999);
    if (error) return jsonResponse(500, { error: "Push subscribers could not be loaded" }, corsHeaders);
    const page = (data ?? []) as PushSubscriptionRecord[];
    subscriptions.push(...page);
    if (page.length < 1000) break;
  }

  const { error: claimError } = await serviceClient
    .from("public_push_notification_claims")
    .insert({ notification_key: notificationKey });
  if (claimError?.code === "23505") return jsonResponse(200, { notified: false, duplicate: true }, corsHeaders);
  if (claimError) return jsonResponse(500, { error: "The notification could not be queued" }, corsHeaders);

  let delivered = 0;
  let failed = 0;
  const expiredEndpoints: string[] = [];
  for (let offset = 0; offset < subscriptions.length; offset += 50) {
    const batch = subscriptions.slice(offset, offset + 50);
    const results = await Promise.allSettled(batch.map((subscription) =>
      webpush.sendNotification({
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      }, message, { TTL: 86_400 })
    ));

    results.forEach((result, index) => {
      if (result.status === "fulfilled") {
        delivered += 1;
        return;
      }
      const statusCode = typeof result.reason === "object"
        && result.reason !== null
        && "statusCode" in result.reason
        ? result.reason.statusCode
        : undefined;
      if (statusCode === 404 || statusCode === 410) expiredEndpoints.push(batch[index].endpoint);
      else failed += 1;
    });
  }

  if (expiredEndpoints.length) {
    const { error: cleanupError } = await serviceClient
      .from("public_push_subscriptions")
      .delete()
      .in("endpoint", expiredEndpoints);
    if (cleanupError) console.error("Unable to remove expired public push subscriptions:", cleanupError.message);
  }
  if (failed) console.error(`Public push delivery failed for ${failed} subscription(s).`);
  return jsonResponse(200, {
    notified: true,
    recipients: subscriptions.length,
    delivered,
    expired: expiredEndpoints.length,
    failed,
  }, corsHeaders);
});
