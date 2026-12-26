import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getSupabaseClient } from "@/lib/supabase";

type RecentItem = {
  id: string;
  title: string;
  published_at: string;
  article_format?: string;
  case_type?: "wanted" | "missing";
};

const STORAGE_KEY = "lssd-public-updates-checked-at";

const PublicUpdateNotifications = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    let active = true;
    let seenAfter: string | null = null;
    try {
      seenAfter = window.localStorage.getItem(STORAGE_KEY);
      if (!seenAfter) window.localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    } catch {
      seenAfter = new Date().toISOString();
    }

    let checking = false;
    let updateQueriesUnavailable = false;
    const checkForUpdates = async () => {
      if (checking || updateQueriesUnavailable) return;
      checking = true;
      const [articlesResult, casesResult] = await Promise.all([
        client
          .from("media_press_releases")
          .select("id, title, published_at, article_format")
          .eq("status", "published")
          .order("published_at", { ascending: false })
          .limit(5),
        client
          .from("public_wanted_cases")
          .select("id, person_name, case_number, case_type, published_at")
          .order("published_at", { ascending: false })
          .limit(5),
      ]);
      if (!active) return;
      if (articlesResult.error || casesResult.error) {
        if (articlesResult.error) console.error("Unable to check for new articles:", articlesResult.error.message);
        if (casesResult.error) console.error("Unable to check for new public cases:", casesResult.error.message);
        updateQueriesUnavailable = true;
        checking = false;
        return;
      }

      const articles = (articlesResult.data ?? []) as RecentItem[];
      const cases: RecentItem[] = (casesResult.data ?? []).map((item) => ({
        id: item.id,
        title: `${item.case_number} · ${item.person_name}`,
        published_at: item.published_at,
        case_type: item.case_type as RecentItem["case_type"],
      }));
      const newItems = seenAfter ? [
        ...articles.filter((item) => item.published_at > seenAfter),
        ...cases.filter((item) => item.published_at > seenAfter),
      ].sort((a, b) => b.published_at.localeCompare(a.published_at)) : [];

      for (const item of newItems) {
        if (item.case_type) {
          const missing = item.case_type === "missing";
          toast(missing ? "Nová pohřešovaná osoba" : "Nová hledaná osoba", {
            description: item.title,
            action: { label: "Zobrazit", onClick: () => navigate("/hledane-osoby") },
          });
        } else {
          const announcement = item.article_format === "announcement";
          toast(announcement ? "Nové oznámení" : "Nový článek", {
            description: item.title,
            action: { label: "Zobrazit", onClick: () => navigate("/media") },
          });
        }
      }

      seenAfter = new Date().toISOString();
      try {
        window.localStorage.setItem(STORAGE_KEY, seenAfter);
      } catch {
        // Notifications remain available for this visit even if the browser blocks storage.
      }
      checking = false;
    };

    void checkForUpdates();
    const intervalId = window.setInterval(() => void checkForUpdates(), 60_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [navigate]);

  return null;
};

export default PublicUpdateNotifications;
