import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { notifyApproval } from "@/lib/approval-notifications";
import { notifyPublicPush } from "@/lib/public-web-push";
import { notifyWantedPublication } from "@/lib/wanted-discord-notifications";
import { Eye, X } from "lucide-react";
import {
  formatRewardDisplay,
  formatRewardInput,
  getWantedAlertLabel,
  normalizePhotoPositions,
  WANTED_ALERT_BADGE_CLASSES,
  WANTED_ALERT_OPTIONS,
  type PhotoPosition,
  type WantedCase,
  type WantedCaseAlertLevel,
  type WantedCaseStatus,
  type WantedCaseType,
} from "@/lib/public-content";
import { PRESS_RELEASE_IMAGE_BUCKET } from "@/lib/supabase";

type CaseForm = {
  case_type: WantedCaseType;
  alert_level: WantedCaseAlertLevel;
  case_number: string;
  person_name: string;
  age: string;
  summary: string;
  aliases: string;
  reward: string;
  build: string;
  origin: string;
  height_weight: string;
  hair_eyes: string;
  charges: string;
  physical_description: string;
  last_seen_location: string;
  last_seen_date: string;
  contact_information: string;
  photo_paths: string[];
  photo_positions: PhotoPosition[];
  expires_on: string;
};

const emptyForm = (): CaseForm => ({
  case_type: "wanted",
  alert_level: "standard",
  case_number: "",
  person_name: "",
  age: "",
  summary: "",
  aliases: "",
  reward: "",
  build: "",
  origin: "",
  height_weight: "",
  hair_eyes: "",
  charges: "",
  physical_description: "",
  last_seen_location: "",
  last_seen_date: "",
  contact_information: "",
  photo_paths: [],
  photo_positions: [],
  expires_on: "",
});

const statusLabels: Record<WantedCaseStatus, string> = {
  draft: "Koncept",
  pending: "Čeká na schválení",
  rejected: "Vráceno k úpravě",
  published: "Zveřejněno",
  resolved: "Uzavřeno",
};

const imageTypes: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const maxImageSize = 10 * 1024 * 1024;
const maxPhotos = 8;
const requestActionLabels = {
  edit: "Úprava údajů",
  close: "Uzavření případu",
  delete: "Odstranění případu",
  other: "Jiné",
} as const;

type WantedCaseRequest = {
  id: string;
  case_id: string | null;
  case_type: WantedCaseType;
  case_number: string;
  person_name: string;
  action: keyof typeof requestActionLabels;
  details: string;
  requester_id: string;
  created_at: string;
};

type WantedAdminProps = {
  client: SupabaseClient;
  userId: string;
  isAdmin: boolean;
};

const WantedAdmin = ({ client, userId, isAdmin }: WantedAdminProps) => {
  const [cases, setCases] = useState<WantedCase[]>([]);
  const [caseRequests, setCaseRequests] = useState<WantedCaseRequest[]>([]);
  const [previewCase, setPreviewCase] = useState<WantedCase | null>(null);
  const [form, setForm] = useState<CaseForm>(emptyForm());
  const [suggestedCaseNumber, setSuggestedCaseNumber] = useState<string | null>(null);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<WantedCaseStatus | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingCaseNumber, setLoadingCaseNumber] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const imagePreviews = useMemo(() => selectedImages.map((file) => URL.createObjectURL(file)), [selectedImages]);
  useEffect(() => () => imagePreviews.forEach((url) => URL.revokeObjectURL(url)), [imagePreviews]);

  const loadCases = useCallback(async () => {
    setError("");
    setLoadingCaseNumber(true);
    const [casesResult, suggestionResult] = await Promise.all([
      client
        .from("wanted_cases")
        .select("id, case_type, alert_level, case_number, person_name, age, summary, aliases, reward, build, origin, height_weight, hair_eyes, charges, physical_description, last_seen_location, last_seen_date, contact_information, photo_url, photo_paths, photo_positions, status, expires_on, view_count, created_by, created_at")
        .order("created_at", { ascending: false }),
      client.rpc("suggest_next_wanted_case_number", { p_year: new Date().getFullYear() }),
    ]);
    const errors: string[] = [];
    if (casesResult.error) errors.push(`Případy se nepodařilo načíst: ${casesResult.error.message}`);
    else setCases((casesResult.data ?? []) as WantedCase[]);
    if (isAdmin) {
      const { data, error: requestsError } = await client
        .from("wanted_case_requests")
        .select("id, case_id, case_type, case_number, person_name, action, details, requester_id, created_at")
        .order("created_at", { ascending: false });
      if (requestsError) {
        errors.push(`Žádosti o změnu se nepodařilo načíst: ${requestsError.message}`);
      } else {
        setCaseRequests((data ?? []) as WantedCaseRequest[]);
      }
    }
    if (suggestionResult.error) {
      setSuggestedCaseNumber(null);
      errors.push(`Návrh čísla případu se nepodařilo načíst: ${suggestionResult.error.message}`);
    } else {
      setSuggestedCaseNumber(suggestionResult.data);
    }
    setError(errors.join(" "));
    setLoading(false);
    setLoadingCaseNumber(false);
  }, [client, isAdmin]);

  useEffect(() => { void loadCases(); }, [loadCases]);

  const resetForm = () => {
    setForm(emptyForm());
    setSelectedImages([]);
    setEditingId(null);
    setEditingStatus(null);
    setShowPreview(false);
  };

  const selectImages = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    const invalid = files.filter((file) => !imageTypes[file.type] || file.size > maxImageSize);
    const valid = files.filter((file) => imageTypes[file.type] && file.size <= maxImageSize);
    if (invalid.length) setError("Nahrát lze JPG, PNG, WebP nebo GIF do velikosti 10 MB na fotografii.");
    else setError("");
    const accepted = valid.slice(0, maxPhotos - form.photo_paths.length - selectedImages.length);
    setSelectedImages((current) => [...current, ...accepted]);
    setForm((current) => ({
      ...current,
      photo_positions: [
        ...current.photo_positions,
        ...accepted.map(() => ({ x: 50, y: 50 })),
      ],
    }));
  };

  const photoUrl = (path: string) => path.startsWith("http")
    ? path
    : client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
  const previewPhotos = [
    ...form.photo_paths.map(photoUrl),
    ...imagePreviews,
  ];

  const saveCase = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const requestedStatus = (submitter?.value || "pending") as WantedCaseStatus;
    const status = isAdmin ? requestedStatus : "pending";
    setSaving(true);
    setError("");
    setNotice("");

    const uploadedPaths: string[] = [];
    for (const file of selectedImages) {
      const path = `${userId}/wanted/${crypto.randomUUID()}.${imageTypes[file.type]}`;
      const { error: uploadError } = await client.storage
        .from(PRESS_RELEASE_IMAGE_BUCKET)
        .upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false });
      if (uploadError) {
        const cleanup = uploadedPaths.length
          ? await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(uploadedPaths)
          : null;
        const cleanupMessage = cleanup?.error
          ? ` Již nahrané fotografie se nepodařilo uklidit: ${cleanup.error.message}`
          : "";
        setError(`Fotografii se nepodařilo nahrát: ${uploadError.message}.${cleanupMessage}`);
        setSaving(false);
        return;
      }
      uploadedPaths.push(path);
    }

    const values = {
      case_type: form.case_type,
      alert_level: form.alert_level,
      case_number: form.case_number.trim(),
      person_name: form.person_name.trim(),
      age: form.age ? Number(form.age) : null,
      summary: form.summary.trim(),
      aliases: form.aliases.trim(),
      reward: form.reward.replace(/\D/g, ""),
      build: form.build.trim(),
      origin: form.origin.trim(),
      height_weight: form.height_weight.trim(),
      hair_eyes: form.hair_eyes.trim(),
      charges: form.charges.split("\n").map((charge) => charge.trim()).filter(Boolean),
      physical_description: form.physical_description.trim(),
      last_seen_location: form.last_seen_location.trim(),
      last_seen_date: form.last_seen_date || null,
      contact_information: form.contact_information.trim(),
      photo_url: "",
      photo_paths: [...form.photo_paths, ...uploadedPaths],
      photo_positions: normalizePhotoPositions(
        form.photo_positions,
        form.photo_paths.length + uploadedPaths.length,
      ),
      expires_on: form.expires_on || null,
      status,
      ...(status === "published"
        && cases.find((item) => item.id === editingId)?.status !== "published"
        ? { published_at: new Date().toISOString() }
        : {}),
    };
    const shouldNotify = status === "published"
      && cases.find((item) => item.id === editingId)?.status !== "published";

    const result = editingId
      ? await client.from("wanted_cases").update(values).eq("id", editingId).select("id").single()
      : await client.from("wanted_cases").insert({ ...values, created_by: userId }).select("id").single();

    if (result.error) {
      const cleanup = uploadedPaths.length
        ? await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(uploadedPaths)
        : null;
      const cleanupMessage = cleanup?.error
        ? ` Nahrané fotografie se nepodařilo uklidit: ${cleanup.error.message}`
        : "";
      setError(`Případ se nepodařilo uložit: ${result.error.message}.${cleanupMessage}`);
      setSaving(false);
      return;
    }

    const originalPhotos = cases.find((item) => item.id === editingId)?.photo_paths ?? [];
    const removedPaths = originalPhotos.filter((path) =>
      !form.photo_paths.includes(path) && !path.startsWith("http")
    );
    if (removedPaths.length) {
      const { error: removeError } = await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(removedPaths);
      if (removeError) setError(`Případ byl uložen, ale některé staré fotografie se nepodařilo odebrat: ${removeError.message}`);
    }
    setNotice(status === "published" ? "Případ byl zveřejněn." : status === "resolved" ? "Případ byl uzavřen." : "Případ byl uložen ke schválení.");
    resetForm();
    await loadCases();
    if (shouldNotify) {
      const notificationErrors = await Promise.all([
        notifyPublicPush(client, "wanted", result.data.id),
        notifyWantedPublication(client, result.data.id),
      ]);
      const messages = notificationErrors.flatMap((notificationError, index) => notificationError
        ? [index === 0
          ? `Push oznámení se nepodařilo odeslat: ${notificationError}`
          : `Oznámení na Discord se nepodařilo odeslat: ${notificationError}`]
        : []);
      if (messages.length) setError(`Případ byl zveřejněn, ale ${messages.join(" ")}`);
    }
    if (status === "pending") {
      const notificationError = await notifyApproval(client, "wanted", result.data.id);
      if (notificationError) {
        setError((current) => [
          current,
          `Případ byl uložen, ale upozornění na Discord se nepodařilo odeslat: ${notificationError}`,
        ].filter(Boolean).join(" "));
      }
    }
    setSaving(false);
  };

  const changeStatus = async (item: WantedCase, status: WantedCaseStatus) => {
    setError("");
    const { error: updateError } = await client
      .from("wanted_cases")
      .update({
        status,
        ...(status === "published" ? { published_at: new Date().toISOString() } : {}),
      })
      .eq("id", item.id);
    if (updateError) {
      setError(`Stav případu se nepodařilo změnit: ${updateError.message}`);
      return;
    }
    setNotice(`Případ „${item.case_number}“: ${statusLabels[status].toLowerCase()}.`);
    await loadCases();
    if (status === "published" && item.status !== "published") {
      const notificationErrors = await Promise.all([
        notifyPublicPush(client, "wanted", item.id),
        notifyWantedPublication(client, item.id),
      ]);
      const messages = notificationErrors.flatMap((notificationError, index) => notificationError
        ? [index === 0
          ? `Push oznámení se nepodařilo odeslat: ${notificationError}`
          : `Oznámení na Discord se nepodařilo odeslat: ${notificationError}`]
        : []);
      if (messages.length) setError(`Případ byl zveřejněn, ale ${messages.join(" ")}`);
    }
  };

  const deleteCase = async (item: WantedCase) => {
    if (!window.confirm(`Opravdu chcete odstranit případ „${item.case_number} – ${item.person_name}“?`)) return;
    setError("");
    const { error: deleteError } = await client.from("wanted_cases").delete().eq("id", item.id);
    if (deleteError) {
      setError(`Případ se nepodařilo odstranit: ${deleteError.message}`);
      return;
    }
    const paths = item.photo_paths.filter((path) => !path.startsWith("http"));
    if (paths.length) {
      const { error: storageError } = await client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).remove(paths);
      if (storageError) setError(`Případ byl odstraněn, ale fotografie se nepodařilo odebrat: ${storageError.message}`);
    }
    setNotice("Případ byl odstraněn.");
    await loadCases();
  };

  const editCase = (item: WantedCase) => {
    setEditingId(item.id);
    setEditingStatus(item.status);
    setSelectedImages([]);
    setForm({
      case_type: item.case_type,
      alert_level: item.alert_level,
      case_number: item.case_number,
      person_name: item.person_name,
      age: item.age === null ? "" : String(item.age),
      summary: item.summary,
      aliases: item.aliases,
      reward: formatRewardInput(item.reward),
      build: item.build,
      origin: item.origin,
      height_weight: item.height_weight,
      hair_eyes: item.hair_eyes,
      charges: item.charges.join("\n"),
      physical_description: item.physical_description,
      last_seen_location: item.last_seen_location,
      last_seen_date: item.last_seen_date ?? "",
      contact_information: item.contact_information,
      photo_paths: item.photo_paths.length ? item.photo_paths : item.photo_url ? [item.photo_url] : [],
      photo_positions: normalizePhotoPositions(
        item.photo_positions,
        item.photo_paths.length ? item.photo_paths.length : item.photo_url ? 1 : 0,
      ),
      expires_on: item.expires_on ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changeCaseType = (caseType: WantedCaseType) => {
    setForm((current) => ({
      ...current,
      case_type: caseType,
      ...(caseType === "missing"
        ? { aliases: "", reward: "", charges: "" }
        : { last_seen_location: "", last_seen_date: "" }),
    }));
  };

  return (
    <div className="space-y-6">
      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Žádosti o změnu ({caseRequests.length})</CardTitle>
            <CardDescription>Požadavky přispěvatelů k již zveřejněným případům.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? <p className="text-sm text-muted-foreground">Načítám žádosti…</p> : caseRequests.length === 0 ? (
              <p className="text-sm text-muted-foreground">Zatím nebyla podána žádná žádost.</p>
            ) : caseRequests.map((request) => {
              const requestedCase = cases.find((item) => item.id === request.case_id);
              const requestAction = !requestedCase
                ? <p className="text-sm text-muted-foreground">Případ už není dostupný k úpravě.</p>
                : request.action === "close"
                  ? (
                    <Button type="button" size="sm" onClick={() => void changeStatus(requestedCase, "resolved")}>
                      Uzavřít případ
                    </Button>
                  )
                  : request.action === "delete"
                    ? (
                      <Button type="button" size="sm" variant="destructive" onClick={() => void deleteCase(requestedCase)}>
                        Odstranit případ
                      </Button>
                    )
                    : (
                      <Button type="button" size="sm" variant="outline" onClick={() => editCase(requestedCase)}>
                        Upravit případ
                      </Button>
                    );
              return (
                <article key={request.id} className="space-y-3 rounded-lg border p-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={request.case_type === "missing" ? "secondary" : "destructive"}>
                        {request.case_type === "missing" ? "Pohřešovaná osoba" : "Hledaná osoba"}
                      </Badge>
                      <Badge variant="outline">{requestActionLabels[request.action]}</Badge>
                    </div>
                    <p className="font-semibold">{request.case_number} · {request.person_name}</p>
                    <p className="whitespace-pre-wrap text-sm">{request.details}</p>
                    <p className="text-xs text-muted-foreground">
                      Odesláno {new Date(request.created_at).toLocaleString("cs-CZ")}
                    </p>
                  </div>
                  {requestAction}
                </article>
              );
            })}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{editingId ? "Upravit případ" : "Nový případ"}</CardTitle>
          <CardDescription>
            Vyplňujte pouze ověřené údaje určené ke zveřejnění. Případy přispěvatelů se nejprve odešlou správci ke schválení.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={(event) => void saveCase(event)}>
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Typ případu" id="wanted-case-type">
                <select id="wanted-case-type" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.case_type} onChange={(event) => changeCaseType(event.target.value as WantedCaseType)}>
                  <option value="wanted">Hledaná osoba</option>
                  <option value="missing">Pohřešovaná osoba</option>
                </select>
              </Field>
              <Field label="Úroveň upozornění" id="wanted-alert-level">
                <select id="wanted-alert-level" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.alert_level} onChange={(event) => setForm({ ...form, alert_level: event.target.value as WantedCaseAlertLevel })}>
                  {WANTED_ALERT_OPTIONS[form.case_type].map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Číslo případu" id="wanted-case-number">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input id="wanted-case-number" required maxLength={40} value={form.case_number} onChange={(event) => setForm({ ...form, case_number: event.target.value })} placeholder="Např. LSSD-2026-001" />
                  {!editingId && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={loadingCaseNumber || !suggestedCaseNumber}
                      onClick={() => {
                        if (suggestedCaseNumber) setForm((current) => ({ ...current, case_number: suggestedCaseNumber }));
                      }}
                    >
                      {loadingCaseNumber ? "Načítám…" : "Použít návrh"}
                    </Button>
                  )}
                </div>
                {!editingId && suggestedCaseNumber && (
                  <p className="text-sm text-muted-foreground">Navrhované číslo: {suggestedCaseNumber}</p>
                )}
              </Field>
              <Field label="Jméno osoby" id="wanted-person-name">
                <Input id="wanted-person-name" required maxLength={120} value={form.person_name} onChange={(event) => setForm({ ...form, person_name: event.target.value })} />
              </Field>
              <Field label="Věk" id="wanted-person-age">
                <Input id="wanted-person-age" type="number" min={0} max={120} value={form.age} onChange={(event) => setForm({ ...form, age: event.target.value })} />
              </Field>
              <Field label={`Fotografie (max. ${maxPhotos}, JPG/PNG/WebP/GIF do 10 MB)`} id="wanted-photos">
                <Input id="wanted-photos" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple onChange={selectImages} disabled={form.photo_paths.length + selectedImages.length >= maxPhotos} />
              </Field>
              <Field label="Platnost do" id="wanted-expires">
                <Input id="wanted-expires" type="date" value={form.expires_on} onChange={(event) => setForm({ ...form, expires_on: event.target.value })} />
              </Field>
              {form.case_type === "missing" ? (
                <>
                  <Field label="Místo posledního spatření" id="wanted-location">
                    <Input id="wanted-location" maxLength={300} value={form.last_seen_location} onChange={(event) => setForm({ ...form, last_seen_location: event.target.value })} />
                  </Field>
                  <Field label="Datum posledního spatření" id="wanted-date">
                    <Input id="wanted-date" type="date" value={form.last_seen_date} onChange={(event) => setForm({ ...form, last_seen_date: event.target.value })} />
                  </Field>
                </>
              ) : (
                <>
                  <Field label="Přezdívky" id="wanted-aliases">
                    <Input id="wanted-aliases" maxLength={300} value={form.aliases} onChange={(event) => setForm({ ...form, aliases: event.target.value })} />
                  </Field>
                  <Field label="Odměna (USD)" id="wanted-reward">
                    <Input id="wanted-reward" inputMode="numeric" maxLength={20} value={form.reward} onChange={(event) => setForm({ ...form, reward: formatRewardInput(event.target.value) })} placeholder="250,000" />
                  </Field>
                </>
              )}
              <Field label="Postava / stavba" id="wanted-build">
                <Input id="wanted-build" maxLength={200} value={form.build} onChange={(event) => setForm({ ...form, build: event.target.value })} />
              </Field>
              <Field label="Původ" id="wanted-origin">
                <Input id="wanted-origin" maxLength={200} value={form.origin} onChange={(event) => setForm({ ...form, origin: event.target.value })} />
              </Field>
              <Field label="Výška / váha" id="wanted-height-weight">
                <Input id="wanted-height-weight" maxLength={100} value={form.height_weight} onChange={(event) => setForm({ ...form, height_weight: event.target.value })} />
              </Field>
              <Field label="Vlasy / oči" id="wanted-hair-eyes">
                <Input id="wanted-hair-eyes" maxLength={200} value={form.hair_eyes} onChange={(event) => setForm({ ...form, hair_eyes: event.target.value })} />
              </Field>
            </div>
            {(form.photo_paths.length > 0 || selectedImages.length > 0) && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {form.photo_paths.map((path, index) => (
                  <div key={path} className="relative">
                    <img src={photoUrl(path)} alt="Fotografie osoby" className="aspect-[4/3] w-full rounded border object-cover" style={{ objectPosition: objectPosition(form.photo_positions[index]) }} />
                    <Button type="button" size="icon" variant="destructive" className="absolute right-1 top-1 h-7 w-7" aria-label="Odebrat fotografii" onClick={() => setForm((current) => ({ ...current, photo_paths: current.photo_paths.filter((_, photoIndex) => photoIndex !== index), photo_positions: current.photo_positions.filter((_, photoIndex) => photoIndex !== index) }))}><X className="h-4 w-4" /></Button>
                    <PhotoFocusControls
                      position={form.photo_positions[index] ?? { x: 50, y: 50 }}
                      onChange={(position) => setForm((current) => ({
                        ...current,
                        photo_positions: current.photo_positions.map((entry, photoIndex) => photoIndex === index ? position : entry),
                      }))}
                    />
                  </div>
                ))}
                {selectedImages.map((file, index) => (
                  <div key={`${file.name}-${index}`} className="relative">
                    <img src={imagePreviews[index]} alt={file.name} className="aspect-[4/3] w-full rounded border object-cover" style={{ objectPosition: objectPosition(form.photo_positions[form.photo_paths.length + index]) }} />
                    <Button type="button" size="icon" variant="destructive" className="absolute right-1 top-1 h-7 w-7" aria-label={`Odebrat ${file.name}`} onClick={() => {
                      setSelectedImages((current) => current.filter((_, fileIndex) => fileIndex !== index));
                      setForm((current) => ({
                        ...current,
                        photo_positions: current.photo_positions.filter((_, positionIndex) => positionIndex !== current.photo_paths.length + index),
                      }));
                    }}><X className="h-4 w-4" /></Button>
                    <PhotoFocusControls
                      position={form.photo_positions[form.photo_paths.length + index] ?? { x: 50, y: 50 }}
                      onChange={(position) => setForm((current) => ({
                        ...current,
                        photo_positions: current.photo_positions.map((entry, positionIndex) =>
                          positionIndex === current.photo_paths.length + index ? position : entry
                        ),
                      }))}
                    />
                  </div>
                ))}
              </div>
            )}
            <Field label="Stručné informace" id="wanted-summary">
              <Textarea id="wanted-summary" required maxLength={600} rows={3} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} />
            </Field>
            <Field label="Popis osoby" id="wanted-description">
              <Textarea id="wanted-description" maxLength={3000} rows={4} value={form.physical_description} onChange={(event) => setForm({ ...form, physical_description: event.target.value })} />
            </Field>
            {form.case_type === "wanted" && (
              <Field label="Obvinění / trestné činy (každý na samostatný řádek)" id="wanted-charges">
                <Textarea id="wanted-charges" maxLength={3000} rows={3} value={form.charges} onChange={(event) => setForm({ ...form, charges: event.target.value })} />
              </Field>
            )}
            <Field label="Kontakt / instrukce pro veřejnost" id="wanted-contact">
              <Textarea id="wanted-contact" required maxLength={500} rows={2} value={form.contact_information} onChange={(event) => setForm({ ...form, contact_information: event.target.value })} placeholder="Oficiální kontakt nebo pokyn, kam předat informace." />
            </Field>
            <p className="text-sm text-amber-700 dark:text-amber-300">
              Nezveřejňujte soukromé adresy, neověřené informace ani údaje, které by mohly ohrozit osobu či vyšetřování.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" value={isAdmin ? editingStatus === "resolved" ? "resolved" : "published" : "pending"} disabled={saving}>
                {saving ? "Ukládám…" : isAdmin ? editingStatus === "resolved" ? "Uložit změny (uzavřeno)" : "Uložit a zveřejnit" : "Odeslat ke schválení"}
              </Button>
              {isAdmin && <Button type="submit" value="draft" variant="outline" disabled={saving}>Uložit koncept</Button>}
              <Button type="button" variant="outline" onClick={() => setShowPreview((current) => !current)}>
                <Eye className="mr-2 h-4 w-4" /> {showPreview ? "Skrýt náhled" : "Náhled"}
              </Button>
              {editingId && <Button type="button" variant="ghost" onClick={resetForm}>Zrušit úpravy</Button>}
            </div>
          </form>
        </CardContent>
      </Card>

      {showPreview && (
        <Card className="overflow-hidden border-slate-300/70 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-slate-50 shadow-xl">
          <CardHeader className="border-b border-white/10">
            <CardDescription className="font-semibold uppercase tracking-[0.18em] text-amber-300">Náhled veřejné výzvy</CardDescription>
            <CardTitle>{form.case_type === "missing" ? "Pohřešovaná osoba" : "Hledaná osoba"}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-6 p-6 md:grid-cols-[minmax(0,1fr)_1.2fr]">
            {previewPhotos[0] ? (
              <img src={previewPhotos[0]} alt="Náhled fotografie osoby" className="aspect-[4/3] w-full rounded-lg border border-white/15 object-cover" style={{ objectPosition: objectPosition(form.photo_positions[0]) }} />
            ) : (
              <div className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed border-white/20 bg-white/5 text-sm text-slate-400">Bez fotografie</div>
            )}
            <div className="space-y-4">
              <div>
                <Badge className={form.case_type === "missing" ? "bg-amber-500 text-slate-950" : "bg-sky-700 text-white"}>
                  {form.case_type === "missing" ? "Pohřešovaná osoba" : "Hledaná osoba"}
                </Badge>
                <Badge variant="outline" className={WANTED_ALERT_BADGE_CLASSES[form.alert_level]}>
                  {getWantedAlertLabel(form.case_type, form.alert_level)}
                </Badge>
                <h2 className="mt-3 text-3xl font-bold">{form.person_name || "Jméno osoby"}</h2>
                <p className="mt-1 text-sm font-semibold tracking-widest text-slate-400">{form.case_number || "Číslo případu"}</p>
              </div>
              <p className="leading-relaxed text-slate-200">{form.summary || "Stručné informace o případu se zobrazí zde."}</p>
              <div className="grid grid-cols-2 gap-3 text-sm">
                {form.age && <PreviewDetail label="Věk" value={form.age} />}
                {form.build && <PreviewDetail label="Postava" value={form.build} />}
                {form.origin && <PreviewDetail label="Původ" value={form.origin} />}
                {form.height_weight && <PreviewDetail label="Výška / váha" value={form.height_weight} />}
                {form.hair_eyes && <PreviewDetail label="Vlasy / oči" value={form.hair_eyes} />}
                {form.case_type === "missing" && form.last_seen_location && <PreviewDetail label="Naposledy spatřen/a" value={form.last_seen_location} />}
                {form.case_type === "missing" && form.last_seen_date && <PreviewDetail label="Datum spatření" value={form.last_seen_date} />}
                {form.case_type === "wanted" && form.aliases && <PreviewDetail label="Přezdívky" value={form.aliases} />}
                {form.case_type === "wanted" && <PreviewDetail label="Odměna" value={formatRewardDisplay(form.reward)} />}
              </div>
              {form.case_type === "wanted" && form.charges.trim() && (
                <div className="border-t border-white/10 pt-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Obvinění / trestné činy</p>
                  <p className="mt-1 whitespace-pre-line text-sm text-slate-200">{form.charges}</p>
                </div>
              )}
              {form.physical_description && <p className="border-t border-white/10 pt-3 text-sm text-slate-200">{form.physical_description}</p>}
              {form.contact_information && <p className="rounded-md bg-white/10 p-3 text-sm"><strong>Informace / tip:</strong> {form.contact_information}</p>}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Spravované případy</CardTitle>
          <CardDescription>Veřejnost vidí pouze zveřejněné případy, které jsou stále platné.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? <p className="text-sm text-muted-foreground">Načítám případy…</p> : cases.length === 0 ? (
            <p className="text-sm text-muted-foreground">Zatím zde nejsou žádné případy.</p>
          ) : cases.map((item) => (
            <div key={item.id} className="flex flex-col justify-between gap-4 rounded-lg border p-4 sm:flex-row sm:items-center">
              <div>
                <div className="mb-2 flex flex-wrap gap-2">
                  <Badge variant={item.case_type === "missing" ? "secondary" : "destructive"}>{item.case_type === "missing" ? "Pohřešovaná osoba" : "Hledaná osoba"}</Badge>
                  <Badge variant="outline" className={WANTED_ALERT_BADGE_CLASSES[item.alert_level]}>{getWantedAlertLabel(item.case_type, item.alert_level)}</Badge>
                  <Badge variant={item.status === "rejected" ? "destructive" : "outline"}>{statusLabels[item.status]}</Badge>
                </div>
                <p className="font-semibold">{item.case_number} · {item.person_name}</p>
                <p className="text-sm text-muted-foreground">Zobrazení: {item.view_count}{item.expires_on ? ` · Platnost do ${item.expires_on}` : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {isAdmin && item.status === "pending" && (
                  <Button type="button" size="sm" variant="outline" onClick={() => setPreviewCase(item)}>
                    <Eye className="mr-2 h-4 w-4" /> Náhled
                  </Button>
                )}
                {(isAdmin || item.status === "draft" || item.status === "pending" || item.status === "rejected") && (
                  <Button type="button" size="sm" variant="outline" onClick={() => editCase(item)}>Upravit</Button>
                )}
                {isAdmin && item.status !== "published" && item.status !== "resolved" && (
                  <>
                    <Button type="button" size="sm" onClick={() => void changeStatus(item, "published")}>Schválit a zveřejnit</Button>
                    {item.status === "pending" && <Button type="button" size="sm" variant="outline" onClick={() => void changeStatus(item, "rejected")}>Vrátit k úpravě</Button>}
                  </>
                )}
                {isAdmin && item.status === "published" && (
                  <Button type="button" size="sm" variant="outline" onClick={() => void changeStatus(item, "resolved")}>Uzavřít případ</Button>
                )}
                {isAdmin && item.status === "resolved" && (
                  <Button type="button" size="sm" variant="outline" onClick={() => void changeStatus(item, "published")}>Znovu otevřít</Button>
                )}
                {(isAdmin || item.status === "draft" || item.status === "pending") && (
                  <Button type="button" size="sm" variant="destructive" onClick={() => void deleteCase(item)}>Odstranit</Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      <Dialog open={Boolean(previewCase)} onOpenChange={(open) => {
        if (!open) setPreviewCase(null);
      }}>
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Náhled čekajícího případu</DialogTitle>
            <DialogDescription>Takto budou údaje viditelné ve veřejné výzvě po zveřejnění.</DialogDescription>
          </DialogHeader>
          {previewCase && <WantedCasePreview item={previewCase} photoUrl={photoUrl} />}
        </DialogContent>
      </Dialog>
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="text-sm text-primary" role="status">{notice}</p>}
    </div>
  );
};

function WantedCasePreview({
  item,
  photoUrl,
}: {
  item: WantedCase;
  photoUrl: (path: string) => string;
}) {
  const photos = item.photo_paths.length ? item.photo_paths : item.photo_url ? [item.photo_url] : [];
  const positions = normalizePhotoPositions(item.photo_positions, photos.length);

  return (
    <article className="overflow-hidden rounded-lg border border-slate-300/70 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-slate-50">
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_1.2fr]">
        {photos.length > 0 ? (
          <div className="grid content-start gap-3 sm:grid-cols-2 md:grid-cols-1">
            {photos.map((path, index) => (
              <img
                key={`${path}-${index}`}
                src={photoUrl(path)}
                alt={`Fotografie osoby ${index + 1}`}
                className="aspect-[4/3] w-full rounded-lg border border-white/15 object-cover"
                style={{ objectPosition: objectPosition(positions[index]) }}
              />
            ))}
          </div>
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center rounded-lg border border-dashed border-white/20 bg-white/5 text-sm text-slate-400">
            Bez fotografie
          </div>
        )}
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge className={item.case_type === "missing" ? "bg-amber-500 text-slate-950" : "bg-sky-700 text-white"}>
              {item.case_type === "missing" ? "Pohřešovaná osoba" : "Hledaná osoba"}
            </Badge>
            <Badge variant="outline" className={WANTED_ALERT_BADGE_CLASSES[item.alert_level]}>
              {getWantedAlertLabel(item.case_type, item.alert_level)}
            </Badge>
          </div>
          <div>
            <h2 className="text-3xl font-bold">{item.person_name}</h2>
            <p className="mt-1 text-sm font-semibold tracking-widest text-slate-400">{item.case_number}</p>
          </div>
          <p className="leading-relaxed text-slate-200">{item.summary}</p>
          <div className="grid grid-cols-2 gap-3 text-sm">
            {item.age !== null && <PreviewDetail label="Věk" value={String(item.age)} />}
            {item.build && <PreviewDetail label="Postava" value={item.build} />}
            {item.origin && <PreviewDetail label="Původ" value={item.origin} />}
            {item.height_weight && <PreviewDetail label="Výška / váha" value={item.height_weight} />}
            {item.hair_eyes && <PreviewDetail label="Vlasy / oči" value={item.hair_eyes} />}
            {item.case_type === "missing" && item.last_seen_location && <PreviewDetail label="Naposledy spatřen/a" value={item.last_seen_location} />}
            {item.case_type === "missing" && item.last_seen_date && <PreviewDetail label="Datum spatření" value={item.last_seen_date} />}
            {item.case_type === "wanted" && item.aliases && <PreviewDetail label="Přezdívky" value={item.aliases} />}
            {item.case_type === "wanted" && <PreviewDetail label="Odměna" value={formatRewardDisplay(item.reward)} />}
          </div>
          {item.case_type === "wanted" && item.charges.length > 0 && (
            <div className="border-t border-white/10 pt-3">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-300">Obvinění / trestné činy</p>
              <ul className="mt-1 list-inside list-disc text-sm text-slate-200">
                {item.charges.map((charge) => <li key={charge}>{charge}</li>)}
              </ul>
            </div>
          )}
          {item.physical_description && <p className="border-t border-white/10 pt-3 text-sm text-slate-200">{item.physical_description}</p>}
          {item.case_type === "wanted" && (
            <>
              {item.last_seen_location && <PreviewDetail label="Poslední známá lokalita" value={item.last_seen_location} />}
              {item.last_seen_date && <PreviewDetail label="Datum posledního výskytu" value={item.last_seen_date} />}
            </>
          )}
          <p className="rounded-md bg-white/10 p-3 text-sm"><strong>Informace / tip:</strong> {item.contact_information}</p>
        </div>
      </div>
    </article>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

function objectPosition(position?: PhotoPosition): string {
  return `${position?.x ?? 50}% ${position?.y ?? 50}%`;
}

function PhotoFocusControls({
  position,
  onChange,
}: {
  position: PhotoPosition;
  onChange: (position: PhotoPosition) => void;
}) {
  return (
    <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
      <label className="space-y-1">
        <span className="block text-muted-foreground">Výřez vodorovně ({position.x} %)</span>
        <input
          type="range"
          min="0"
          max="100"
          value={position.x}
          onChange={(event) => onChange({ ...position, x: Number(event.target.value) })}
          className="w-full accent-primary"
          aria-label="Vodorovné umístění výřezu fotografie"
        />
      </label>
      <label className="space-y-1">
        <span className="block text-muted-foreground">Výřez svisle ({position.y} %)</span>
        <input
          type="range"
          min="0"
          max="100"
          value={position.y}
          onChange={(event) => onChange({ ...position, y: Number(event.target.value) })}
          className="w-full accent-primary"
          aria-label="Svislé umístění výřezu fotografie"
        />
      </label>
    </div>
  );
}

function PreviewDetail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-md bg-white/5 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{label}</p><p className="mt-1 font-semibold">{value}</p></div>;
}

export default WantedAdmin;
