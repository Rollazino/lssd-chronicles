import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { type WantedCase, type WantedCaseStatus, type WantedCaseType } from "@/lib/public-content";

type CaseForm = {
  case_type: WantedCaseType;
  case_number: string;
  person_name: string;
  age: string;
  summary: string;
  physical_description: string;
  last_seen_location: string;
  last_seen_date: string;
  contact_information: string;
  photo_url: string;
  expires_on: string;
};

const emptyForm = (): CaseForm => ({
  case_type: "wanted",
  case_number: "",
  person_name: "",
  age: "",
  summary: "",
  physical_description: "",
  last_seen_location: "",
  last_seen_date: "",
  contact_information: "",
  photo_url: "",
  expires_on: "",
});

const statusLabels: Record<WantedCaseStatus, string> = {
  draft: "Koncept",
  pending: "Čeká na schválení",
  published: "Zveřejněno",
  resolved: "Uzavřeno",
};

type WantedAdminProps = {
  client: SupabaseClient;
  userId: string;
  isAdmin: boolean;
};

const WantedAdmin = ({ client, userId, isAdmin }: WantedAdminProps) => {
  const [cases, setCases] = useState<WantedCase[]>([]);
  const [form, setForm] = useState<CaseForm>(emptyForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<WantedCaseStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCases = useCallback(async () => {
    setError("");
    const { data, error: queryError } = await client
      .from("wanted_cases")
      .select("id, case_type, case_number, person_name, age, summary, physical_description, last_seen_location, last_seen_date, contact_information, photo_url, status, expires_on, view_count, created_by, created_at")
      .order("created_at", { ascending: false });
    if (queryError) {
      setError(`Případy se nepodařilo načíst: ${queryError.message}`);
    } else {
      setCases((data ?? []) as WantedCase[]);
    }
    setLoading(false);
  }, [client]);

  useEffect(() => { void loadCases(); }, [loadCases]);

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
    setEditingStatus(null);
  };

  const saveCase = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const requestedStatus = (submitter?.value || "pending") as WantedCaseStatus;
    const status = isAdmin ? requestedStatus : "pending";
    setSaving(true);
    setError("");
    setNotice("");

    const values = {
      ...form,
      case_number: form.case_number.trim(),
      person_name: form.person_name.trim(),
      age: form.age ? Number(form.age) : null,
      summary: form.summary.trim(),
      physical_description: form.physical_description.trim(),
      last_seen_location: form.last_seen_location.trim(),
      last_seen_date: form.last_seen_date || null,
      contact_information: form.contact_information.trim(),
      photo_url: form.photo_url.trim(),
      expires_on: form.expires_on || null,
      status,
    };

    const result = editingId
      ? await client.from("wanted_cases").update(values).eq("id", editingId).select("id").single()
      : await client.from("wanted_cases").insert({ ...values, created_by: userId }).select("id").single();

    if (result.error) {
      setError(`Případ se nepodařilo uložit: ${result.error.message}`);
      setSaving(false);
      return;
    }

    setNotice(status === "published" ? "Případ byl zveřejněn." : status === "resolved" ? "Případ byl uzavřen." : "Případ byl uložen ke schválení.");
    resetForm();
    await loadCases();
    setSaving(false);
  };

  const changeStatus = async (item: WantedCase, status: WantedCaseStatus) => {
    setError("");
    const { error: updateError } = await client.from("wanted_cases").update({ status }).eq("id", item.id);
    if (updateError) {
      setError(`Stav případu se nepodařilo změnit: ${updateError.message}`);
      return;
    }
    setNotice(`Případ „${item.case_number}“: ${statusLabels[status].toLowerCase()}.`);
    await loadCases();
  };

  const deleteCase = async (item: WantedCase) => {
    if (!window.confirm(`Opravdu chcete odstranit případ „${item.case_number} – ${item.person_name}“?`)) return;
    setError("");
    const { error: deleteError } = await client.from("wanted_cases").delete().eq("id", item.id);
    if (deleteError) {
      setError(`Případ se nepodařilo odstranit: ${deleteError.message}`);
      return;
    }
    setNotice("Případ byl odstraněn.");
    await loadCases();
  };

  const editCase = (item: WantedCase) => {
    setEditingId(item.id);
    setEditingStatus(item.status);
    setForm({
      case_type: item.case_type,
      case_number: item.case_number,
      person_name: item.person_name,
      age: item.age === null ? "" : String(item.age),
      summary: item.summary,
      physical_description: item.physical_description,
      last_seen_location: item.last_seen_location,
      last_seen_date: item.last_seen_date ?? "",
      contact_information: item.contact_information,
      photo_url: item.photo_url,
      expires_on: item.expires_on ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6">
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
                <select id="wanted-case-type" className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={form.case_type} onChange={(event) => setForm({ ...form, case_type: event.target.value as WantedCaseType })}>
                  <option value="wanted">Hledaná osoba</option>
                  <option value="missing">Pohřešovaná osoba</option>
                </select>
              </Field>
              <Field label="Číslo případu" id="wanted-case-number">
                <Input id="wanted-case-number" required maxLength={40} value={form.case_number} onChange={(event) => setForm({ ...form, case_number: event.target.value })} placeholder="Např. LSSD-2026-001" />
              </Field>
              <Field label="Jméno osoby" id="wanted-person-name">
                <Input id="wanted-person-name" required maxLength={120} value={form.person_name} onChange={(event) => setForm({ ...form, person_name: event.target.value })} />
              </Field>
              <Field label="Věk (volitelné)" id="wanted-person-age">
                <Input id="wanted-person-age" type="number" min={0} max={120} value={form.age} onChange={(event) => setForm({ ...form, age: event.target.value })} />
              </Field>
              <Field label="Fotografie – adresa obrázku (volitelné)" id="wanted-photo">
                <Input id="wanted-photo" type="url" maxLength={2000} value={form.photo_url} onChange={(event) => setForm({ ...form, photo_url: event.target.value })} placeholder="https://…" />
              </Field>
              <Field label="Platnost do (volitelné)" id="wanted-expires">
                <Input id="wanted-expires" type="date" value={form.expires_on} onChange={(event) => setForm({ ...form, expires_on: event.target.value })} />
              </Field>
              <Field label="Místo posledního spatření" id="wanted-location">
                <Input id="wanted-location" maxLength={300} value={form.last_seen_location} onChange={(event) => setForm({ ...form, last_seen_location: event.target.value })} />
              </Field>
              <Field label="Datum posledního spatření" id="wanted-date">
                <Input id="wanted-date" type="date" value={form.last_seen_date} onChange={(event) => setForm({ ...form, last_seen_date: event.target.value })} />
              </Field>
            </div>
            <Field label="Stručné informace" id="wanted-summary">
              <Textarea id="wanted-summary" required maxLength={600} rows={3} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} />
            </Field>
            <Field label="Popis osoby (volitelné)" id="wanted-description">
              <Textarea id="wanted-description" maxLength={3000} rows={4} value={form.physical_description} onChange={(event) => setForm({ ...form, physical_description: event.target.value })} />
            </Field>
            <Field label="Kontakt / instrukce pro veřejnost" id="wanted-contact">
              <Textarea id="wanted-contact" required maxLength={500} rows={2} value={form.contact_information} onChange={(event) => setForm({ ...form, contact_information: event.target.value })} placeholder="Oficiální kontakt nebo pokyn, kam předat informace." />
            </Field>
            <p className="text-sm text-amber-700 dark:text-amber-300">
              Nezveřejňujte soukromé adresy, neověřené informace ani údaje, které by mohly ohrozit osobu či vyšetřování.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                type="submit"
                value={isAdmin ? editingStatus === "resolved" ? "resolved" : "published" : "pending"}
                disabled={saving}
              >
                {saving ? "Ukládám…" : isAdmin ? editingStatus === "resolved" ? "Uložit změny (uzavřeno)" : "Uložit a zveřejnit" : "Odeslat ke schválení"}
              </Button>
              {isAdmin && <Button type="submit" value="draft" variant="outline" disabled={saving}>Uložit koncept</Button>}
              {editingId && <Button type="button" variant="ghost" onClick={resetForm}>Zrušit úpravy</Button>}
            </div>
          </form>
        </CardContent>
      </Card>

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
                  <Badge variant="outline">{statusLabels[item.status]}</Badge>
                </div>
                <p className="font-semibold">{item.case_number} · {item.person_name}</p>
                <p className="text-sm text-muted-foreground">Zobrazení: {item.view_count}{item.expires_on ? ` · Platnost do ${item.expires_on}` : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(isAdmin || item.status === "draft" || item.status === "pending") && (
                  <Button type="button" size="sm" variant="outline" onClick={() => editCase(item)}>Upravit</Button>
                )}
                {isAdmin && item.status !== "published" && item.status !== "resolved" && (
                  <Button type="button" size="sm" onClick={() => void changeStatus(item, "published")}>Schválit a zveřejnit</Button>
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
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="text-sm text-primary" role="status">{notice}</p>}
    </div>
  );
};

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return <div className="space-y-2"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

export default WantedAdmin;
