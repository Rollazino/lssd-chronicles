import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { useMemo } from "react";
import { Check, Clock3, Eye, Pencil, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { notifyApproval } from "@/lib/approval-notifications";
import { notifyPublicPush } from "@/lib/public-web-push";
import { PRESS_RELEASE_IMAGE_BUCKET } from "@/lib/supabase";
import { type HomeAnnouncement, type HomeAnnouncementPriority, type HomeAnnouncementStatus } from "@/lib/home-announcements";

type Props = {
  client: SupabaseClient;
  userId: string;
  isAdmin: boolean;
};

type AnnouncementForm = {
  title: string;
  date: string;
  excerpt: string;
  content: string;
  author: string;
  priority: HomeAnnouncementPriority;
};

const today = () => new Date().toLocaleDateString("en-CA");
const emptyForm = (): AnnouncementForm => ({
  title: "",
  date: today(),
  excerpt: "",
  content: "",
  author: "",
  priority: "medium",
});

const statusLabels: Record<HomeAnnouncementStatus, string> = {
  draft: "Koncept",
  pending: "Čeká na schválení",
  published: "Zveřejněno",
  rejected: "Vráceno k úpravě",
};

const allowedImageTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const maxImageSize = 10 * 1024 * 1024;
const maxImages = 8;

const HomeAnnouncementAdmin = ({ client, userId, isAdmin }: Props) => {
  const [items, setItems] = useState<HomeAnnouncement[]>([]);
  const [form, setForm] = useState<AnnouncementForm>(emptyForm());
  const [editing, setEditing] = useState<HomeAnnouncement | null>(null);
  const [retainedImagePaths, setRetainedImagePaths] = useState<string[]>([]);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const imagePreviews = useMemo(() => selectedImages.map((file) => URL.createObjectURL(file)), [selectedImages]);
  useEffect(() => () => imagePreviews.forEach((url) => URL.revokeObjectURL(url)), [imagePreviews]);

  const loadAnnouncements = useCallback(async () => {
    setError("");
    const { data, error: queryError } = await client
      .from("home_announcements")
      .select("id, title, date, excerpt, content, author, priority, image_paths, status, view_count, published_at, created_by, created_at")
      .order("created_at", { ascending: false });
    if (queryError) {
      setError(`Oznámení se nepodařilo načíst: ${queryError.message}`);
    } else {
      setItems((data ?? []) as HomeAnnouncement[]);
    }
    setLoading(false);
  }, [client]);

  useEffect(() => { void loadAnnouncements(); }, [loadAnnouncements]);

  const clearForm = () => {
    setForm(emptyForm());
    setEditing(null);
    setRetainedImagePaths([]);
    setSelectedImages([]);
    setShowPreview(false);
  };

  const selectImages = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    const invalid = files.filter((file) => !allowedImageTypes[file.type] || file.size > maxImageSize);
    const valid = files.filter((file) => allowedImageTypes[file.type] && file.size <= maxImageSize);
    if (invalid.length) setError("Nahrát lze JPG, PNG, WebP nebo GIF do velikosti 10 MB na obrázek.");
    else setError("");
    setSelectedImages((current) => [...current, ...valid].slice(0, maxImages - retainedImagePaths.length));
  };

  const publicImageUrl = (path: string) =>
    client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;

  const save = async (event: FormEvent<HTMLFormElement>, status: HomeAnnouncementStatus) => {
    event.preventDefault();
    if (!form.author.trim()) {
      setError("Uveďte autora oznámení.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");

    const uploadedPaths: string[] = [];
    for (const file of selectedImages) {
      const path = `${userId}/announcements/${crypto.randomUUID()}.${allowedImageTypes[file.type]}`;
      const { error: uploadError } = await client.storage
        .from(PRESS_RELEASE_IMAGE_BUCKET)
        .upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false });
      if (uploadError) {
        const cleanup = uploadedPaths.length
          ? await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(uploadedPaths)
          : null;
        const cleanupMessage = cleanup?.error
          ? ` Již nahrané soubory se navíc nepodařilo odstranit: ${cleanup.error.message}`
          : "";
        setError(`Obrázek ${file.name} se nepodařilo nahrát: ${uploadError.message}.${cleanupMessage}`);
        setSaving(false);
        return;
      }
      uploadedPaths.push(path);
    }

    const values = {
      ...form,
      title: form.title.trim(),
      excerpt: form.excerpt.trim(),
      content: form.content.trim(),
      author: form.author.trim(),
      image_paths: [...retainedImagePaths, ...uploadedPaths],
      status,
      ...(status === "published" && editing?.status !== "published"
        ? { published_at: new Date().toISOString() }
        : {}),
    };
    const shouldNotify = status === "published" && editing?.status !== "published";
    const result = editing
      ? await client.from("home_announcements").update(values).eq("id", editing.id).select("id").single()
      : await client.from("home_announcements").insert({ ...values, created_by: userId }).select("id").single();

    if (result.error) {
      const cleanup = uploadedPaths.length
        ? await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(uploadedPaths)
        : null;
      const cleanupMessage = cleanup?.error
        ? ` Nahrané soubory se navíc nepodařilo odstranit: ${cleanup.error.message}`
        : "";
      setError(`Oznámení se nepodařilo uložit: ${result.error.message}.${cleanupMessage}`);
      setSaving(false);
      return;
    }

    const removed = (editing?.image_paths ?? []).filter((path) => !retainedImagePaths.includes(path));
    if (removed.length) {
      const { error: removeError } = await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(removed);
      if (removeError) setError(`Oznámení je uložené, ale některé staré obrázky se nepodařilo odstranit: ${removeError.message}`);
    }
    setNotice(status === "published" ? "Oznámení bylo zveřejněno." : status === "draft" ? "Koncept byl uložen." : "Oznámení bylo odesláno ke schválení.");
    clearForm();
    await loadAnnouncements();
    if (shouldNotify) {
      const notificationError = await notifyPublicPush(client, "announcement", result.data.id);
      if (notificationError) {
        setError(`Oznámení bylo zveřejněno, ale push oznámení se nepodařilo odeslat: ${notificationError}`);
      }
    }
    if (status === "pending") {
      const notificationError = await notifyApproval(client, "announcement", result.data.id);
      if (notificationError) {
        setError((current) => [
          current,
          `Oznámení bylo uloženo, ale upozornění na Discord se nepodařilo odeslat: ${notificationError}`,
        ].filter(Boolean).join(" "));
      }
    }
    setSaving(false);
  };

  const edit = (item: HomeAnnouncement) => {
    setEditing(item);
    setForm({
      title: item.title,
      date: item.date,
      excerpt: item.excerpt,
      content: item.content,
      author: item.author,
      priority: item.priority,
    });
    setRetainedImagePaths(item.image_paths);
    setSelectedImages([]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changeStatus = async (item: HomeAnnouncement, status: HomeAnnouncementStatus) => {
    setError("");
    const { error: updateError } = await client
      .from("home_announcements")
      .update({
        status,
        ...(status === "published" ? { published_at: new Date().toISOString() } : {}),
      })
      .eq("id", item.id);
    if (updateError) {
      setError(`Stav oznámení se nepodařilo změnit: ${updateError.message}`);
      return;
    }
    setNotice(status === "published" ? "Oznámení bylo zveřejněno." : "Oznámení bylo vráceno autorovi.");
    await loadAnnouncements();
    if (status === "published" && item.status !== "published") {
      const notificationError = await notifyPublicPush(client, "announcement", item.id);
      if (notificationError) {
        setError(`Oznámení bylo zveřejněno, ale push oznámení se nepodařilo odeslat: ${notificationError}`);
      }
    }
  };

  const remove = async (item: HomeAnnouncement) => {
    if (!window.confirm(`Opravdu chcete odstranit oznámení „${item.title}“?`)) return;
    setError("");
    const { error: deleteError } = await client.from("home_announcements").delete().eq("id", item.id);
    if (deleteError) {
      setError(`Oznámení se nepodařilo odstranit: ${deleteError.message}`);
      return;
    }
    if (item.image_paths.length) {
      const { error: storageError } = await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(item.image_paths);
      if (storageError) setError(`Oznámení bylo odstraněno, ale jeho fotografie se nepodařilo odstranit: ${storageError.message}`);
    }
    setNotice("Oznámení bylo odstraněno.");
    await loadAnnouncements();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{editing ? "Upravit oznámení úvodní stránky" : "Nové oznámení úvodní stránky"}</CardTitle>
          <CardDescription>
            Tato oznámení patří pouze na úvodní stránku a jsou oddělená od tiskových zpráv v Médiích.
            Příspěvky přispěvatelů se zveřejní až po schválení správcem.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={(event) => {
            const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
            const status = submitter?.value === "draft"
              ? "draft"
              : isAdmin ? "published" : "pending";
            void save(event, status);
          }}>
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Nadpis" id="home-announcement-title">
                <Input id="home-announcement-title" required maxLength={180} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
              </Field>
              <Field label="Datum" id="home-announcement-date">
                <Input id="home-announcement-date" required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
              </Field>
              <Field label="Autor / podpis" id="home-announcement-author">
                <Input id="home-announcement-author" required maxLength={120} placeholder="Např. Lieutenant – Jan Novák" value={form.author} onChange={(event) => setForm({ ...form, author: event.target.value })} />
              </Field>
              <Field label="Důležitost" id="home-announcement-priority">
                <select id="home-announcement-priority" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as HomeAnnouncementPriority })}>
                  <option value="low">Aktualizace</option>
                  <option value="medium">Důležité</option>
                  <option value="high">Priorita</option>
                </select>
              </Field>
            </div>
            <Field label="Krátký popis" id="home-announcement-excerpt">
              <Textarea id="home-announcement-excerpt" required maxLength={600} rows={3} value={form.excerpt} onChange={(event) => setForm({ ...form, excerpt: event.target.value })} />
            </Field>
            <Field label="Celý text oznámení" id="home-announcement-content">
              <Textarea id="home-announcement-content" required maxLength={30000} rows={10} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} />
            </Field>
            <Field label={`Fotografie (max. ${maxImages}, 10 MB na obrázek)`} id="home-announcement-images">
              <Input id="home-announcement-images" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={selectImages} disabled={retainedImagePaths.length + selectedImages.length >= maxImages} />
            </Field>
            {(retainedImagePaths.length > 0 || selectedImages.length > 0) && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {retainedImagePaths.map((path) => (
                  <div key={path} className="relative">
                    <img src={publicImageUrl(path)} alt="Fotografie k oznámení" className="h-28 w-full rounded border object-cover" />
                    <Button type="button" size="icon" variant="destructive" className="absolute right-1 top-1 h-7 w-7" aria-label="Odebrat fotografii" onClick={() => setRetainedImagePaths((current) => current.filter((entry) => entry !== path))}><X className="h-4 w-4" /></Button>
                  </div>
                ))}
                {selectedImages.map((file, index) => (
                  <div key={`${file.name}-${index}`} className="relative">
                    <img src={imagePreviews[index]} alt={file.name} className="h-28 w-full rounded border object-cover" />
                    <Button type="button" size="icon" variant="destructive" className="absolute right-1 top-1 h-7 w-7" aria-label={`Odebrat ${file.name}`} onClick={() => setSelectedImages((current) => current.filter((_, fileIndex) => fileIndex !== index))}><X className="h-4 w-4" /></Button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={saving}>{saving ? "Ukládám…" : isAdmin ? "Uložit a zveřejnit" : "Odeslat ke schválení"}</Button>
              {isAdmin && <Button type="submit" value="draft" variant="outline" disabled={saving}>Uložit koncept</Button>}
              <Button type="button" variant="outline" onClick={() => setShowPreview((current) => !current)}>
                <Eye className="mr-2 h-4 w-4" /> {showPreview ? "Skrýt náhled" : "Náhled"}
              </Button>
              {editing && <Button type="button" variant="ghost" onClick={clearForm}>Zrušit úpravy</Button>}
            </div>
          </form>
        </CardContent>
      </Card>

      {showPreview && (
        <Card className="overflow-hidden border-slate-300/70 shadow-lg">
          <div className={`h-1.5 ${form.priority === "high" ? "bg-rose-600" : form.priority === "medium" ? "bg-sky-600" : "bg-slate-400"}`} />
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={form.priority === "high" ? "destructive" : form.priority === "medium" ? "default" : "secondary"}>
                {form.priority === "high" ? "Priorita" : form.priority === "medium" ? "Důležité" : "Aktualizace"}
              </Badge>
              <span className="text-sm text-muted-foreground">{form.date && new Date(`${form.date}T00:00:00`).toLocaleDateString("cs-CZ")}</span>
            </div>
            <CardTitle className="text-2xl">{form.title || "Nadpis oznámení"}</CardTitle>
            <CardDescription className="text-base">{form.excerpt || "Krátký popis oznámení se zobrazí zde."}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {form.content ? <p className="whitespace-pre-line leading-relaxed">{form.content}</p> : <p className="text-muted-foreground">Celý text oznámení se zobrazí zde.</p>}
            {(retainedImagePaths.length > 0 || imagePreviews.length > 0) && (
              <div className="grid gap-3 sm:grid-cols-2">
                {retainedImagePaths.map((path) => (
                  <img key={path} src={publicImageUrl(path)} alt="Náhled fotografie oznámení" className="max-h-80 w-full rounded-lg border object-cover" />
                ))}
                {imagePreviews.map((src, index) => (
                  <img key={`${selectedImages[index]?.name}-${index}`} src={src} alt="Náhled nové fotografie oznámení" className="max-h-80 w-full rounded-lg border object-cover" />
                ))}
              </div>
            )}
            {form.author && <p className="text-right text-sm italic text-primary">Autor: {form.author}</p>}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Oznámení úvodní stránky</CardTitle>
          <CardDescription>Počty otevření zveřejněných oznámení.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? <p className="text-sm text-muted-foreground">Načítám oznámení…</p> : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Zatím zde nejsou žádná oznámení.</p>
          ) : items.map((item) => (
            <div key={item.id} className="flex flex-col justify-between gap-4 rounded-lg border p-4 sm:flex-row sm:items-center">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={item.status === "published" ? "default" : item.status === "rejected" ? "destructive" : "outline"}>{statusLabels[item.status]}</Badge>
                  <Badge variant="secondary">{item.priority === "high" ? "Priorita" : item.priority === "medium" ? "Důležité" : "Aktualizace"}</Badge>
                  {item.status === "pending" && <Clock3 className="h-4 w-4 text-muted-foreground" aria-label="Čeká na schválení" />}
                </div>
                <p className="font-semibold text-primary">{item.title}</p>
                <p className="text-sm text-muted-foreground">{item.excerpt}</p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground"><Eye className="h-3.5 w-3.5" /> Zobrazení: {item.view_count}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(isAdmin || item.created_by === userId && item.status !== "published") && (
                  <Button type="button" size="sm" variant="outline" onClick={() => edit(item)}><Pencil className="mr-1 h-4 w-4" /> Upravit</Button>
                )}
                {isAdmin && item.status === "pending" && (
                  <>
                    <Button type="button" size="sm" onClick={() => void changeStatus(item, "published")}><Check className="mr-1 h-4 w-4" /> Schválit</Button>
                    <Button type="button" size="sm" variant="destructive" onClick={() => void changeStatus(item, "rejected")}><X className="mr-1 h-4 w-4" /> Vrátit</Button>
                  </>
                )}
                {isAdmin && <Button type="button" size="sm" variant="destructive" onClick={() => void remove(item)}><Trash2 className="mr-1 h-4 w-4" /> Odstranit</Button>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="text-sm text-primary" role="status">{notice}</p>}
    </div>
  );
};

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

export default HomeAnnouncementAdmin;
