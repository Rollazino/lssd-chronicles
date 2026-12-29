import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLocalization } from "@/lib/localization-context";
import { getPublicPushFunctionError, isPublicWebPushConfigured } from "@/lib/public-web-push";
import { getSupabaseClient } from "@/lib/supabase";

const PUSH_PROMPT_DISMISSED_KEY = "lssd-push-prompt-dismissed";

function decodeApplicationServerKey(value: string): Uint8Array {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const decoded = window.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  const key = new Uint8Array(decoded.length);
  for (let index = 0; index < decoded.length; index += 1) {
    key[index] = decoded.charCodeAt(index);
  }
  return key;
}

const PublicPushSubscription = () => {
  const { t } = useLocalization();
  const client = getSupabaseClient();
  const publicKey = import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY as string | undefined;
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [promptOpen, setPromptOpen] = useState(false);

  const supportsPush = typeof window !== "undefined"
    && "Notification" in window
    && "serviceWorker" in navigator
    && "PushManager" in window
    && window.isSecureContext;
  const isIos = typeof navigator !== "undefined"
    && (/iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  const isInstalled = typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches;
  const permissionDenied = typeof Notification !== "undefined" && Notification.permission === "denied";

  useEffect(() => {
    if (!isPublicWebPushConfigured || !supportsPush) return;

    let active = true;
    navigator.serviceWorker.register("/sw.js")
      .then(async (registration) => {
        const subscription = await registration.pushManager.getSubscription();
        if (!active) return;
        setSubscribed(Boolean(subscription));
        if (!subscription && Notification.permission === "default") {
          try {
            if (window.localStorage.getItem(PUSH_PROMPT_DISMISSED_KEY) !== "true") {
              setPromptOpen(true);
            }
          } catch (error) {
            console.error("Unable to read public push prompt preference:", error);
            setPromptOpen(true);
          }
        }
      })
      .catch((error: unknown) => {
        console.error("Unable to register public push service worker:", error);
        if (active) setMessage(t("pushPrepareError"));
      });

    return () => {
      active = false;
    };
  }, [supportsPush, t]);

  if (!isPublicWebPushConfigured || !client) return null;

  const handlePromptOpenChange = (open: boolean) => {
    if (open) {
      setPromptOpen(true);
      return;
    }

    setPromptOpen(false);
    try {
      window.localStorage.setItem(PUSH_PROMPT_DISMISSED_KEY, "true");
    } catch (error) {
      console.error("Unable to save public push prompt preference:", error);
    }
  };

  const subscribe = async () => {
    if (!publicKey || !supportsPush) {
      setMessage(t("pushUnsupported"));
      return;
    }

    setLoading(true);
    setMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMessage(permission === "denied"
          ? t("pushDenied")
          : t("pushPermissionNeeded"));
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      const existingSubscription = await registration.pushManager.getSubscription();
      const subscription = existingSubscription ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationServerKey(publicKey),
      });
      const { error } = await client.functions.invoke("public-web-push", {
        body: { action: "subscribe", subscription: subscription.toJSON() },
      });
      if (error) {
        if (!existingSubscription) await subscription.unsubscribe();
        throw new Error(await getPublicPushFunctionError(error));
      }
      setSubscribed(true);
      setMessage(t("pushEnabled"));
      if (promptOpen) handlePromptOpenChange(false);
    } catch (error) {
      console.error("Unable to subscribe to public push notifications:", error);
      setMessage(error instanceof Error
        ? `${t("pushEnableError")} ${error.message}`
        : t("pushEnableError"));
    } finally {
      setLoading(false);
    }
  };

  const unsubscribe = async () => {
    setLoading(true);
    setMessage("");
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const { error } = await client.functions.invoke("public-web-push", {
          body: { action: "unsubscribe", endpoint: subscription.endpoint },
        });
        if (error) throw new Error(await getPublicPushFunctionError(error));
        await subscription.unsubscribe();
      }
      setSubscribed(false);
      setMessage(t("pushDisabled"));
    } catch (error) {
      console.error("Unable to unsubscribe from public push notifications:", error);
      setMessage(error instanceof Error
        ? `${t("pushDisableError")} ${error.message}`
        : t("pushDisableError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Dialog
        open={promptOpen}
        onOpenChange={handlePromptOpenChange}
      >
        <DialogContent
          className="max-w-xl p-8 sm:p-10"
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => event.preventDefault()}
        >
          <DialogHeader className="items-center gap-3 text-center sm:text-center">
            <div className="rounded-full bg-primary/10 p-4 text-primary">
              <Bell className="h-8 w-8" aria-hidden="true" />
            </div>
            <DialogTitle className="text-2xl">{t("pushPromptTitle")}</DialogTitle>
            <DialogDescription className="text-base leading-relaxed">
              {t("pushPromptDescription")}
            </DialogDescription>
          </DialogHeader>
          <p className="text-center text-sm text-muted-foreground">{t("pushPromptLocation")}</p>
          {isIos && !isInstalled && (
            <p className="text-center text-sm text-muted-foreground">{t("pushIosSetup")}</p>
          )}
          {permissionDenied && (
            <p className="text-center text-sm text-muted-foreground">{t("pushDenied")}</p>
          )}
          <div className="flex justify-center">
            <Button
              type="button"
              size="lg"
              disabled={loading || permissionDenied || (isIos && !isInstalled)}
              onClick={() => void subscribe()}
            >
              <Bell aria-hidden="true" />
              {loading ? t("pushSaving") : t("pushEnable")}
            </Button>
          </div>
          {message && <p className="text-center text-sm" role="status" aria-live="polite">{message}</p>}
        </DialogContent>
      </Dialog>

      <div className="space-y-2 border-t border-primary-foreground/20 pt-4">
        <p className="text-sm font-medium">{t("pushTitle")}</p>
        <p className="text-xs opacity-80">{t("pushDescription")}</p>
        {isIos && !isInstalled ? (
          <p className="text-xs opacity-80">{t("pushIosSetup")}</p>
        ) : !supportsPush ? (
          <p className="text-xs opacity-80">{t("pushUnsupported")}</p>
        ) : permissionDenied ? (
          <p className="text-xs opacity-80">{t("pushDenied")}</p>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => void (subscribed ? unsubscribe() : subscribe())}
          >
            {subscribed ? <BellOff aria-hidden="true" /> : <Bell aria-hidden="true" />}
            {loading ? t("pushSaving") : subscribed ? t("pushDisable") : t("pushEnable")}
          </Button>
        )}
        {message && <p className="text-xs opacity-80" role="status" aria-live="polite">{message}</p>}
      </div>
    </>
  );
};

export default PublicPushSubscription;
