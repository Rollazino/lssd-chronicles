import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";
import { AlertTriangle, ArrowLeft, Bell, Check, Clock3, Eye, Flame, LogOut, Pencil, Send, ShieldAlert, Snowflake, Star, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import SiteContentAdmin from "@/components/SiteContentAdmin";
import WebPermissionAdmin from "@/components/WebPermissionAdmin";
import WantedAdmin from "@/components/WantedAdmin";
import HomeAnnouncementAdmin from "@/components/HomeAnnouncementAdmin";
import { notifyApproval } from "@/lib/approval-notifications";
import { notifyPublicPush } from "@/lib/public-web-push";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  PRESS_RELEASE_IMAGE_BUCKET,
  type MediaArticleFormat,
  type MediaArticleSection,
  type MediaPressRelease,
} from "@/lib/supabase";
import { getRankOptions, MEDIA_RANKS } from "@/lib/ranks";

type MediaAdminProps = {
  activation?: boolean;
};

type AdminSection = "media" | "announcements" | "command" | "endofwatch" | "wanted" | "permissions";

type WebPermissions = {
  can_manage_media: boolean;
  can_manage_command: boolean;
  can_manage_end_of_watch: boolean;
  can_manage_wanted: boolean;
  can_manage_announcements: boolean;
};

type ReleaseForm = {
  title: string;
  date: string;
  category: string;
  excerpt: string;
  content: string;
  rank: string;
  authorName: string;
  articleFormat: MediaArticleFormat;
  isImportant: boolean;
  importantColor: string;
  importantIcon: string;
  sections: MediaArticleSection[];
};

const getToday = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const emptyForm = (): ReleaseForm => ({
  title: "",
  date: getToday(),
  category: "Oznámení",
  excerpt: "",
  content: "",
  rank: "",
  authorName: "",
  articleFormat: "standard",
  isImportant: false,
  importantColor: "sky",
  importantIcon: "alert-triangle",
  sections: [{ title: "", content: "", image_paths: [], accent_color: "slate" }],
});

const formatCategories: Record<MediaArticleFormat, string> = {
  standard: "Oznámení",
  holiday: "Oslavy a svátky",
  memorial: "Vzpomínkové dny",
  announcement: "Oznámení",
  warning: "Bezpečnostní upozornění",
};

const parseAuthor = (author: string) => {
  const signature = author.match(/^(.+?)\s*-\s*(.+)$/);
  return signature
    ? { rank: signature[1].trim(), authorName: signature[2].trim() }
    : { rank: "", authorName: author };
};

const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;
const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const statusLabels: Record<MediaPressRelease["status"], string> = {
  draft: "Koncept",
  pending: "Čeká na schválení",
  published: "Zveřejněno",
  rejected: "Vráceno k úpravě",
};

const statusVariants: Record<MediaPressRelease["status"], "secondary" | "default" | "destructive" | "outline"> = {
  draft: "outline",
  pending: "secondary",
  published: "default",
  rejected: "destructive",
};

const accentOptions = [
  { value: "slate", label: "Neutrální", swatch: "bg-slate-500" },
  { value: "sky", label: "Modrá", swatch: "bg-sky-500" },
  { value: "emerald", label: "Zelená", swatch: "bg-emerald-500" },
  { value: "amber", label: "Jantarová", swatch: "bg-amber-500" },
  { value: "rose", label: "Červená", swatch: "bg-rose-500" },
  { value: "violet", label: "Fialová", swatch: "bg-violet-500" },
];

const importantIconOptions = [
  { value: "alert-triangle", label: "Upozornění", Icon: AlertTriangle },
  { value: "snowflake", label: "Vločka", Icon: Snowflake },
  { value: "bell", label: "Zvonek", Icon: Bell },
  { value: "shield-alert", label: "Bezpečnostní štít", Icon: ShieldAlert },
  { value: "star", label: "Hvězda", Icon: Star },
  { value: "flame", label: "Plamen", Icon: Flame },
];

const MediaAdmin = ({ activation = false }: MediaAdminProps) => {
  const client = getSupabaseClient();
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<"admin" | "contributor" | null>(null);
  const [permissions, setPermissions] = useState<WebPermissions>({
    can_manage_media: false,
    can_manage_command: false,
    can_manage_end_of_watch: false,
    can_manage_wanted: false,
    can_manage_announcements: false,
  });
  const [activeSection, setActiveSection] = useState<AdminSection>("media");
  const [releases, setReleases] = useState<MediaPressRelease[]>([]);
  const [form, setForm] = useState<ReleaseForm>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<MediaPressRelease["status"] | null>(null);
  const [previewRelease, setPreviewRelease] = useState<MediaPressRelease | null>(null);
  const [existingImagePaths, setExistingImagePaths] = useState<string[]>([]);
  const [originalImagePaths, setOriginalImagePaths] = useState<string[]>([]);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [sectionSelectedImages, setSectionSelectedImages] = useState<Record<number, File[]>>({});
  const [previewSelectedImages, setPreviewSelectedImages] = useState<{ global: string[]; sections: Record<number, string[]> }>({
    global: [],
    sections: {},
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const rankOptions = getRankOptions(MEDIA_RANKS, form.rank);
  const categoryOptions = Array.from(new Set([
    ...releases.map((release) => release.category.trim()).filter(Boolean),
    form.category.trim(),
  ].filter(Boolean)));

  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;
    client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return;
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      setLoading(false);
    });

    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setError("");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client]);

  const loadReleases = useCallback(async () => {
    if (!client || !session) return;
    setError("");
    const { data, error: queryError } = await client
      .from("media_press_releases")
      .select("id, date, title, excerpt, category, content, author, article_format, is_important, important_color, important_icon, sections, status, created_by, created_at, image_paths, view_count")
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(`Zprávy se nepodařilo načíst: ${queryError.message}`);
      return;
    }

    setReleases((data ?? []) as MediaPressRelease[]);
  }, [client, session]);

  useEffect(() => {
    if (!client || !session) {
      setRole(null);
      setReleases([]);
      return;
    }

    let active = true;
    client
      .from("media_profiles")
      .select("role, can_manage_media, can_manage_command, can_manage_end_of_watch, can_manage_wanted, can_manage_announcements")
      .eq("id", session.user.id)
      .maybeSingle()
      .then(({ data, error: profileError }) => {
        if (!active) return;
        if (profileError) {
          setError(`Oprávnění se nepodařilo ověřit: ${profileError.message}`);
          setRole(null);
          return;
        }
        if (data?.role !== "admin" && data?.role !== "contributor") {
          setError("Účet nemá přiřazenou roli. Požádejte správce webu o kontrolu účtu.");
          setRole(null);
          return;
        }
        setRole(data.role);
        setPermissions({
          can_manage_media: data.can_manage_media,
          can_manage_command: data.can_manage_command,
          can_manage_end_of_watch: data.can_manage_end_of_watch,
          can_manage_wanted: data.can_manage_wanted,
          can_manage_announcements: data.can_manage_announcements,
        });
      });

    return () => {
      active = false;
    };
  }, [client, session]);

  const canManageMedia = role === "admin" || permissions.can_manage_media;
  const canManageCommand = role === "admin" || permissions.can_manage_command;
  const canManageEndOfWatch = role === "admin" || permissions.can_manage_end_of_watch;
  const canManageWanted = role === "admin" || permissions.can_manage_wanted;
  const canManageAnnouncements = role === "admin" || permissions.can_manage_announcements;

  useEffect(() => {
    if (role && canManageMedia) void loadReleases();
  }, [role, canManageMedia, loadReleases]);

  useEffect(() => {
    if (!role) return;
    if (activeSection === "media" && !canManageMedia) {
      setActiveSection(canManageAnnouncements ? "announcements" : canManageCommand ? "command" : canManageEndOfWatch ? "endofwatch" : canManageWanted ? "wanted" : "media");
    } else if (activeSection === "command" && !canManageCommand) {
      setActiveSection(canManageMedia ? "media" : canManageAnnouncements ? "announcements" : canManageEndOfWatch ? "endofwatch" : canManageWanted ? "wanted" : "media");
    } else if (activeSection === "endofwatch" && !canManageEndOfWatch) {
      setActiveSection(canManageMedia ? "media" : canManageAnnouncements ? "announcements" : canManageCommand ? "command" : canManageWanted ? "wanted" : "media");
    } else if (activeSection === "wanted" && !canManageWanted) {
      setActiveSection(canManageMedia ? "media" : canManageAnnouncements ? "announcements" : canManageCommand ? "command" : canManageEndOfWatch ? "endofwatch" : "media");
    } else if (activeSection === "announcements" && !canManageAnnouncements) {
      setActiveSection(canManageMedia ? "media" : canManageCommand ? "command" : canManageEndOfWatch ? "endofwatch" : canManageWanted ? "wanted" : "media");
    } else if (activeSection === "permissions" && role !== "admin") {
      setActiveSection(canManageMedia ? "media" : canManageAnnouncements ? "announcements" : canManageCommand ? "command" : canManageEndOfWatch ? "endofwatch" : "wanted");
    }
  }, [activeSection, canManageAnnouncements, canManageCommand, canManageEndOfWatch, canManageMedia, canManageWanted, role]);

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client) return;
    setSaving(true);
    setError("");
    const { error: signInError } = await client.auth.signInWithPassword({ email, password });
    if (signInError) setError(`Přihlášení se nezdařilo: ${signInError.message}`);
    setSaving(false);
  };

  const handlePasswordReset = async () => {
    if (!client || !email) {
      setError("Nejprve zadejte e-mailovou adresu.");
      return;
    }
    setError("");
    const { error: resetError } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/admin/activate`,
    });
    if (resetError) {
      setError(`Odkaz pro změnu hesla se nepodařilo odeslat: ${resetError.message}`);
      return;
    }
    setNotice("Pokud účet existuje, přijde na něj e-mail s odkazem pro nastavení hesla.");
  };

  const handlePasswordUpdate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client || !session) return;
    if (newPassword.length < 8) {
      setError("Heslo musí mít alespoň 8 znaků.");
      return;
    }
    setSaving(true);
    setError("");
    const { error: updateError } = await client.auth.updateUser({ password: newPassword });
    if (updateError) {
      setError(`Heslo se nepodařilo změnit: ${updateError.message}`);
    } else {
      const { error: signOutError } = await client.auth.signOut();
      if (signOutError) {
        setError(`Heslo bylo změněno, ale odhlášení se nezdařilo: ${signOutError.message}`);
        setSaving(false);
        return;
      }
      setNotice("Heslo bylo nastaveno. Nyní se můžete přihlásit.");
      navigate("/admin", { replace: true });
    }
    setSaving(false);
  };

  const handleSignOut = async () => {
    if (!client) return;
    const { error: signOutError } = await client.auth.signOut();
    if (signOutError) setError(`Odhlášení se nezdařilo: ${signOutError.message}`);
  };

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
    setEditingStatus(null);
    setExistingImagePaths([]);
    setOriginalImagePaths([]);
    setSelectedImages([]);
    setSectionSelectedImages({});
    setPreviewSelectedImages({ global: [], sections: {} });
  };

  const handleImageSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    const invalidFiles: string[] = [];
    const acceptedFiles = files.filter((file) => {
      if (!IMAGE_EXTENSIONS[file.type]) {
        invalidFiles.push(`${file.name}: povolené jsou pouze JPG, PNG, WebP a GIF obrázky.`);
        return false;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        invalidFiles.push(`${file.name}: jeden obrázek může mít nejvýše 10 MB.`);
        return false;
      }
      return true;
    });

    setError(invalidFiles.join(" "));
    if (acceptedFiles.length > 0) {
      setSelectedImages((current) => [...current, ...acceptedFiles]);
    }
  };

  const getImageUrl = (path: string) =>
    client?.storage.from(PRESS_RELEASE_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl ?? "";

  const persistRelease = async (status: MediaPressRelease["status"]) => {
    if (!client || !session) return;
    if (!form.rank.trim()) {
      setError("Zadejte hodnost autora.");
      return;
    }
    const authorNameParts = form.authorName.trim().split(/\s+/);
    if (authorNameParts.length < 2) {
      setError("U podpisu zadejte jméno i příjmení autora.");
      return;
    }
    const hasSections = ["memorial", "announcement", "warning"].includes(form.articleFormat);
    if (
      hasSections &&
      form.sections.some((section) => !section.title.trim() || !section.content.trim())
    ) {
      setError("Každá část článku musí mít vyplněný nadpis i text.");
      return;
    }
    const content = hasSections
      ? form.sections.map((section) => `${section.title.trim()}\n${section.content.trim()}`).join("\n\n")
      : form.content;
    if (content.length > 30000) {
      setError("Celkový text článku může mít nejvýše 30 000 znaků.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");

    const uploadedImagePaths: string[] = [];
    for (const file of selectedImages) {
      const extension = IMAGE_EXTENSIONS[file.type];
      const path = `${session.user.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await client.storage
        .from(PRESS_RELEASE_IMAGE_BUCKET)
        .upload(path, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        const cleanup = uploadedImagePaths.length > 0
          ? await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(uploadedImagePaths)
          : null;
        const cleanupMessage = cleanup?.error
          ? ` Nahrané soubory se navíc nepodařilo uklidit: ${cleanup.error.message}`
          : "";
        setError(`Obrázek ${file.name} se nepodařilo nahrát: ${uploadError.message}.${cleanupMessage}`);
        setSaving(false);
        return;
      }
      uploadedImagePaths.push(path);
    }

    const uploadedSectionImagePaths: Record<number, string[]> = {};
    for (const [sectionIndexString, files] of Object.entries(sectionSelectedImages)) {
      const sectionIndex = Number(sectionIndexString);
      uploadedSectionImagePaths[sectionIndex] = [];
      for (const file of files) {
        const extension = IMAGE_EXTENSIONS[file.type];
        const path = `${session.user.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await client.storage
          .from(PRESS_RELEASE_IMAGE_BUCKET)
          .upload(path, file, {
            cacheControl: "3600",
            contentType: file.type,
            upsert: false,
          });
        if (uploadError) {
          await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove([
            ...uploadedImagePaths,
            ...Object.values(uploadedSectionImagePaths).flat(),
          ]);
          setError(`Obrázek ${file.name} se nepodařilo nahrát: ${uploadError.message}.`);
          setSaving(false);
          return;
        }
        uploadedSectionImagePaths[sectionIndex].push(path);
      }
    }

    const values = {
      title: form.title,
      date: form.date,
      category: form.category,
      excerpt: form.excerpt,
      content,
      author: `${form.rank.trim()} - ${form.authorName.trim()}`,
      article_format: form.articleFormat,
      is_important: form.isImportant,
      important_color: form.importantColor,
      important_icon: form.importantIcon,
      sections: hasSections
        ? form.sections.map((section, sectionIndex) => ({
          title: section.title.trim(),
          content: section.content.trim(),
          accent_color: section.accent_color ?? "slate",
          image_paths: [
            ...(section.image_paths ?? []),
            ...(uploadedSectionImagePaths[sectionIndex] ?? []),
          ],
        }))
        : [],
      status,
      image_paths: [...existingImagePaths, ...uploadedImagePaths],
      ...(status === "published" && editingStatus !== "published"
        ? { published_at: new Date().toISOString() }
        : {}),
    };
    const shouldNotify = status === "published" && editingStatus !== "published";
    const result = editingId
      ? await client.from("media_press_releases").update(values).eq("id", editingId).select("id").single()
      : await client
          .from("media_press_releases")
          .insert({ ...values, created_by: session.user.id })
          .select("id")
          .single();

    if (result.error) {
      const allUploadedPaths = [
        ...uploadedImagePaths,
        ...Object.values(uploadedSectionImagePaths).flat(),
      ];
      const cleanup = allUploadedPaths.length > 0
        ? await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(allUploadedPaths)
        : null;
      const cleanupMessage = cleanup?.error
        ? ` Nahrané obrázky se navíc nepodařilo uklidit: ${cleanup.error.message}`
        : "";
      setError(`Zprávu se nepodařilo uložit: ${result.error.message}.${cleanupMessage}`);
      setSaving(false);
      return;
    }

    const removedImagePaths = originalImagePaths.filter((path) => !existingImagePaths.includes(path));
    if (removedImagePaths.length > 0) {
      const { error: removeError } = await client.storage
        .from(PRESS_RELEASE_IMAGE_BUCKET)
        .remove(removedImagePaths);
      if (removeError) {
        setError(`Zpráva byla uložena, ale některé odstraněné obrázky se nepodařilo odebrat z úložiště: ${removeError.message}`);
      }
    }

    if (editingId) {
      const currentSectionPaths = form.sections.flatMap((section) => section.image_paths ?? []);
      const removedSectionPaths = releases
        .find((release) => release.id === editingId)
        ?.sections.flatMap((section) => section.image_paths ?? [])
        .filter((path) => !currentSectionPaths.includes(path)) ?? [];
      if (removedSectionPaths.length > 0) {
        await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(removedSectionPaths);
      }
    }

    setNotice(
      status === "published"
        ? "Zveřejněná zpráva byla aktualizována."
        : status === "pending"
          ? "Zpráva byla odeslána ke schválení."
          : "Koncept byl uložen.",
    );
    resetForm();
    await loadReleases();
    if (shouldNotify) {
      const notificationError = await notifyPublicPush(client, "article", result.data.id);
      if (notificationError) {
        setError(`Zpráva byla zveřejněna, ale push oznámení se nepodařilo odeslat: ${notificationError}`);
      }
    }
    if (status === "pending") {
      const notificationError = await notifyApproval(client, "media", result.data.id);
      if (notificationError) {
        setError((current) => [
          current,
          `Zpráva byla uložena, ale upozornění na Discord se nepodařilo odeslat: ${notificationError}`,
        ].filter(Boolean).join(" "));
      }
    }
    setSaving(false);
  };

  const updateStatus = async (release: MediaPressRelease, status: "published" | "rejected") => {
    if (!client) return;
    setError("");
    const { error: updateError } = await client
      .from("media_press_releases")
      .update({
        status,
        ...(status === "published" ? { published_at: new Date().toISOString() } : {}),
      })
      .eq("id", release.id);
    if (updateError) {
      setError(`Stav zprávy se nepodařilo změnit: ${updateError.message}`);
      return;
    }
    setNotice(status === "published" ? "Zpráva byla zveřejněna." : "Zpráva byla vrácena autorovi k úpravě.");
    await loadReleases();
    if (status === "published" && release.status !== "published") {
      const notificationError = await notifyPublicPush(client, "article", release.id);
      if (notificationError) {
        setError(`Zpráva byla zveřejněna, ale push oznámení se nepodařilo odeslat: ${notificationError}`);
      }
    }
  };

  const deleteRelease = async (release: MediaPressRelease) => {
    const description = release.status === "published" ? "zveřejněnou zprávu" : "zprávu";
    if (!client || !window.confirm(`Opravdu chcete odstranit ${description} „${release.title}“? Tato akce je nevratná.`)) return;
    setError("");
    const { error: deleteError } = await client
      .from("media_press_releases")
      .delete()
      .eq("id", release.id);
    if (deleteError) {
      setError(`Zprávu se nepodařilo odstranit: ${deleteError.message}`);
      return;
    }
    if (release.image_paths.length > 0) {
      const { error: removeError } = await client.storage
        .from(PRESS_RELEASE_IMAGE_BUCKET)
        .remove(release.image_paths);
      if (removeError) {
        setError(`Zpráva byla odstraněna, ale její obrázky se nepodařilo odebrat z úložiště: ${removeError.message}`);
        await loadReleases();
        return;
      }
    }
    setNotice("Zpráva byla odstraněna.");
    await loadReleases();
  };

  const editRelease = (release: MediaPressRelease) => {
    const parsedAuthor = parseAuthor(release.author);
    setEditingId(release.id);
    setEditingStatus(release.status);
    setForm({
      title: release.title,
      date: release.date,
      category: release.category,
      excerpt: release.excerpt,
      content: release.content,
      ...parsedAuthor,
      articleFormat: release.article_format ?? "standard",
      isImportant: release.is_important ?? false,
      importantColor: release.important_color ?? "sky",
      importantIcon: release.important_icon ?? "alert-triangle",
      sections: release.sections?.length
        ? release.sections.map((section) => ({
            ...section,
            image_paths: section.image_paths ?? [],
            accent_color: section.accent_color ?? "slate",
          }))
        : [{ title: "", content: "", image_paths: [], accent_color: "slate" }],
    });
    setExistingImagePaths(release.image_paths);
    setOriginalImagePaths(release.image_paths);
    setSelectedImages([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!isSupabaseConfigured) {
    return (
      <AdminShell>
        <Card>
          <CardHeader>
            <CardTitle>Admin panel Media není nakonfigurovaný</CardTitle>
            <CardDescription>
              Pro přihlášení je potřeba nastavit Supabase URL a veřejný klíč podle návodu v souboru supabase/README.md.
            </CardDescription>
          </CardHeader>
        </Card>
      </AdminShell>
    );
  }

  if (loading) {
    return <AdminShell><p className="text-center text-muted-foreground">Načítám přihlášení…</p></AdminShell>;
  }

  if (activation) {
    return (
      <AdminShell>
        <Card className="mx-auto max-w-lg">
          <CardHeader>
            <CardTitle>Nastavit nové heslo</CardTitle>
            <CardDescription>Po nastavení hesla se přihlaste do správy webu.</CardDescription>
          </CardHeader>
          <CardContent>
            {session ? (
              <form className="space-y-4" onSubmit={handlePasswordUpdate}>
                <div className="space-y-2">
                  <Label htmlFor="new-password">Nové heslo</Label>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />
                </div>
                <Button type="submit" disabled={saving}>{saving ? "Ukládám…" : "Nastavit heslo"}</Button>
              </form>
            ) : (
              <p className="text-sm text-muted-foreground">
                Odkaz pro nastavení hesla není platný nebo vypršel. Požádejte o nový odkaz na přihlašovací stránce.
              </p>
            )}
          </CardContent>
        </Card>
        <Feedback error={error} notice={notice} />
      </AdminShell>
    );
  }

  if (!session) {
    return (
      <AdminShell>
        <Card className="mx-auto max-w-lg">
          <CardHeader>
            <CardTitle>Přihlášení do správy webu</CardTitle>
            <CardDescription>Účty vytváří správce. Veřejná registrace není povolena.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSignIn}>
              <div className="space-y-2">
                <Label htmlFor="login-email">E-mail</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="login-password">Heslo</Label>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={saving}>{saving ? "Přihlašuji…" : "Přihlásit se"}</Button>
                <Button type="button" variant="link" onClick={() => void handlePasswordReset()}>
                  Zapomenuté heslo
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        <Feedback error={error} notice={notice} />
      </AdminShell>
    );
  }

  if (!role) {
    return (
      <AdminShell>
        <Card className="mx-auto max-w-lg">
          <CardHeader><CardTitle>Ověřuji oprávnění</CardTitle></CardHeader>
          <CardContent><p className="text-sm text-muted-foreground">{error || "Načítám účet…"}</p></CardContent>
        </Card>
        <Feedback error={error} notice={notice} />
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge variant="outline" className="mb-3">{role === "admin" ? "Správce" : "Přispěvatel"}</Badge>
            <h1 className="text-3xl font-bold text-primary">Správa webu</h1>
            <p className="mt-2 text-sm text-muted-foreground">{session.user.email}</p>
          </div>
          <Button variant="outline" onClick={() => void handleSignOut()}>
            <LogOut className="mr-2 h-4 w-4" /> Odhlásit se
          </Button>
        </div>

        <nav className="flex flex-wrap gap-2" aria-label="Části správy webu">
          {canManageMedia && (
            <Button type="button" variant={activeSection === "media" ? "default" : "outline"} onClick={() => setActiveSection("media")}>
              Média
            </Button>
          )}
          {canManageAnnouncements && (
            <Button type="button" variant={activeSection === "announcements" ? "default" : "outline"} onClick={() => setActiveSection("announcements")}>
              Oznámení úvodní stránky
            </Button>
          )}
          {canManageCommand && (
            <Button type="button" variant={activeSection === "command" ? "default" : "outline"} onClick={() => setActiveSection("command")}>
              Command
            </Button>
          )}
          {canManageEndOfWatch && (
            <Button type="button" variant={activeSection === "endofwatch" ? "default" : "outline"} onClick={() => setActiveSection("endofwatch")}>
              End of Watch
            </Button>
          )}
          {canManageWanted && (
            <Button type="button" variant={activeSection === "wanted" ? "default" : "outline"} onClick={() => setActiveSection("wanted")}>
              Hledané osoby
            </Button>
          )}
          {role === "admin" && (
            <Button type="button" variant={activeSection === "permissions" ? "default" : "outline"} onClick={() => setActiveSection("permissions")}>
              Oprávnění účtů
            </Button>
          )}
        </nav>

        {activeSection === "media" && canManageMedia && (
          <>
        <Card>
          <CardHeader>
            <CardTitle>
              {editingStatus === "published"
                ? "Upravit zveřejněnou tiskovou zprávu"
                : editingId
                  ? "Upravit tiskovou zprávu"
                  : "Nová tisková zpráva"}
            </CardTitle>
            <CardDescription>
              {editingStatus === "published"
                ? "Uložené změny se ihned projeví u zveřejněné zprávy."
                : "Uložený koncept není veřejný. Odeslaná zpráva se zobrazí na Media až po schválení správcem."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-5"
              onSubmit={(event) => {
                event.preventDefault();
                void persistRelease(editingStatus === "published" ? "published" : "pending");
              }}
            >
              <div className="grid gap-5 md:grid-cols-2">
                <Field label="Formát článku" id="release-format">
                  <select
                    id="release-format"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form.articleFormat}
                    onChange={(event) => {
                      const articleFormat = event.target.value as MediaArticleFormat;
                      const currentlyUsesSections = ["memorial", "announcement", "warning"].includes(form.articleFormat);
                      const nextUsesSections = ["memorial", "announcement", "warning"].includes(articleFormat);
                      setForm({
                        ...form,
                        articleFormat,
                        category: formatCategories[articleFormat],
                        content: currentlyUsesSections && !nextUsesSections
                          ? form.sections.map((section) => section.content).filter(Boolean).join("\n\n")
                          : form.content,
                        sections: !currentlyUsesSections && nextUsesSections && form.content
                          ? [{ title: "", content: form.content, image_paths: [], accent_color: "slate" }]
                          : form.sections.map((section) => ({
                              ...section,
                              image_paths: section.image_paths ?? [],
                              accent_color: section.accent_color ?? "slate",
                            })),
                      });
                    }}
                  >
                    <option value="standard">Běžná tisková zpráva</option>
                    <option value="holiday">Svátek a přání</option>
                    <option value="memorial">Vzpomínkový článek</option>
                    <option value="announcement">Oznámení s galerií</option>
                    <option value="warning">Bezpečnostní upozornění</option>
                  </select>
                </Field>
                <Field label="Nadpis" id="release-title">
                  <Input
                    id="release-title"
                    maxLength={180}
                    required
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                  />
                </Field>
                <Field label="Datum" id="release-date">
                  <Input
                    id="release-date"
                    type="date"
                    required
                    value={form.date}
                    onChange={(event) => setForm({ ...form, date: event.target.value })}
                  />
                </Field>
                <Field label="Kategorie" id="release-category">
                  <select
                    id="release-category"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    required
                    value={form.category}
                    onChange={(event) => setForm({ ...form, category: event.target.value })}
                  >
                    {categoryOptions.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Hodnost autora" id="release-rank">
                  <select
                    id="release-rank"
                    required
                    value={form.rank}
                    onChange={(event) => setForm({ ...form, rank: event.target.value })}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="" disabled>Vyberte hodnost</option>
                      <option value="" disabled>Vyberte hodnost</option>
                    {rankOptions.map((rank) => (
                      <option key={rank} value={rank}>
                        {rank}{!MEDIA_RANKS.includes(rank) ? " (stávající hodnost)" : ""}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Jméno a příjmení autora" id="release-author-name">
                  <Input
                    id="release-author-name"
                    maxLength={75}
                    placeholder="Např. Jayden Sinns"
                    required
                    value={form.authorName}
                    onChange={(event) => setForm({ ...form, authorName: event.target.value })}
                  />
                </Field>
              </div>
              <div className="flex items-center gap-3 rounded-lg border p-4">
                <Switch
                  id="release-important"
                  checked={form.isImportant}
                  onCheckedChange={(isImportant) => setForm({ ...form, isImportant })}
                />
                <div>
                  <Label htmlFor="release-important">Důležitý článek</Label>
                  <p className="text-sm text-muted-foreground">Zvýrazní článek na veřejné stránce.</p>
                </div>
              </div>
              {form.isImportant && (
                <div className="grid gap-5 rounded-lg border p-4 md:grid-cols-2">
                  <Field label="Barva důležitého článku" id="important-color">
                    <select
                      id="important-color"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={form.importantColor}
                      onChange={(event) => setForm({ ...form, importantColor: event.target.value })}
                    >
                      {accentOptions.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Symbol důležitého článku" id="important-icon">
                    <select
                      id="important-icon"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={form.importantIcon}
                      onChange={(event) => setForm({ ...form, importantIcon: event.target.value })}
                    >
                      {importantIconOptions.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}
              <Field label="Krátký popis" id="release-excerpt">
                <Textarea
                  id="release-excerpt"
                  maxLength={600}
                  rows={3}
                  required
                  value={form.excerpt}
                  onChange={(event) => setForm({ ...form, excerpt: event.target.value })}
                />
              </Field>
              {["standard", "holiday"].includes(form.articleFormat) ? (
                <Field
                  label={form.articleFormat === "holiday" ? "Text přání / svátečního článku" : "Text tiskové zprávy"}
                  id="release-content"
                >
                  <Textarea
                    id="release-content"
                    maxLength={30000}
                    rows={12}
                    required
                    value={form.content}
                    onChange={(event) => setForm({ ...form, content: event.target.value })}
                  />
                  <p className="text-xs text-muted-foreground">Nový odstavec vytvoříte prázdným řádkem.</p>
                </Field>
              ) : (
                <div className="space-y-4">
                  <div>
                    <h3 className="font-medium text-primary">
                      {form.articleFormat === "warning"
                        ? "Bezpečnostní tematické bloky"
                        : form.articleFormat === "memorial"
                          ? "Vzpomínkové části"
                          : "Části oznámení"}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Každá část se na webu zobrazí jako samostatný blok. Fotografie přidejte níže.
                    </p>
                  </div>
                  {form.sections.map((section, index) => (
                    <div key={index} className="space-y-3 rounded-lg border p-4">
                      <Field label={`Nadpis části ${index + 1}`} id={`release-section-title-${index}`}>
                        <Input
                          id={`release-section-title-${index}`}
                          maxLength={180}
                          required
                          value={section.title}
                          onChange={(event) => setForm({
                            ...form,
                            sections: form.sections.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, title: event.target.value } : item
                            ),
                          })}
                        />
                      </Field>
                      <Field label={`Text části ${index + 1}`} id={`release-section-content-${index}`}>
                        <Textarea
                          id={`release-section-content-${index}`}
                          maxLength={12000}
                          rows={5}
                          required
                          value={section.content}
                          onChange={(event) => setForm({
                            ...form,
                            sections: form.sections.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, content: event.target.value } : item
                            ),
                          })}
                        />
                      </Field>
                      <Field label={`Barva části ${index + 1}`} id={`release-section-color-${index}`}>
                        <select
                          id={`release-section-color-${index}`}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                          value={section.accent_color ?? "slate"}
                          onChange={(event) => setForm({
                            ...form,
                            sections: form.sections.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, accent_color: event.target.value } : item
                            ),
                          })}
                        >
                          {accentOptions.map((option) => (
                            <option key={option.value} value={option.value}>{option.label}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label={`Fotografie části ${index + 1}`} id={`release-section-images-${index}`}>
                        <Input
                          id={`release-section-images-${index}`}
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          multiple
                          disabled={saving}
                          onChange={(event) => {
                            const files = Array.from(event.currentTarget.files ?? []);
                            event.currentTarget.value = "";
                            const accepted = files.filter((file) =>
                              IMAGE_EXTENSIONS[file.type] && file.size <= MAX_IMAGE_SIZE_BYTES
                            );
                            setSectionSelectedImages((current) => ({
                              ...current,
                              [index]: [...(current[index] ?? []), ...accepted],
                            }));
                          }}
                        />
                      </Field>
                      {((section.image_paths?.length ?? 0) > 0 || (sectionSelectedImages[index]?.length ?? 0) > 0) && (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {(section.image_paths ?? []).map((path, imageIndex) => (
                            <div key={path} className="space-y-2">
                              <img src={getImageUrl(path)} alt={`Fotografie části ${index + 1}`} className="h-28 w-full rounded-md border object-cover" />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setForm({
                                  ...form,
                                  sections: form.sections.map((item, itemIndex) =>
                                    itemIndex === index
                                      ? { ...item, image_paths: (item.image_paths ?? []).filter((itemPath) => itemPath !== path) }
                                      : item
                                  ),
                                })}
                              >
                                Odebrat fotografii {imageIndex + 1}
                              </Button>
                            </div>
                          ))}
                          {(sectionSelectedImages[index] ?? []).map((file, fileIndex) => (
                            <div key={`${file.name}-${file.lastModified}`} className="flex items-center justify-between gap-2 rounded border p-2 text-sm">
                              <span className="truncate">{file.name}</span>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setSectionSelectedImages((current) => ({
                                  ...current,
                                  [index]: (current[index] ?? []).filter((_, itemIndex) => itemIndex !== fileIndex),
                                }))}
                              >
                                Odebrat
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                      {form.sections.length > 1 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setForm({
                            ...form,
                            sections: form.sections.filter((_, itemIndex) => itemIndex !== index),
                          })}
                        >
                          Odebrat část
                        </Button>
                      )}
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setForm({
                      ...form,
                      sections: [...form.sections, { title: "", content: "", image_paths: [], accent_color: "slate" }],
                    })}
                  >
                    Přidat další část
                  </Button>
                </div>
              )}
              {["standard", "holiday"].includes(form.articleFormat) && <Field label="Fotografie ke zprávě" id="release-images">
                <Input
                  id="release-images"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  disabled={saving}
                  onChange={handleImageSelection}
                />
                <p className="text-xs text-muted-foreground">
                  Počet obrázků není omezený. Podporujeme JPG, PNG, WebP a GIF do 10 MB na soubor.
                </p>
              </Field>}
              {(existingImagePaths.length > 0 || selectedImages.length > 0) && (
                <div className="space-y-4">
                  {existingImagePaths.length > 0 && (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {existingImagePaths.map((path, index) => (
                        <div key={path} className="space-y-2">
                          <img
                            src={getImageUrl(path)}
                            alt={`Fotografie ${index + 1}`}
                            className="h-32 w-full rounded-md border object-cover"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={saving}
                            onClick={() => setExistingImagePaths((current) => current.filter((item) => item !== path))}
                          >
                            Odebrat fotografii {index + 1}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  {selectedImages.length > 0 && (
                    <ul className="space-y-2 text-sm">
                      {selectedImages.map((file, index) => (
                        <li key={`${file.name}-${file.lastModified}-${index}`} className="flex items-center justify-between gap-3">
                          <span className="truncate">{file.name} ({(file.size / (1024 * 1024)).toFixed(1)} MB)</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={saving}
                            onClick={() => setSelectedImages((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                          >
                            Odebrat
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => {
                    const globalUrls = selectedImages.map((file) => URL.createObjectURL(file));
                    const sectionUrls: Record<number, string[]> = {};
                    form.sections.forEach((_, index) => {
                      sectionUrls[index] = (sectionSelectedImages[index] ?? []).map((file) => URL.createObjectURL(file));
                    });
                    setPreviewSelectedImages({ global: globalUrls, sections: sectionUrls });
                    setPreviewRelease({
                      id: editingId ?? "draft-preview",
                      date: form.date,
                      title: form.title,
                      excerpt: form.excerpt,
                      category: form.category,
                      content: form.content,
                      author: `${form.rank.trim()} - ${form.authorName.trim()}`,
                      article_format: form.articleFormat,
                      is_important: form.isImportant,
                      important_color: form.importantColor,
                      important_icon: form.importantIcon,
                      sections: form.sections.map((section, index) => ({
                        ...section,
                        image_paths: [
                          ...(section.image_paths ?? []),
                        ],
                        images: sectionUrls[index] ?? [],
                      })) as MediaArticleSection[],
                      status: "draft",
                      image_paths: existingImagePaths,
                      created_by: session.user.id,
                      created_at: "",
                    });
                  }}
                >
                  <Eye className="mr-2 h-4 w-4" /> Náhled článku
                </Button>
                <Button type="submit" disabled={saving}>
                  <Send className="mr-2 h-4 w-4" />
                  {saving
                    ? editingStatus === "published" ? "Aktualizuji…" : "Odesílám…"
                    : editingStatus === "published" ? "Aktualizovat zveřejněnou zprávu" : "Odeslat ke schválení"}
                </Button>
                {editingStatus !== "published" && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving}
                    onClick={(event) => {
                      if (event.currentTarget.form?.reportValidity()) void persistRelease("draft");
                    }}
                  >
                    Uložit koncept
                  </Button>
                )}
                {editingId && <Button type="button" variant="ghost" onClick={resetForm}>Zrušit úpravy</Button>}
              </div>
            </form>
          </CardContent>
        </Card>

        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold text-primary">
              {role === "admin" ? "Zprávy ke správě" : "Moje zprávy"}
            </h2>
            <Button type="button" variant="outline" onClick={() => void loadReleases()}>Obnovit</Button>
          </div>
          {releases.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Zatím tu nejsou žádné zprávy.</CardContent></Card>
          ) : releases.map((release) => (
            <Card key={release.id}>
              <CardContent
                className={`flex flex-col gap-4 p-5 md:flex-row md:items-start md:justify-between ${release.is_important ? "border-l-4" : ""}`}
                style={release.is_important ? { borderLeftColor: ({
                  slate: "#64748b", sky: "#0ea5e9", emerald: "#10b981", amber: "#f59e0b", rose: "#f43f5e", violet: "#8b5cf6",
                } as Record<string, string>)[release.important_color ?? "sky"] } : undefined}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={statusVariants[release.status]}>{statusLabels[release.status]}</Badge>
                    {release.is_important && <Badge variant="outline">Důležité</Badge>}
                    <span className="text-sm text-muted-foreground">{new Date(`${release.date}T00:00:00`).toLocaleDateString("cs-CZ")}</span>
                  </div>
                  <h3 className="font-semibold text-primary">{release.title}</h3>
                  <p className="text-sm text-muted-foreground">{release.excerpt}</p>
                  {role === "admin" && <p className="text-xs text-muted-foreground">Autor: {release.author}</p>}
                  {release.status === "published" && (
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Eye className="h-3.5 w-3.5" /> Zobrazení: {release.view_count ?? 0}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(role === "admin" || release.created_by === session.user.id) && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setPreviewRelease(release)}>
                      <Eye className="mr-2 h-4 w-4" /> Náhled
                    </Button>
                  )}
                  {(role === "admin" ||
                    (release.created_by === session.user.id && release.status !== "published")) && (
                    <Button type="button" variant="outline" size="sm" onClick={() => editRelease(release)}>
                      <Pencil className="mr-2 h-4 w-4" />
                      {release.status === "published" ? "Upravit zveřejněnou" : "Upravit"}
                    </Button>
                  )}
                  {role === "admin" && release.status === "pending" && (
                    <>
                      <Button type="button" size="sm" onClick={() => void updateStatus(release, "published")}>
                        <Check className="mr-2 h-4 w-4" /> Schválit
                      </Button>
                      <Button type="button" variant="destructive" size="sm" onClick={() => void updateStatus(release, "rejected")}>
                        <X className="mr-2 h-4 w-4" /> Vrátit
                      </Button>
                    </>
                  )}
                  {role === "admin" && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => void deleteRelease(release)}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      {release.status === "published" ? "Smazat zveřejněnou" : "Smazat"}
                    </Button>
                  )}
                  {release.status === "pending" && <Clock3 className="mt-2 hidden h-4 w-4 text-muted-foreground sm:block" aria-hidden="true" />}
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
        <Dialog
          open={previewRelease !== null}
          onOpenChange={(open) => {
            if (!open) setPreviewRelease(null);
          }}
        >
          <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Náhled tiskové zprávy</DialogTitle>
              <DialogDescription>
                Takto bude zpráva vypadat na veřejné stránce Media po schválení.
              </DialogDescription>
            </DialogHeader>
            {previewRelease && (
              <article
                className={`space-y-5 rounded-lg p-2 ${previewRelease.is_important ? "border-t-4 p-5" : ""}`}
                style={previewRelease.is_important ? { borderTopColor: ({
                  slate: "#64748b", sky: "#0ea5e9", emerald: "#10b981", amber: "#f59e0b", rose: "#f43f5e", violet: "#8b5cf6",
                } as Record<string, string>)[previewRelease.important_color ?? "sky"] } : undefined}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <Badge variant="secondary">{previewRelease.category}</Badge>
                  {previewRelease.is_important && (() => {
                    const Icon = importantIconOptions.find((option) => option.value === (previewRelease.important_icon ?? "alert-triangle"))?.Icon ?? AlertTriangle;
                    return <Badge variant="outline" className="gap-1"><Icon className="h-3.5 w-3.5" />Důležité</Badge>;
                  })()}
                  <span className="text-sm text-muted-foreground">
                    {new Date(`${previewRelease.date}T00:00:00`).toLocaleDateString("cs-CZ")}
                  </span>
                </div>
                <h2 className="text-2xl font-semibold text-primary">{previewRelease.title}</h2>
                <p className="text-muted-foreground">{previewRelease.excerpt}</p>
                {previewRelease.sections?.length ? (
                  <div className="space-y-4 leading-relaxed text-muted-foreground">
                    {previewRelease.sections.map((section, index) => (
                      <section
                        key={`${section.title}-${index}`}
                        className="space-y-3 rounded-xl border border-border bg-background/80 p-5"
                      >
                        <h3 className="text-lg font-semibold text-primary">
                          {section.title}
                        </h3>
                        {(section.content ?? "").split("\n\n").map((paragraph, paragraphIndex) => (
                          <p key={paragraphIndex}>{paragraph}</p>
                        ))}
                        {((section.images?.length ?? 0) > 0 || (section.image_paths?.length ?? 0) > 0) && (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {(section.image_paths ?? []).map((path) => (
                              <img key={path} src={getImageUrl(path)} alt={section.title} className="h-auto max-h-[400px] w-full rounded-lg border object-contain" />
                            ))}
                            {(section.images ?? []).map((src, imageIndex) => (
                              <img key={`${src}-${imageIndex}`} src={src} alt={section.title} className="h-auto max-h-[400px] w-full rounded-lg border object-contain" />
                            ))}
                          </div>
                        )}
                      </section>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4 leading-relaxed text-muted-foreground">
                    {previewRelease.content.split("\n\n").map((paragraph, index, paragraphs) => (
                      <p
                        key={index}
                        className={index === paragraphs.length - 1 ? "font-semibold text-primary" : undefined}
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>
                )}
                {(previewRelease.image_paths.length > 0 || previewSelectedImages.global.length > 0) && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {previewRelease.image_paths.map((path, index) => (
                      <img
                        key={path}
                        src={getImageUrl(path)}
                        alt={`${previewRelease.title} – fotografie ${index + 1}`}
                        className="h-auto max-h-[500px] w-full rounded-lg border object-contain"
                      />
                    ))}
                    {previewSelectedImages.global.map((src, index) => (
                      <img
                        key={`${src}-${index}`}
                        src={src}
                        alt={`${previewRelease.title} – nová fotografie ${index + 1}`}
                        className="h-auto max-h-[500px] w-full rounded-lg border object-contain"
                      />
                    ))}
                  </div>
                )}
                <p className="text-right text-sm italic text-primary">Autor: {previewRelease.author}</p>
              </article>
            )}
          </DialogContent>
        </Dialog>
        <Feedback error={error} notice={notice} />
          </>
        )}

        {activeSection === "command" && canManageCommand && client && session && (
          <SiteContentAdmin
            client={client}
            userId={session.user.id}
            section="command"
            canEdit={permissions.can_manage_command || role === "admin"}
            isAdmin={role === "admin"}
          />
        )}

        {activeSection === "endofwatch" && canManageEndOfWatch && client && session && (
          <SiteContentAdmin
            client={client}
            userId={session.user.id}
            section="endofwatch"
            canEdit={permissions.can_manage_end_of_watch || role === "admin"}
            isAdmin={role === "admin"}
          />
        )}

        {activeSection === "wanted" && canManageWanted && client && session && (
          <WantedAdmin client={client} userId={session.user.id} isAdmin={role === "admin"} />
        )}

        {activeSection === "permissions" && role === "admin" && client && (
          <WebPermissionAdmin client={client} />
        )}

        {activeSection === "announcements" && canManageAnnouncements && client && session && (
          <HomeAnnouncementAdmin client={client} userId={session.user.id} isAdmin={role === "admin"} />
        )}

        {!canManageMedia && !canManageAnnouncements && !canManageCommand && !canManageEndOfWatch && !canManageWanted && (
          <Card>
            <CardHeader>
              <CardTitle>Účet zatím nemá přiřazený přístup</CardTitle>
              <CardDescription>Požádejte správce webu, aby vám povolil příslušnou část správy.</CardDescription>
            </CardHeader>
          </Card>
        )}
      </div>
    </AdminShell>
  );
};

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function Feedback({ error, notice }: { error: string; notice: string }) {
  return (
    <>
      {error && <p role="alert" className="mx-auto mt-4 max-w-5xl text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="mx-auto mt-4 max-w-5xl text-sm text-primary">{notice}</p>}
    </>
  );
}

function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="container mx-auto min-h-[60vh] px-4 py-12">
      <div className="mx-auto mb-6 max-w-5xl">
        <Button asChild variant="ghost" size="sm">
          <Link to="/"><ArrowLeft className="mr-2 h-4 w-4" /> Zpět na hlavní stránku</Link>
        </Button>
      </div>
      {children}
    </main>
  );
}

export default MediaAdmin;
