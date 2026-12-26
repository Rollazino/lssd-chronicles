import { useEffect, useState } from "react";
import { AlertTriangle, Eye, MapPin, Search, UserRound, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { recordPublicContentView, type WantedCase } from "@/lib/public-content";

const Wanted = () => {
  const client = getSupabaseClient();
  const [cases, setCases] = useState<WantedCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "wanted" | "missing">("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;
    client
      .from("public_wanted_cases")
      .select("id, case_type, case_number, person_name, age, summary, physical_description, last_seen_location, last_seen_date, contact_information, photo_url, status, expires_on, view_count, published_at, created_at")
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

  const visibleCases = filter === "all" ? cases : cases.filter((item) => item.case_type === filter);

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
      <header className="mx-auto mb-10 max-w-3xl text-center">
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
        <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-2">
          {visibleCases.map((item) => {
            const isMissing = item.case_type === "missing";
            const isExpanded = expandedId === item.id;
            return (
              <Card key={item.id} className="overflow-hidden">
                <div className="grid sm:grid-cols-[200px_1fr]">
                  <div className="flex min-h-56 items-center justify-center bg-muted">
                    {item.photo_url ? (
                      <img
                        src={item.photo_url}
                        alt={`Fotografie osoby z případu ${item.case_number}`}
                        className="h-full max-h-80 w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <UserRound className="h-20 w-20 text-muted-foreground/50" aria-hidden="true" />
                    )}
                  </div>
                  <div className="p-5">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <Badge variant={isMissing ? "secondary" : "destructive"}>
                        {isMissing ? "Pohřešovaná osoba" : "Hledaná osoba"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{item.case_number}</span>
                    </div>
                    <h2 className="text-xl font-semibold text-primary">{item.person_name}</h2>
                    {item.age !== null && <p className="mt-1 text-sm text-muted-foreground">Věk: {item.age}</p>}
                    <p className="mt-3 line-clamp-4 text-sm text-muted-foreground">{item.summary}</p>
                    <Button className="mt-4" variant="outline" onClick={() => void toggleDetails(item)}>
                      <Eye className="mr-2 h-4 w-4" />
                      {isExpanded ? "Skrýt podrobnosti" : "Zobrazit podrobnosti"}
                    </Button>
                    <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                      <Eye className="h-3.5 w-3.5" /> Zobrazení: {item.view_count}
                    </p>
                  </div>
                </div>
                {isExpanded && (
                  <CardContent className="space-y-4 border-t pt-5">
                    {item.physical_description && <p><strong>Popis:</strong> {item.physical_description}</p>}
                    {item.last_seen_location && (
                      <p className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span><strong>Naposledy spatřen/a:</strong> {item.last_seen_location}
                          {item.last_seen_date && ` · ${new Date(`${item.last_seen_date}T00:00:00`).toLocaleDateString("cs-CZ")}`}
                        </span>
                      </p>
                    )}
                    <div className="rounded-md border bg-muted/40 p-3 text-sm">
                      <strong>Kontakt:</strong> {item.contact_information}
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <aside className="mx-auto mt-10 flex max-w-5xl gap-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <p>
          <strong>Bezpečnost:</strong> Nepokoušejte se hledanou osobu sami zadržet ani konfrontovat.
          Informace předejte uvedenému kontaktu nebo příslušným složkám. Při bezprostředním ohrožení
          použijte oficiální tísňovou linku.
        </p>
      </aside>
    </main>
  );
};

export default Wanted;
