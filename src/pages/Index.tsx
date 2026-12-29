import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NavLink, type NavLinkProps } from "react-router-dom";
function ScrollToTopNavLink(props: NavLinkProps) {
  const handleClick = useCallback((e: MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(e);
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [props]);
  return <NavLink {...props} onClick={handleClick} />;
}

function ScrollToMediaSectionNavLink(props: NavLinkProps) {
  const handleClick = useCallback((e: MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(e);
    setTimeout(() => {
      const el = document.getElementById("media-vozovy-park");
      if (el) {
        el.classList.add("ring-4", "ring-primary");
        el.scrollIntoView({ behavior: "auto" });
        setTimeout(() => el.classList.remove("ring-4", "ring-primary"), 2000);
      }
    }, 100);
  }, [props]);
  return <NavLink {...props} onClick={handleClick} />;
}
function ScrollToUniformSectionNavLink(props: NavLinkProps) {
  const handleClick = useCallback((e: MouseEvent<HTMLAnchorElement>) => {
    props.onClick?.(e);
    setTimeout(() => {
      const el = document.getElementById("uniform-showcase");
      if (el) {
        const yOffset = -window.innerHeight * 0.1; // Adjust to ensure the section starts at the top
        const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
        window.scrollTo({ top: y, behavior: "smooth" });
        el.classList.add("ring-4", "ring-primary");
        setTimeout(() => el.classList.remove("ring-4", "ring-primary"), 2000);
      }
    }, 100);
  }, [props]);
  return <NavLink {...props} onClick={handleClick} />;
}
import { Shield, Users, Car, Phone, AlertTriangle, FileText, Calendar, Award, ChevronRight, Building, Eye, ArrowRight } from "lucide-react";
import lssdHQ from "@/assets/Sbor.png";
import sheriffPortrait from "@/assets/Sheriff.png";
import patrolFleet from "@/assets/auata.png";
import { isSeptemberRemembrancePeriod } from "@/lib/remembrance";
import { isMovemberPeriod } from "@/lib/movember";
import { isNewStationAnnouncementPeriod } from "@/lib/new-station";
import { useLocalization } from "@/lib/localization-context";
import { getSupabaseClient } from "@/lib/supabase";
import type { HomeAnnouncement } from "@/lib/home-announcements";
import { recordPublicContentView, recordStaticContentView } from "@/lib/public-content";

//low - aktualizace, medium - důležité, high - priorita

type HomeAnnouncementCard = {
  id?: string;
  databaseId?: string;
  legacyKey?: string;
  date: string;
  title: string;
  description: string;
  content: string;
  author: string;
  priority: "low" | "medium" | "high";
  images?: string[];
  viewCount?: number;
};

const Index = () => {
  const { language, t } = useLocalization();
  const client = getSupabaseClient();

  const announcements = useMemo<HomeAnnouncementCard[]>(() => [
    {
      date: "2026-07-05",
      title: "Odchod do výslužby - Sergeant II James Hathron",
      description: "Sergeant II James Hathron odchází po úctyhodných 43 letech služby u ozbrojených složek do zaslouženého důchodu.",
      content: "Během své bohaté kariéry se nesmazatelně zapsal do historie naší komunity. Stál u zrodu a rozvoje kynologické jednotky K-9, úspěšně vedl detektivní oddělení z pozice Commander a své obrovské zkušenosti z vyšetřování v posledních letech předával kolegům u LSSD. Za jeho obětavost mu byla mimo jiné udělena Medaile za vynikající službu. Děkujeme mu za jeho celoživotní nasazení, profesionalitu a ochranu občanů. Přejeme mu mnoho zdraví a klidnou penzi. Více informací naleznete v záložce Média",
      author: "Lieutenant - Jayden Sinns",
      priority: "medium"
    },
    {
      date: "2025-10-28",
      title: "Nové usnesení vedení ohledně stížností v rámci sboru",
      description: "Los Santos County Sheriff’s Department přijímá nové usnesení týkající se přijímání a řešení stížností.",
      content: "Los Santos County Sheriff’s Department oznamuje přijetí nového usnesení vedení ze dne 26.10.2025 týkajícího se přijímání a řešení stížností v rámci sboru. Dokument stanovuje jednotný a transparentní postup pro vyhodnocování podnětů, jejich rozdělení podle závažnosti a následné řešení odpovědnými složkami. Cílem usnesení je zajistit přehledný a spravedlivý systém nakládání se stížnostmi členů i veřejnosti, posílit odpovědnost a zachovat profesionální přístup při každém interním šetření. Součástí usnesení je také uznání Internal Affairs Division ze strany LSSD, jejímž primárním úkolem je dohlížet na závažné případy vyžadující prošetření ze strany komisařství. Tento krok představuje další posílení transparentnosti, důvěry veřejnosti a integrity Los Santos County Sheriff’s Department. Více informací naleznete v záložce média -> Mediální materiály.",
      author: "Division Chief - Anthony Woods",
      priority: "medium"
    },
    {
      date: "2025-09-01",
      title: "Znovuotevření stanice LSSD - Davis",
      description: "Stanice LSSD v Davis je opět otevřena po kompletní rekonstrukci.",
      content: "S radostí oznamujeme, že stanice Sheriff’s Department v Davis, která byla vážně poškozena požárem, prošla kompletní rekonstrukcí a od 1. září 2025 je znovu plně otevřena veřejnosti. Děkujeme občanům za trpělivost a podporu během období uzavření. Těšíme se na pokračování spolupráce při zajišťování bezpečnosti a pořádku v naší komunitě.",
      author: "Sheriff - Jayden Sinns",
      priority: "medium"
    },
      {
      date: "2025-08-19",
      title: "Tisková zpráva k anonymním výhrůžkám",
      description: "Los Santos Sheriff's Department vydává oficiální tiskovou zprávu k anonymním výhrůžkám.",
      content: "Los Santos Sheriff's Department vydává oficiální tiskovou zprávu k anonymním výhrůžkám, které se v posledních dnech objevily na internetu a které cílí na naše příslušníky. Ve zprávě se jasně vymezujeme proti zastrašování ozbrojených složek a informujeme o krocích, které podnikáme. Více informací najdete v poslední tiskové zprávě",
      author: "Sheriff - Jayden Sinns",
      priority: "medium"
    },
    {
      date: "2025-08-18",
      title: "Zvýšení bezpečnostních opatření v Los Santos",
      description: "Z důvodu extrémně zvýšené kriminality v oblasti.",
      content: "Vzhledem k aktuální bezpečnostní situaci přechází Los Santos Sheriff's Department do stavu nejvyššího stupně ohrožení. Tento krok byl přijat v reakci na bezprostřední a vážné riziko ohrožení bezpečnosti občanů a majetku. Veškeré kroky a opatření jsou zaměřeny na maximální ochranu veřejnosti a zajištění pořádku v ulicích. Žádáme obyvatele, aby dbali pokynů šerifů a zachovali klid",
      author: "Undersheriff - Peter Wellington",
      priority: "high"
    },
    {
      date: "2025-08-15",
      title: "Zvýšení bezpečnostních opatření v Los Santos",
      description: "Z důvodu zvýšené kriminality v oblasti.",
      content: "Vzhledem k aktuální bezpečnostní situaci přechází Los Santos Sheriff's Department do stavu střední stupeň ohrožení. Tento krok byl přijat v reakci na zvýšené riziko ohrožení bezpečnosti občanů a majetku. Veškeré kroky a opatření jsou směřovány k ochraně veřejnosti a zajištění pořádku v ulicích. Žádáme obyvatele, aby dbali pokynů šerifů a zachovali klid.",
      author: "Undersheriff - Peter Wellington",
      priority: "high"
    },
    {
      date: "2024-08-13",
      title: "Dočasné uzavření stanice LSSD - Davis",
      description: "V důsledku požáru na stanici - Davis.",
      content: "V souvislosti s nedávným požárem na stanici Sheriff’s Department v Davis byla budova vážně poškozena a je dočasně mimo provoz. V současné době již na místě pracují demoliční služby a zároveň byly zahájeny přípravné práce na výstavbě nové stanice. Prosíme veřejnost, aby respektovala omezení pohybu v okolí objektu. Veškeré služby pro občany zůstávají zajištěny prostřednictvím ostatních stanovišť.",
      images: [
        "/images/info/2025-08-13/image.jpg",
        "/images/info/2025-08-13/image2.jpg",
      ],
      author: "Sheriff - Jayden Sinns",
      priority: "medium"
    },
  ], []);

  const [publishedAnnouncements, setPublishedAnnouncements] = useState<HomeAnnouncement[]>([]);
  const [staticAnnouncementViews, setStaticAnnouncementViews] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!client) return;
    let active = true;
    client
      .from("public_home_announcements")
      .select("id, date, title, excerpt, content, author, priority, image_paths, view_count")
      .eq("status", "published")
      .order("date", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error("Unable to load public home announcements:", error.message);
        } else {
          setPublishedAnnouncements((data ?? []) as HomeAnnouncement[]);
        }
      });
    return () => { active = false; };
  }, [client]);

  useEffect(() => {
    if (!client) return;
    let active = true;
    const contentKeys = announcements.map((item) => `home-${item.date}`);
    client
      .from("static_content_views")
      .select("content_key, view_count")
      .in("content_key", contentKeys)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error("Unable to load static home announcement views:", error.message);
          return;
        }
        setStaticAnnouncementViews(Object.fromEntries(
          (data ?? []).map((item) => [item.content_key, Number(item.view_count)]),
        ));
      });
    return () => { active = false; };
  }, [announcements, client]);

  const databaseAnnouncements: HomeAnnouncementCard[] = publishedAnnouncements.map((item) => ({
    id: `announcement-${item.id}`,
    databaseId: item.id,
    date: item.date,
    title: item.title,
    description: item.excerpt,
    content: item.content,
    author: item.author,
    priority: item.priority,
    images: item.image_paths.map((path) =>
      client?.storage.from("media-press-release-images").getPublicUrl(path).data.publicUrl ?? path
    ),
    viewCount: item.view_count,
  }));
  const allAnnouncements: HomeAnnouncementCard[] = [
    ...databaseAnnouncements,
    ...announcements.map((item) => {
      const legacyKey = `home-${item.date}`;
      return {
        ...item,
        legacyKey,
        viewCount: staticAnnouncementViews[legacyKey] ?? 0,
      };
    }),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const quickStats = [
    { icon: Shield, label: t("statsDeputies"), value: "40+" },
    { icon: Users, label: t("statsResidents"), value: "2,1M" },
    { icon: Car, label: t("statsVehicles"), value: "30+" },
    { icon: Building, label: t("stations"), value: "2" }
  ];

  const [showAll, setShowAll] = useState(false);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const visibleAnnouncements = showAll ? allAnnouncements : allAnnouncements.slice(0, 3);
  const showRemembranceBanner = isSeptemberRemembrancePeriod();
  const showMovemberBanner = isMovemberPeriod();
  const showNewStationBanner = isNewStationAnnouncementPeriod();

  return (
    <div className="bg-background">

      {showRemembranceBanner && (
        <section className="border-b border-amber-300/30 bg-[#171b18] text-stone-100">
          <div className="container mx-auto flex flex-col items-start justify-between gap-4 px-4 py-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-amber-300">11/09/2001</p>
              <p className="mt-1 text-sm text-stone-300">{t("remembranceMessage")}</p>
            </div>
            <ScrollToTopNavLink to="/11-zari">
              <Button variant="outline" className="border-stone-500 bg-transparent text-stone-100 hover:bg-stone-100 hover:text-stone-950">
                {t("remembrancePage")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </ScrollToTopNavLink>
          </div>
        </section>
      )}

      {showMovemberBanner && (
        <section className="border-b border-sky-300/30 bg-[#171e27] text-slate-100">
          <div className="container mx-auto flex flex-col items-start justify-between gap-4 px-4 py-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <img
                src="/images/media/2026-11-01/image.png"
                alt=""
                className="hidden h-16 w-28 rounded object-cover sm:block"
              />
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-sky-300">
                  Movember · Měsíc mužského zdraví
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  Pečujme o své zdraví, mluvme otevřeně a podporujme se navzájem.
                </p>
              </div>
            </div>
            <ScrollToTopNavLink to="/movember">
              <Button variant="outline" className="border-slate-500 bg-transparent text-slate-100 hover:bg-slate-100 hover:text-slate-950">
                Stránka Movember
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </ScrollToTopNavLink>
          </div>
        </section>
      )}

      {showNewStationBanner && (
        <section className="border-b border-emerald-300/30 bg-[#17231f] text-stone-100">
          <div className="container mx-auto flex flex-col items-start justify-between gap-4 px-4 py-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <Building className="hidden h-12 w-12 text-emerald-300 sm:block" />
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-emerald-300">
                  Nová stanice LSSD
                </p>
                <p className="mt-1 text-sm text-stone-300">
                  Představujeme novou stanici a její zázemí pro LSSD i Park Rangers.
                </p>
              </div>
            </div>
            <ScrollToTopNavLink to="/media">
              <Button variant="outline" className="border-stone-500 bg-transparent text-stone-100 hover:bg-stone-100 hover:text-stone-950">
                Přečíst článek
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </ScrollToTopNavLink>
          </div>
        </section>
      )}

      {/* Hero Section */}
      <section className="home-hero relative flex items-center overflow-hidden">
        <div
          className="home-hero-image absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${lssdHQ})` }}
        >
          <div className="absolute inset-0 bg-gradient-to-r from-[#0b211a]/95 via-[#0b211a]/72 to-[#0b211a]/25"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b211a]/55 via-transparent to-[#0b211a]/15"></div>
        </div>

        <div className="home-hero-content relative z-10 w-full max-w-7xl mx-auto px-6 py-24 text-primary-foreground sm:px-10 lg:px-14">
          <div className="max-w-3xl">
            <p className="home-hero-eyebrow mb-6 flex items-center gap-3 text-xs font-semibold uppercase text-amber-200 sm:text-sm">
              <span className="h-px w-9 bg-amber-300"></span>
              Los Santos County · Est. 1872
            </p>
            <h1 className="home-hero-title mb-7 max-w-4xl font-semibold">
              Los Santos Sheriff's Department
            </h1>
            <p className="mb-9 max-w-2xl text-lg leading-relaxed text-white/85 sm:text-xl">
              {t("homeTagline")}
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" variant="secondary" className="min-h-12 px-6 text-base font-semibold shadow-lg">
                <AlertTriangle className="mr-2 h-5 w-5" />
                {t("emergency")}
              </Button>
              <ScrollToTopNavLink to="/recruitment">
                <Button size="lg" variant="outline" className="min-h-12 w-full border-white/40 bg-white/5 px-6 text-base text-white backdrop-blur-sm hover:bg-white hover:text-primary sm:w-auto">
                  {t("joinUs")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </ScrollToTopNavLink>
            </div>
            {/*
            <Button size="lg" variant="outline" className="text-lg px-8 bg-primary-foreground/10 border-primary-foreground text-primary-foreground hover:bg-primary-foreground hover:text-primary">
              <Phone className="mr-2 h-5 w-5" />
              Linka pro neurgentní případy: (555) 123-4567
            </Button>
            */}
          </div>
        </div>
      </section>

      {/* Sheriff's Welcome Message */}
      <section className="py-16 bg-card">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div>
                <img
                  src={sheriffPortrait}
                  alt="Sheriff Daniel Miller"
                  className="w-full max-w-md mx-auto rounded-lg professional-shadow"
                />
              </div>
              <div className="space-y-6">
                {/* <div>
                  <Badge variant="outline" className="mb-4">Uvítací zpráva</Badge>
                  <h2 className="text-3xl md:text-4xl font-bold text-primary mb-4">
                    Zpráva od šerifa Millera
                  </h2>
                </div>
                <div className="space-y-4 text-muted-foreground leading-relaxed">
                  <p>
                    „Vítejte na webových stránkách Los Santos Sheriff's Department. Jako váš šerif
                    mám tu čest vést tento výjimečný tým oddaných profesionálů, kteří
                    neúnavně pracují na bezpečnosti naší komunity.“
                  </p>
                  <p>
                    „Náš úřad je postaven na základech integrity, respektu a odpovědnosti.
                    Zavazujeme se budovat silná partnerství s komunitami, kterým sloužíme,
                    a zajistit, aby se každý občan cítil chráněný a vážený.“
                  </p>
                  <p>
                    „Doporučuji vám prozkoumat naše stránky a dozvědět se více o našich službách,
                    programech a vynikajících mužích a ženách, kteří tvoří rodinu LSSD.“
                  </p>
                </div>
                <div className="pt-4">
                  <p className="font-semibold text-primary">Daniel Miller</p>
                  <p className="text-sm text-muted-foreground">Sheriff of LSSD</p>
                </div>
              </div> */}
              <div>
                  <Badge variant="outline" className="mb-4">{t("welcomeMessage")}</Badge>
                  <h2 className="home-section-heading text-3xl md:text-4xl font-bold text-primary mb-4">
                    {t("sheriffMessage")}
                  </h2>
                </div>
                <div className="space-y-4 text-muted-foreground leading-relaxed">
                  <p>
                    „Vítejte na strankách úřadu Los Santos Sheriffʼs Department“
                  </p>
                  <p>
                    „{t("serviceStatement")}“
                  </p>
                  <p>
                    „Úřad Sheriffa zastává tradiční hodnoty, kdy každý kolega a kolegyně denně usilují o zachování bezpečí a klidu.“
                  </p>
                  <p>
                    „Objevte projekty a práci sboru Los Santos Sheriffʼs Department na těchto stránkách.“
                  </p>
                </div>
                <div className="pt-4">
                  <p className="font-semibold text-primary">Dino Lopez</p>
                  <p className="text-sm text-muted-foreground">Sheriff of Los Santos Sheriff’s Department</p>
                  <p>"A Tradition of Service"</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Stats */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {quickStats.map((stat, index) => (
              <Card key={index} className="home-stat-card text-center">
                <CardContent className="pt-6">
                  <stat.icon className="h-8 w-8 mx-auto text-primary mb-3" />
                  <p className="text-3xl font-bold text-primary mb-1">{stat.value}</p>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Announcements */}
      <section id="oznameni" className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <Badge variant="outline" className="mb-4">{t("latestUpdates")}</Badge>
              <h2 className="home-section-heading text-3xl md:text-4xl font-bold text-primary mb-4">
                {t("announcements")}
              </h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                {t("latestUpdatesDescription")}
              </p>
            </div>

            <div className="space-y-6">
              {visibleAnnouncements.map((announcement, index) => (
                <Card key={announcement.id ?? `${announcement.date}-${announcement.title}`} className="hover:shadow-lg transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-3">
                          <Badge
                            variant={announcement.priority === "high" ? "destructive" :
                              announcement.priority === "medium" ? "default" : "secondary"}
                          >
                            {announcement.priority === "high" ? t("priority") :
                              announcement.priority === "medium" ? t("important") : t("updates")}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            {new Date(announcement.date).toLocaleDateString(
                              { cs: "cs-CZ", sk: "sk-SK", en: "en-US", de: "de-DE" }[language],
                            )}
                          </span>
                        </div>
                        <h3 className="text-xl font-semibold text-primary mb-2">
                          {announcement.title}
                        </h3>
                        <p className="text-muted-foreground">
                          {announcement.description}
                        </p>
                        {announcement.viewCount !== undefined && (
                          <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                            <Eye className="h-3.5 w-3.5" /> Zobrazení: {announcement.viewCount}
                          </p>
                        )}
                        {expandedIndex === index && (
                          <div className="mt-4 text-muted-foreground">
                            {announcement.content}
                            {announcement.images && announcement.images.length > 0 && (
                              <div className="flex flex-wrap gap-4 mt-6">
                                {announcement.images.map((img, idx) => (
                                  <div
                                    key={idx}
                                    className={`flex-1 ${
                                      announcement.images.length === 2
                                        ? "basis-1/2"
                                        : announcement.images.length > 2 && idx < 2
                                        ? "basis-1/2"
                                        : "basis-full"
                                    }`}
                                    style={{ minWidth: announcement.images.length > 1 && idx < 2 ? "300px" : "100%" }}
                                  >
                                    <img
                                      src={img}
                                      alt={`Obrázek k oznámení ${announcement.title}`}
                                      className="w-full h-auto rounded-lg border"
                                      style={{ objectFit: "contain", maxHeight: "500px" }}
                                    />
                                  </div>
                                ))}
                              </div>
                            )}
                            <div className="mt-6 text-right text-sm italic text-primary">
                              {announcement.author && <>{t("author")}: {announcement.author}</>}
                            </div>
                          </div>
                        )}
                      </div>
                      <button
                        className="ml-4 p-2 rounded-full hover:bg-accent transition-colors"
                        onClick={() => {
                          const opening = expandedIndex !== index;
                          setExpandedIndex(opening ? index : null);
                          if (opening && announcement.databaseId && client) {
                            void recordPublicContentView(client, "announcement", announcement.databaseId).then((incremented) => {
                              if (incremented) {
                                setPublishedAnnouncements((current) => current.map((item) =>
                                  item.id === announcement.databaseId
                                    ? { ...item, view_count: (item.view_count ?? 0) + 1 }
                                    : item
                                ));
                              }
                            });
                          } else if (opening && announcement.legacyKey && client) {
                            const legacyKey = announcement.legacyKey;
                            void recordStaticContentView(client, legacyKey).then((viewCount) => {
                              if (viewCount !== null) {
                                setStaticAnnouncementViews((current) => ({
                                  ...current,
                                  [legacyKey]: viewCount,
                                }));
                              }
                            });
                          }
                        }}
                        aria-label={expandedIndex === index ? t("hideAnnouncement") : t("showAnnouncement")}
                      >
                        <ChevronRight
                          className={`h-5 w-5 text-muted-foreground transition-transform ${expandedIndex === index ? "rotate-90" : ""}`}
                        />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="text-center mt-8">
              <Button
                variant="outline"
                onClick={() => {
                  setShowAll((prev) => !prev);
                  setExpandedIndex(null);
                }}
              >
                <FileText className="mr-2 h-4 w-4" />
                {showAll ? t("showLess") : t("showAllAnnouncements")}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Access Services */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <Badge variant="outline" className="mb-4">{t("departmentServices")}</Badge>
            <h2 className="home-section-heading text-3xl md:text-4xl font-bold text-primary mb-4">
              {t("quickAccess")}
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              {t("quickAccessDescription")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-8">
            <Card className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <Shield className="h-8 w-8 text-primary mb-2" />
                <CardTitle>{t("joinUs")}</CardTitle>
                <CardDescription>
                  {t("exploreCareer")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollToTopNavLink to="/recruitment">
                  <Button className="w-full">
                    {t("moreInformation")}
                    <ChevronRight className="ml-2 h-4 w-4" />
                  </Button>
                </ScrollToTopNavLink>
              </CardContent>
            </Card>

            {/*
            <Card className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <Users className="h-8 w-8 text-primary mb-2" />
                <CardTitle>Komunitní programy</CardTitle>
                <CardDescription>
                  Objevte naše komunitní iniciativy a programy.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <NavLink to="/community">
                  <Button className="w-full">
                    Zapojte se
                    <ChevronRight className="ml-2 h-4 w-4" />
                  </Button>
                </ScrollToTopNavLink>
              </CardContent>
            </Card>
            */}

            <Card className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <Award className="h-8 w-8 text-primary mb-2" />
                <CardTitle>{t("ourDivisions")}</CardTitle>
                <CardDescription>
                  {t("exploreSpecialized")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollToTopNavLink to="/divisions">
                  <Button className="w-full">
                    {t("exploreDivisions")}
                    <ChevronRight className="ml-2 h-4 w-4" />
                  </Button>
                </ScrollToTopNavLink>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Department Showcase */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div className="space-y-6">
                <div>
                  <Badge variant="outline" className="mb-4">Náš vozový park</Badge>
                  <h2 className="text-3xl md:text-4xl font-bold text-primary mb-4">
                    Moderní vybavení a vozidla
                  </h2>
                </div>
                <div className="space-y-4 text-muted-foreground leading-relaxed">
                  <p>
                    Los Santos Sheriff's Department udržuje moderní vozový park a specializované vybavení,
                    aby naši šerifové mohli efektivně reagovat na jakoukoli situaci.
                  </p>
                  <p>
                    Náš vozový park zahrnuje hlídková auta, motocykly, vrtulníky a
                    specializovaná vozidla pro jednotky SWAT, K9, dopravní dohled a mnoho dalšího.
                  </p>
                </div>

                <div className="flex space-x-4">
                  {/*
                  <Button variant="outline">
                    <FileText className="mr-2 h-4 w-4" />
                    Specifikace vozového parku
                  </Button>
                  */}
                  <ScrollToMediaSectionNavLink to="/media">
                    <Button>
                      Zobrazit galerii
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                  </ScrollToMediaSectionNavLink>
                </div>

              </div>
              <div>
                <img
                  src={patrolFleet}
                  alt="Vozový park LSSD"
                  className="w-full rounded-lg professional-shadow"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Uniform Showcase */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
              <div>
                <img
                  src="/images/uniformy/Uniformy.png"
                  alt="Uniformy LSSD"
                  className="w-full rounded-lg professional-shadow"
                />
              </div>
              <div className="space-y-6">
                <div>
                  <Badge variant="outline" className="mb-4">Naše uniformy</Badge>
                  <h2 className="text-3xl md:text-4xl font-bold text-primary mb-4">
                    Profesionální a moderní uniformy
                  </h2>
                </div>
                <div className="space-y-4 text-muted-foreground leading-relaxed">
                  <p>
                    Los Santos Sheriff's Department klade důraz na moderní a funkční uniformy,
                    které zajišťují pohodlí a bezpečnost našich šerifů při výkonu služby.
                  </p>
                  <p>
                    Naše uniformy zahrnují standardní hlídkové oblečení, slavnostní uniformy
                    a specializované vybavení pro taktické operace.
                  </p>
                </div>

                <div className="flex space-x-4">
                  <ScrollToUniformSectionNavLink to="/media">
                    <Button>
                      Zobrazit uniformy
                      <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                  </ScrollToUniformSectionNavLink>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
};

export default Index;
