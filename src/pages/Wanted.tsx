import { useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Eye, MapPin, Search, UserRound, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { notifyWantedCaseRequest } from "@/lib/wanted-discord-notifications";
import {
  formatRewardDisplay,
  getWantedAlertLabel,
  normalizePhotoPositions,
  recordPublicContentView,
  WANTED_ALERT_BADGE_CLASSES,
  type WantedCase,
} from "@/lib/public-content";

const Wanted = () => {
  const client = getSupabaseClient();
  const [cases, setCases] = useState<WantedCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "wanted" | "missing">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [photoIndexes, setPhotoIndexes] = useState<Record<string, number>>({});
  const [requesterId, setRequesterId] = useState<string | null>(null);
  const [requestCase, setRequestCase] = useState<WantedCase | null>(null);
  const [requestAction, setRequestAction] = useState<"edit" | "close" | "delete" | "other">("edit");
  const [requestDetails, setRequestDetails] = useState("");
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestNotice, setRequestNotice] = useState("");
  const [requestError, setRequestError] = useState("");

  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;
    client
      .from("public_wanted_cases")
      .select("id, case_type, alert_level, case_number, person_name, age, summary, aliases, reward, build, origin, height_weight, hair_eyes, charges, physical_description, last_seen_location, last_seen_date, contact_information, photo_url, photo_paths, photo_positions, status, expires_on, view_count, published_at, created_at")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) {
          setError(`Případy se nepodařilo načíst: ${queryError.message}`);
        } else {
          setCases((data ?? []) as WantedCase[]);
        }
        setLoading(false);
      });

    return () => { active = false; };
  }, [client]);

  useEffect(() => {
    if (!client) return;
    let active = true;
    void client.auth.getUser().then(async ({ data, error: authError }) => {
      if (!active) return;
      if (authError) {
        setRequestError(`Přihlášení se nepodařilo ověřit: ${authError.message}`);
        return;
      }
      if (!data.user) return;
      const { data: canManageWanted, error: permissionError } = await client.rpc(
        "has_web_permission",
        { permission_name: "wanted" },
      );
      if (!active) return;
      if (permissionError) {
        setRequestError(`Oprávnění k žádostem se nepodařilo ověřit: ${permissionError.message}`);
        return;
      }
      if (canManageWanted) setRequesterId(data.user.id);
    }).catch((authError: unknown) => {
      if (active) {
        setRequestError(`Přihlášení se nepodařilo ověřit: ${authError instanceof Error ? authError.message : "Neznámá chyba"}`);
      }
    });
    return () => { active = false; };
  }, [client]);

  const visibleCases = filter === "all" ? cases : cases.filter((item) => item.case_type === filter);

  const submitCaseRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client || !requestCase || !requesterId) return;
    setSubmittingRequest(true);
    setRequestError("");
    setRequestNotice("");

    const { data, error: insertError } = await client
      .from("wanted_case_requests")
      .insert({
        case_id: requestCase.id,
        case_type: requestCase.case_type,
        case_number: requestCase.case_number,
        person_name: requestCase.person_name,
        action: requestAction,
        details: requestDetails.trim(),
        requester_id: requesterId,
      })
      .select("id")
      .single();
    if (insertError) {
      setRequestError(`Žádost se nepodařilo uložit: ${insertError.message}`);
      setSubmittingRequest(false);
      return;
    }

    const notificationError = await notifyWantedCaseRequest(client, data.id);
    setRequestCase(null);
    setRequestDetails("");
    setRequestNotice(notificationError
      ? "Žádost byla uložena, ale upozornění správci na Discord se nepodařilo odeslat."
      : "Žádost byla odeslána správci.");
    if (notificationError) {
      setRequestError(`Žádost zůstala uložená. Discord: ${notificationError}`);
    }
    setSubmittingRequest(false);
  };

  const toggleDetails = async (item: WantedCase) => {
    if (expandedId === item.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(item.id);
    if (!client) return;
    const incremented = await recordPublicContentView(client, "wanted", item.id);
    if (incremented) {
      setCases((current) => current.map((entry) =>
        entry.id === item.id ? { ...entry, view_count: entry.view_count + 1 } : entry
      ));
    }
  };

  return (
    <main className="container mx-auto min-h-[60vh] px-4 py-12">
      <header className="page-hero mx-auto mb-10 max-w-3xl rounded-2xl px-6 py-12 text-center">
        <Badge variant="outline" className="mb-4">Veřejná výzva</Badge>
        <h1 className="text-4xl font-bold text-primary sm:text-5xl">Hledané a pohřešované osoby</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Aktuální informace a žádosti o pomoc při pátrání v Los Santos a Blaine County.
        </p>
      </header>

      <div className="mx-auto mb-8 flex max-w-5xl flex-wrap justify-center gap-2" aria-label="Filtrovat případy">
        <Button variant={filter === "all" ? "default" : "outline"} onClick={() => setFilter("all")}>
          Všechny případy
        </Button>
        <Button variant={filter === "wanted" ? "default" : "outline"} onClick={() => setFilter("wanted")}>
          <Search className="mr-2 h-4 w-4" /> Hledané osoby
        </Button>
        <Button variant={filter === "missing" ? "default" : "outline"} onClick={() => setFilter("missing")}>
          <Users className="mr-2 h-4 w-4" /> Pohřešované osoby
        </Button>
      </div>

      {!isSupabaseConfigured ? (
        <Card className="mx-auto max-w-3xl">
          <CardContent className="py-8 text-center text-muted-foreground">
            Veřejný seznam bude dostupný po připojení databáze webu.
          </CardContent>
        </Card>
      ) : loading ? (
        <p className="py-12 text-center text-muted-foreground">Načítám aktuální případy…</p>
      ) : error ? (
        <p className="py-12 text-center text-destructive" role="alert">{error}</p>
      ) : visibleCases.length === 0 ? (
        <Card className="mx-auto max-w-3xl">
          <CardHeader className="text-center">
            <CardTitle>Momentálně nejsou zveřejněné žádné aktivní případy</CardTitle>
            <CardDescription>Pokud se objeví nová výzva, bude uvedena právě zde.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="mx-auto grid max-w-7xl gap-6 md:grid-cols-2 xl:grid-cols-3">
          {visibleCases.map((item) => {
            const isMissing = item.case_type === "missing";
            const isExpanded = expandedId === item.id;
            const photos = item.photo_paths.length ? item.photo_paths : item.photo_url ? [item.photo_url] : [];
            const photoPositions = normalizePhotoPositions(item.photo_positions, photos.length);
            const photoIndex = Math.min(photoIndexes[item.id] ?? 0, Math.max(photos.length - 1, 0));
            const currentPhoto = photos[photoIndex];
            const photoUrl = currentPhoto?.startsWith("http")
              ? currentPhoto
              : client?.storage.from("media-press-release-images").getPublicUrl(currentPhoto ?? "").data.publicUrl;
            const goToPhoto = (direction: -1 | 1) => setPhotoIndexes((current) => ({
              ...current,
              [item.id]: (photoIndex + direction + photos.length) % photos.length,
            }));
            return (
              <Card key={item.id} className={`overflow-hidden shadow-lg ${isMissing ? "border-amber-500/60 bg-amber-50/20 dark:bg-amber-950/10" : "border-rose-700/70 bg-rose-50/25 dark:bg-rose-950/15"}`}>
                <div className="relative">
                  <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-slate-950">
                    {currentPhoto ? (
                      <img
                        src={photoUrl}
                        alt={`Fotografie osoby z případu ${item.case_number}`}
                        className="h-full w-full object-cover"
                        style={{ objectPosition: `${photoPositions[photoIndex]?.x ?? 50}% ${photoPositions[photoIndex]?.y ?? 50}%` }}
                        loading="lazy"
                      />
                    ) : (
                      <UserRound className="h-24 w-24 text-muted-foreground/40" aria-hidden="true" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-black/20" />
                    <Badge className={`absolute left-4 top-4 uppercase tracking-wider ${isMissing ? "bg-amber-300 text-amber-950" : "bg-rose-700 text-white"}`}>
                      {isMissing ? "Pohřešovaná osoba" : "Hledaná osoba"}
                    </Badge>
                    {!isMissing && (
                      <div className="absolute right-4 top-4 rounded-lg border border-amber-400/50 bg-black/75 px-4 py-2 text-right text-amber-200">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em]">Odměna</p>
                        <p className="text-lg font-extrabold">{formatRewardDisplay(item.reward)}</p>
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                      <h2 className="text-2xl font-black uppercase leading-tight drop-shadow">{item.person_name}</h2>
                      {item.aliases && <p className="mt-1 text-sm font-semibold text-rose-200">„{item.aliases}“</p>}
                      <p className="mt-2 text-xs font-bold tracking-widest text-slate-300">{item.case_number}</p>
                    </div>
                    {photos.length > 1 && (
                      <>
                        <Button type="button" size="icon" variant="secondary" className="absolute left-2 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full opacity-90" aria-label="Předchozí fotografie" onClick={() => goToPhoto(-1)}><ChevronLeft className="h-4 w-4" /></Button>
                        <Button type="button" size="icon" variant="secondary" className="absolute right-2 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full opacity-90" aria-label="Další fotografie" onClick={() => goToPhoto(1)}><ChevronRight className="h-4 w-4" /></Button>
                      </>
                    )}
                  </div>
                  {photos.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto border-b p-3">
                      {photos.map((photo, index) => {
                        const src = photo.startsWith("http")
                          ? photo
                          : client?.storage.from("media-press-release-images").getPublicUrl(photo).data.publicUrl;
                        return (
                          <button key={`${photo}-${index}`} type="button" className={`shrink-0 overflow-hidden rounded border-2 ${index === photoIndex ? isMissing ? "border-amber-500" : "border-rose-600" : "border-transparent"}`} aria-label={`Zobrazit fotografii ${index + 1}`} onClick={() => setPhotoIndexes((current) => ({ ...current, [item.id]: index }))}>
                          <img src={src} alt="" className="h-14 w-16 object-cover" style={{ objectPosition: `${photoPositions[index]?.x ?? 50}% ${photoPositions[index]?.y ?? 50}%` }} />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <CardContent className="space-y-5 p-5">
                  <Badge variant="outline" className={WANTED_ALERT_BADGE_CLASSES[item.alert_level]}>
                    {getWantedAlertLabel(item.case_type, item.alert_level)}
                  </Badge>
                  <div className="grid grid-cols-2 gap-x-5 gap-y-4 text-sm">
                    {item.age !== null && <Detail label="Věk" value={String(item.age)} />}
                    {item.build && <Detail label="Postava" value={item.build} />}
                    {item.origin && <Detail label="Původ" value={item.origin} />}
                    {item.height_weight && <Detail label="Výška / váha" value={item.height_weight} />}
                    {item.hair_eyes && <Detail label="Vlasy / oči" value={item.hair_eyes} />}
                    {item.last_seen_location && (
                      <div className="col-span-2">
                        <Detail
                          label={isMissing ? "Naposledy spatřen/a" : "Poslední známá lokalita"}
                          value={`${item.last_seen_location}${item.last_seen_date ? ` · ${new Date(`${item.last_seen_date}T00:00:00`).toLocaleDateString("cs-CZ")}` : ""}`}
                          icon={<MapPin className="h-3.5 w-3.5" />}
                        />
                      </div>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.summary}</p>
                  {isExpanded && item.physical_description && (
                    <div>
                      <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">Popis osoby</p>
                      <p className="text-sm leading-relaxed">{item.physical_description}</p>
                    </div>
                  )}
                  {item.charges.length > 0 && (
                    <div>
                      <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-rose-700 dark:text-rose-300">Obvinění / trestné činy</p>
                      <div className="flex flex-wrap gap-2">
                        {item.charges.map((charge) => <Badge key={charge} variant="outline" className="border-rose-700/40 bg-rose-950/10">{charge}</Badge>)}
                      </div>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Spis</p>
                      <p className="font-bold">{item.case_number}</p>
                    </div>
                    <p className="flex items-center gap-1 text-xs text-muted-foreground"><Eye className="h-3.5 w-3.5" /> {item.view_count} zobrazení</p>
                  </div>
                  <div className="rounded-md border border-sky-800/20 bg-sky-950/5 p-3 text-sm">
                    <strong>Informace / tip:</strong> {item.contact_information}
                  </div>
                  {requesterId && (
                    <Button type="button" variant="outline" className="w-full" onClick={() => {
                      setRequestCase(item);
                      setRequestAction("edit");
                      setRequestDetails("");
                      setRequestError("");
                      setRequestNotice("");
                    }}>
                      Požádat o změnu případu
                    </Button>
                  )}
                  {!isExpanded && item.physical_description && (
                    <Button variant="ghost" className="h-auto p-0 text-sm" onClick={() => void toggleDetails(item)}>
                      Zobrazit úplný popis
                    </Button>
                  )}
                  {isExpanded && (
                    <Button variant="ghost" className="h-auto p-0 text-sm" onClick={() => setExpandedId(null)}>
                      Skrýt úplný popis
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <aside className="mx-auto mt-10 flex max-w-5xl gap-3 rounded-lg border border-sky-700/25 bg-sky-900/5 p-4 text-sm">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-sky-700 dark:text-sky-300" />
        <p>
          <strong>Bezpečnost:</strong> Nepokoušejte se hledanou osobu sami zadržet ani konfrontovat.
          Informace předejte uvedenému kontaktu nebo příslušným složkám. Při bezprostředním ohrožení
          použijte oficiální tísňovou linku.
        </p>
      </aside>
      {requestNotice && <p className="mx-auto mt-4 max-w-5xl text-sm text-primary" role="status">{requestNotice}</p>}
      {requestError && <p className="mx-auto mt-2 max-w-5xl text-sm text-destructive" role="alert">{requestError}</p>}
      <Dialog open={Boolean(requestCase)} onOpenChange={(open) => {
        if (!open && !submittingRequest) setRequestCase(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Požádat o změnu případu</DialogTitle>
            <DialogDescription>
              Žádost k případu {requestCase?.case_number} · {requestCase?.person_name} odešleme správci na Discord.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => void submitCaseRequest(event)}>
            <div className="space-y-2">
              <Label htmlFor="wanted-request-action">Požadovaná akce</Label>
              <select
                id="wanted-request-action"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={requestAction}
                onChange={(event) => setRequestAction(event.target.value as typeof requestAction)}
              >
                <option value="edit">Úprava údajů</option>
                <option value="close">Uzavření případu</option>
                <option value="delete">Odstranění případu</option>
                <option value="other">Jiné</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="wanted-request-details">Popis žádosti</Label>
              <Textarea
                id="wanted-request-details"
                required
                minLength={5}
                maxLength={1500}
                rows={5}
                value={requestDetails}
                onChange={(event) => setRequestDetails(event.target.value)}
                placeholder="Co je potřeba upravit nebo proč případ uzavřít?"
              />
            </div>
            {requestError && <p className="text-sm text-destructive" role="alert">{requestError}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" disabled={submittingRequest} onClick={() => setRequestCase(null)}>Zrušit</Button>
              <Button type="submit" disabled={submittingRequest}>
                {submittingRequest ? "Odesílám…" : "Odeslat žádost"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
};

function Detail({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{icon}{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  );
}

export default Wanted;
