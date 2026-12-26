import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getSupabaseClient } from "@/lib/supabase";

type UpdateNotice = {
  id: string;
  title: string;
  published_at: string | null;
  kind: "article" | "announcement" | "wanted" | "missing";
};

const DISMISSED_KEY = "lssd-dismissed-public-updates";
const FIRST_VISIT_KEY = "lssd-public-updates-first-visit";

function readDismissed(): Set<string> {
  try {
    const stored = window.localStorage.getItem(DISMISSED_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : []);
  } catch {
    return new Set();
  }
}

const PublicUpdateNotifications = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    let active = true;
    let checking = false;
    const shownThisVisit = new Set<string>();
    let firstVisitAt: string | null;
    try {
      firstVisitAt = window.localStorage.getItem(FIRST_VISIT_KEY);
      if (!firstVisitAt) {
        firstVisitAt = new Date().toISOString();
        window.localStorage.setItem(FIRST_VISIT_KEY, firstVisitAt);
      }
    } catch {
      firstVisitAt = new Date().toISOString();
    }

    const checkUpdates = async () => {
      if (checking) return;
      checking = true;
      const [articles, announcements, wantedCases] = await Promise.all([
        client.from("media_press_releases")
          .select("id, title, published_at")
          .eq("status", "published")
          .order("published_at", { ascending: false })
          .limit(20),
        client.from("public_home_announcements")
          .select("id, title, published_at")
          .order("published_at", { ascending: false })
          .limit(20),
        client.from("public_wanted_cases")
          .select("id, person_name, case_number, case_type, published_at")
          .order("published_at", { ascending: false })
          .limit(20),
      ]);

      if (!active) return;
      const errors = [articles.error, announcements.error, wantedCases.error].filter(Boolean);
      if (errors.length) {
        errors.forEach((error) => console.error("Unable to load public update notifications:", error.message));
        checking = false;
        return;
      }

      const notices: UpdateNotice[] = [
        ...(articles.data ?? []).map((item) => ({
          id: item.id,
          title: item.title,
          published_at: item.published_at,
          kind: "article" as const,
        })),
        ...(announcements.data ?? []).map((item) => ({
          id: item.id,
          title: item.title,
          published_at: item.published_at,
          kind: "announcement" as const,
        })),
        ...(wantedCases.data ?? []).map((item) => ({
          id: item.id,
          title: `${item.case_number} · ${item.person_name}`,
          published_at: item.published_at,
          kind: item.case_type as "wanted" | "missing",
        })),
      ].filter((item) => item.published_at && item.published_at >= (firstVisitAt ?? ""));

      const dismissed = readDismissed();
      notices.forEach((item) => {
        const key = `${item.kind}:${item.id}`;
        if (dismissed.has(key) || shownThisVisit.has(key)) return;
        shownThisVisit.add(key);
        const isCase = item.kind === "wanted" || item.kind === "missing";
        const title = item.kind === "announcement"
          ? "Nové oznámení"
          : item.kind === "article"
            ? "Nový článek"
            : item.kind === "missing"
              ? "Nová pohřešovaná osoba"
              : "Nová hledaná osoba";
        const appearance = item.kind === "wanted"
          ? "border-l-4 border-l-rose-700 !bg-rose-50 !text-rose-950 dark:!bg-rose-950 dark:!text-rose-50"
          : item.kind === "missing"
            ? "border-l-4 border-l-amber-500 !bg-amber-50 !text-amber-950 dark:!bg-amber-950 dark:!text-amber-50"
            : item.kind === "announcement"
              ? "border-l-4 border-l-amber-500 !bg-amber-50 !text-amber-950 dark:!bg-amber-950 dark:!text-amber-50"
              : "border-l-4 border-l-sky-600 !bg-sky-50 !text-sky-950 dark:!bg-sky-950 dark:!text-sky-50";
        const saveDismissal = () => {
          dismissed.add(key);
          try {
            window.localStorage.setItem(DISMISSED_KEY, JSON.stringify([...dismissed]));
          } catch {
            // The notice remains dismissed for this visit even if browser storage is unavailable.
          }
        };
        toast(title, {
          id: `public-update-${key}`,
          className: appearance,
          description: item.title,
          duration: Infinity,
          onDismiss: saveDismissal,
          action: {
            label: "Zobrazit",
            onClick: () => navigate(isCase ? "/hledane-osoby" : item.kind === "announcement" ? "/#oznameni" : "/media"),
          },
        });
      });
      checking = false;
    };

    void checkUpdates();
    const intervalId = window.setInterval(() => void checkUpdates(), 60_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [navigate]);

  return null;
};

export default PublicUpdateNotifications;
