import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import {
  FileText,
  Image,
  Video,
  Calendar,
  Download,
  Eye,
  Users,
  ChevronLeft,
  ChevronRight,
  Snowflake,
  AlertTriangle,
  Bell,
  ShieldAlert,
  Star,
  Flame
} from "lucide-react";
import { useLocalization } from "@/lib/localization-context";
import { normalizeRankName } from "@/lib/ranks";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  PRESS_RELEASE_IMAGE_BUCKET,
} from "@/lib/supabase";
import { recordPublicContentView, recordStaticContentView } from "@/lib/public-content";
// Utility funkce pro ikony a barvy typů assetů
function getIcon(type: string) {
  switch (type) {
    case "image":
      return Image;
    case "video":
      return Video;
    case "document":
      return FileText;
    default:
      return FileText;
  }
}

function getTypeColor(type: string) {
  switch (type) {
    case "image":
      return "bg-blue-100 text-blue-600";
    case "video":
      return "bg-purple-100 text-purple-600";
    case "document":
      return "bg-green-100 text-green-600";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

function normalizeAuthorRank(author: string) {
  const separator = author.indexOf(" - ");
  if (separator === -1) return author;
  return `${normalizeRankName(author.slice(0, separator))}${author.slice(separator)}`;
}

const accentStyles: Record<string, { card: string; badge: string; border: string }> = {
  slate: { card: "", badge: "", border: "border-slate-200 dark:border-slate-800" },
  sky: { card: "bg-gradient-to-b from-sky-50/40 to-background dark:from-sky-950/20", badge: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200", border: "border-sky-200 dark:border-sky-900/40" },
  emerald: { card: "bg-gradient-to-b from-emerald-50/40 to-background dark:from-emerald-950/20", badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200", border: "border-emerald-200 dark:border-emerald-900/40" },
  amber: { card: "bg-gradient-to-b from-amber-50/40 to-background dark:from-amber-950/20", badge: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200", border: "border-amber-200 dark:border-amber-900/40" },
  rose: { card: "bg-gradient-to-b from-rose-50/40 to-background dark:from-rose-950/20", badge: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200", border: "border-rose-200 dark:border-rose-900/40" },
  violet: { card: "bg-gradient-to-b from-violet-50/40 to-background dark:from-violet-950/20", badge: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200", border: "border-violet-200 dark:border-violet-900/40" },
};

const importantIcons: Record<string, typeof AlertTriangle> = {
  "alert-triangle": AlertTriangle,
  snowflake: Snowflake,
  bell: Bell,
  "shield-alert": ShieldAlert,
  star: Star,
  flame: Flame,
};

type ArticleSection = {
  title: string;
  paragraphs?: string[];
  content?: string;
  images?: string[];
  image_paths?: string[];
  accent_color?: string;
};

type PressRelease = {
  id?: string;
  legacy_key?: string;
  view_count?: number;
  date: string;
  title: string;
  excerpt: string;
  category: string;
  content?: string;
  sections?: ArticleSection[];
  images?: string[];
  author?: string;
  article_format?: string;
  is_important?: boolean;
  important_color?: string;
  important_icon?: string;
};

type GalleryImage = {
  src: string;
  alt: string;
};

const Media = () => {
  const { t } = useLocalization();
  const client = getSupabaseClient();

  const staticPressReleases = useMemo<PressRelease[]>(() => [
    {
      date: "2026-12-25",
      title: "Tisková zpráva: Zimní podmínky v Blaine County – Připomínáme důležitá bezpečnostní upozornění",
      excerpt: "Los Santos Sheriff's Department upozorňuje na zvýšenou opatrnost při cestování v zimních podmínkách a připomíná důležitá bezpečnostní opatření pro řidiče a chodce.",
      category: "Bezpečnostní upozornění",
      is_important: true,
      important_color: "sky",
      important_icon: "snowflake",
      sections: [
        {
          title: "Aktuální zimní situace",
          paragraphs: [
            "S příchodem zimního období a sněhových srážek se podmínky na území Blaine County výrazně změnily. Silnice, horské komunikace i přírodní oblasti pokrývá sníh a na řadě míst se tvoří ledovka, která může výrazně komplikovat pohyb i dopravu.",
            "Na začátku tohoto měsíce již na zhoršené zimní podmínky a související rizika upozornily složky San Andreas Highway Patrol a Los Santos Fire Department. Los Santos Sheriff's Department se k jejich upozorněním připojuje a rád by občanům znovu připomněl několik důležitých zásad, zejména s ohledem na pohyb v oblasti Blaine County a přilehlých přírodních lokalitách."
          ]
        },
        {
          title: "Zhoršené podmínky na silnicích",
          paragraphs: [
            "Sněhová pokrývka a namrzající vozovky mohou výrazně zhoršit ovladatelnost vozidel a prodloužit brzdnou dráhu. Zvýšené opatrnosti je třeba dbát zejména na méně frekventovaných komunikacích a horských úsecích napříč Blaine County.",
            "Řidičům připomínáme nutnost přizpůsobit rychlost aktuálním podmínkám, dodržovat bezpečné rozestupy a vyvarovat se prudkého brzdění či nečekaných manévrů. Ani vozidla s pohonem všech kol nejsou zárukou bezpečné jízdy na zledovatělé vozovce."
          ]
        },
        {
          title: "Upozornění pro návštěvníky horských a přírodních oblastí",
          paragraphs: [
            "Jednotka Park Rangers se připojuje k doporučením a upozorňuje především na zvýšené nebezpečí v horských oblastech, přírodních rezervacích a národních parcích. Zasněžené horské cesty, prudká stoupání, klesání a nezpevněné komunikace mohou být v současných podmínkách velmi nebezpečné.",
            "Návštěvníkům doporučujeme vyhnout se jízdě do těchto oblastí, pokud to není nezbytně nutné. Pokud se přesto rozhodnou na takovou cestu vydat, měli by využít vhodné terénní vozidlo vybavené kvalitními zimními pneumatikami a odpovídající výbavou.",
            "Pohyb a jízda v těchto oblastech probíhají na vlastní nebezpečí. Každý řidič by měl zvážit své schopnosti, technický stav vozidla a aktuální stav komunikací. V případě nepříznivých podmínek doporučujeme cestu vůbec nepodnikat."
          ]
        },
        {
          title: "Zamrzlé Alamo Sea – Nevstupujte na led!",
          paragraphs: [
            "Zvláštní pozornost bychom chtěli věnovat také oblasti Alamo Sea, jehož vodní hladina vlivem nízkých teplot zamrzá.",
            "Přestože může zamrzlá hladina na první pohled působit bezpečně a lákat k procházkám či jízdě vozidly, tloušťka ledu nemusí být na všech místech stejná. Mohou se zde nacházet slabá místa, trhliny nebo oblasti s nedostatečně silnou ledovou vrstvou.",
            "Los Santos Sheriff's Department proto společně s jednotkou Park Rangers důrazně varuje před vstupem na zamrzlou hladinu a zejména před jízdou motorovými vozidly po ledu. Jakýkoliv pohyb na zamrzlém Alamo Sea je výhradně na vlastní nebezpečí.",
            "Pro sledování aktuálního stavu ledové pokrývky má jednotka Park Rangers instalovány speciální snímače tloušťky ledu. Tato zařízení využívají princip vysílání zvukových vln a následného vyhodnocování jejich odrazu, díky čemuž umožňují sledovat tloušťku ledové vrstvy v monitorovaných místech.",
            "Získaná data pomáhají jednotce lépe vyhodnocovat aktuální situaci a sledovat vývoj podmínek. Je však důležité zdůraznit, že naměřené hodnoty se vztahují pouze na konkrétní sledované lokality a nemohou zaručit bezpečnost celé vodní plochy. Ani příznivé výsledky měření proto nejsou důvodem k tomu, aby se návštěvníci vydávali na zamrzlou hladinu."
          ]
        },
        {
          title: "Bezpečnost je společnou odpovědností",
          paragraphs: [
            "Los Santos Sheriff's Department tímto připomíná již zveřejněná upozornění našich kolegů ze SAHP a LSFD a žádá všechny obyvatele i návštěvníky Blaine County, aby nepodceňovali aktuální zimní podmínky.",
            "Děkujeme všem, kteří dbají na bezpečnost svou i svého okolí, respektují doporučení jednotlivých složek a zbytečně nevystavují sebe ani ostatní nebezpečí.",
            "Zima může nabídnout krásné scenérie a jedinečné zážitky, ale bezpečnost musí vždy zůstat na prvním místě."
          ]
        }
      ],
      images: [
        "/images/media/2026-12-25/image.png"
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-12-24",
      title: "Tisková zpráva: Vánoční přání svátky klidu, míru a bezpečí",
      excerpt: "Los Santos Sheriff's Department přeje všem obyvatelům Los Santos a Blaine County příjemné a poklidné prožití vánočních svátků.",
      category: "Oslavy a svátky",
      content: "Vánoční svátky jsou obdobím, které si většina z nás spojuje s rodinou, blízkými, vzájemnou pomocí a chvílemi klidu. Je to čas, kdy bychom se měli alespoň na okamžik zastavit, ohlédnout se za uplynulým rokem a uvědomit si, jak důležití jsou lidé, kteří nás obklopují. Los Santos Sheriff's Department by touto cestou rádo popřálo všem obyvatelům Los Santos a Blaine County příjemné a poklidné prožití vánočních svátků, mnoho radosti, zdraví a především bezpečí. Rádi bychom zároveň poděkovali všem občanům za jejich důvěru, spolupráci a podporu během uplynulého roku. Každodenní práce našeho oddělení by nebyla možná bez vzájemného respektu a ochoty spolupracovat na vytváření bezpečnějšího prostředí pro všechny. Naše poděkování patří také kolegům z řad LSPD, SAHP, EMS a LSFD, se kterými společně zajišťujeme bezpečnost obyvatel a řešíme situace, ve kterých je vzájemná spolupráce nepostradatelná. Vážíme si jejich nasazení, profesionality a ochoty pomáhat. Zvláštní myšlenku bychom chtěli věnovat všem příslušníkům bezpečnostních a záchranných složek, kteří i během vánočních svátků oblékají uniformu a nastupují do služby. Zatímco ostatní tráví čas se svými rodinami, oni zůstávají připraveni pomáhat, chránit a zasahovat tam, kde je jejich přítomnost potřeba. Uvědomujeme si, že za každou odslouženou směnou stojí také rodiny a blízcí, kteří jejich nepřítomnost během svátků přijímají s pochopením. Vánoce nám připomínají, že skutečná hodnota nespočívá v dárcích nebo slavnostní výzdobě, ale především v lidskosti, solidaritě a ochotě být tu jeden pro druhého. Přejeme si, aby byly letošní svátky pro všechny především časem pohody, porozumění a krásných společných okamžiků. Přejeme vám klidné Vánoce, šťastné prožití svátečních dnů a mnoho úspěchů, zdraví a štěstí v nadcházejícím roce. Ať vás na každém kroku provází bezpečí a ať se vždy máte kam vracet.",
      images: [
        "/images/media/2026-12-24/image.png"
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-11-18",
      title: "Tisková zpráva: Los Santos Sheriff's Department představuje novou stanici",
      excerpt: "Los Santos Sheriff's Department s hrdostí oznamuje otevření nové policejní stanice, která posílí bezpečnost a dostupnost služeb pro obyvatele okresu Los Santos.",
      category: "Oznámení",
      sections: [
        {
          title: "Nová stanice",
          paragraphs: [
            "Los Santos Sheriff's Department s potěšením oznamuje otevření nové stanice, která představuje významný krok v dalším rozvoji našeho oddělení. Nové prostory přinášejí příslušníkům modernější a rozsáhlejší zázemí pro každodenní výkon služby a zároveň poskytují lepší podmínky pro administrativní činnost, vzdělávání a komunikaci s občany.",
            "Nová stanice byla navržena s důrazem na praktičnost, funkčnost a potřeby každodenního provozu. Její umístění v klidnějším prostředí obklopeném přírodou nabízí příslušníkům vhodné zázemí pro výkon služby a zároveň umožňuje efektivní organizaci služebních činností v přilehlých oblastech okresu Los Santos a Blaine County."
          ],
          images: [
            "/images/media/2026-11-18/image.jpg",
            ...Array.from({ length: 5 }, (_, index) => `/images/media/2026-11-18/image${index + 2}.jpg`)
          ]
        },
        {
          title: "Vnitřní prostory a zázemí LSSD",
          paragraphs: [
            "Součástí stanice je vstupní hala s recepcí, která slouží jako první kontaktní místo pro občany přicházející řešit své záležitosti. K dispozici jsou také čekací prostory a další společné místnosti, které zajišťují potřebné pohodlí a odpovídající prostředí pro návštěvníky.",
            "Stanice disponuje rovněž administrativním zázemím, kancelářemi a dalšími pracovními prostory určenými pro každodenní činnost našich deputies. Důležitou součástí objektu je také školící a konferenční místnost, která poskytne prostor pro pravidelná setkání, porady, odborná školení a další vzdělávací aktivity.",
            "Nové prostory tak umožňují soustředit větší část činností oddělení na jednom místě a vytvářejí vhodné podmínky pro další profesní rozvoj našich příslušníků."
          ],
          images: Array.from({ length: 6 }, (_, index) => `/images/media/2026-11-18/image${index + 7}.jpg`)
        },
        {
          title: "Zázemí Park Rangers",
          paragraphs: [
            "Nová stanice nebude sloužit výhradně příslušníkům Sheriff's Departmentu. Její součástí je také menší zázemí určené členům jednotky Park Rangers, kteří se podílejí na ochraně přírody, dohledu nad vybranými oblastmi a zajišťování pořádku v přírodních lokalitách.",
            "Pro členy Park Rangers byla vyčleněna samostatná místnost, která jim poskytne potřebné pracovní zázemí a prostor pro jejich činnost. Toto řešení představuje další krok k užší spolupráci mezi jednotlivými složkami a umožňuje jejich efektivnější propojení při plnění společných úkolů.",
            "Ačkoliv se nejedná o plnohodnotnou samostatnou stanici Park Rangers, nové prostory jim nabídnou důležité zázemí přímo v objektu LSSD."
          ],
          images: ["/images/media/2026-11-18/image13.jpg"]
        },
        {
          title: "Další prostory stanice",
          paragraphs: [
            "Nedílnou součástí nového objektu jsou také venkovní prostory a parkoviště určené pro služební vozidla. Stanice poskytuje potřebné zázemí pro jejich parkování, přípravu a každodenní využívání při výkonu služby.",
            "Součástí objektu jsou rovněž prostory určené k bezpečnému zajištění zadržených osob a dalším úkonům spojeným s policejní činností. Díky tomu bude možné efektivněji zajišťovat jednotlivé činnosti přímo v prostorách stanice.",
            "Nové zázemí přináší nejen větší komfort, ale především lepší podmínky pro organizaci práce a připravenost našich příslušníků reagovat na potřeby občanů."
          ],
          images: ["/images/media/2026-11-18/image14.jpg", "/images/media/2026-11-18/image15.jpg"]
        },
        {
          title: "Nová kapitola pro Los Santos Sheriff's Department",
          paragraphs: [
            "Otevření nové stanice představuje důležitý milník v historii našeho oddělení. Nejde pouze o nové prostory a vybavení, ale především o investici do lidí, kteří každý den oblékají uniformu a přijímají odpovědnost za bezpečnost obyvatel našeho okresu.",
            "Věříme, že nové zázemí přispěje k dalšímu rozvoji LSSD, posílí spolupráci s jednotkou Park Rangers a umožní nám poskytovat občanům kvalitní a profesionální služby.",
            "Rádi bychom poděkovali všem, kteří se podíleli na přípravě a realizaci tohoto projektu. Jejich práce a úsilí nám umožnily otevřít nové prostory, které budou sloužit nejen současným, ale i budoucím generacím příslušníků našeho oddělení.",
            "Nová stanice, nové možnosti, ale stále stejné poslání – chránit a sloužit."
          ]
        }
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-11-01",
      title: "Tisková zpráva: Movember – Měsíc mužského zdraví",
      excerpt: "Los Santos Sheriff's Department se připojuje k iniciativě Movemberu a připomíná důležitost péče o mužské zdraví, prevenci rakoviny a duševní pohody.",
      category: "Osvěta a prevence",
      content: "Listopad je měsícem Movemberu, celosvětové iniciativy zaměřené na podporu mužského zdraví, prevenci rakoviny prostaty a varlat a také na duševní zdraví mužů. Los Santos Sheriff's Department se připojuje k této osvětové iniciativě a připomíná, že starat se o své zdraví není projevem slabosti, ale odpovědnosti vůči sobě i svým blízkým. Symbolickým znakem Movemberu je knír, který si muži během listopadu nechávají narůst, aby upozornili na témata, o kterých se často nemluví dostatečně otevřeně. Za touto jednoduchou symbolikou se však skrývá důležité poselství – prevence, včasné odhalení onemocnění a ochota požádat o pomoc mohou zachraňovat životy. Rakovina prostaty a varlat patří mezi onemocnění, jejichž včasné rozpoznání může významně ovlivnit možnosti léčby. Pravidelné konzultace s lékařem, znalost vlastního těla a nepodceňování neobvyklých změn jsou důležitými kroky k ochraně zdraví. Vyzýváme proto všechny muže, aby péči o sebe neodkládali a nebáli se vyhledat odbornou pomoc, pokud mají pochybnosti nebo zdravotní potíže. Movember však není pouze o fyzickém zdraví. Stejně důležitá je také duševní pohoda. Každý člověk se může ocitnout v náročné životní situaci, potýkat se se stresem, osobními problémy nebo pocitem osamělosti. Přesto se mnoho mužů stále zdráhá o svých pocitech mluvit, protože mají dojem, že musí všechno zvládnout sami. Pravdou však je, že požádat o pomoc vyžaduje odvahu a může být prvním krokem ke změně. Příslušníci bezpečnostních a záchranných složek se ve své práci pravidelně setkávají s náročnými situacemi, vysokou mírou stresu a událostmi, které mohou zanechat dlouhodobé následky. I proto považuje Los Santos Sheriff's Department za důležité připomínat, že péče o zdraví nekončí odložením uniformy a že nikdo by neměl mít pocit, že na své problémy musí zůstat sám. V rámci letošního Movemberu proto vyjadřujeme podporu všem, kteří se potýkají se zdravotními obtížemi, procházejí náročným obdobím nebo podporují své blízké v jejich boji. Povzbuzujeme občany, aby o těchto tématech otevřeně mluvili, zajímali se o své okolí a nebáli se nabídnout pomocnou ruku. Skutečná síla nespočívá v tom, že všechno zvládneme sami, ale také v odvaze říct si o pomoc. Los Santos Sheriff's Department připomíná, že prevence, otevřenost a vzájemná podpora mohou mít zásadní význam. Věnujme proto během listopadu pozornost nejen svému fyzickému zdraví, ale také tomu, jak se cítíme my sami a lidé kolem nás. Pečujme o své zdraví. Mluvme otevřeně. Podporujme se navzájem.",
      images: [
        "/images/media/2026-11-01/image.png"
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-10-28",
      title: "Tisková zpráva: National First Responders Day – Hrdinové, kteří odpovídají na volání o pomoc",
      excerpt: "Los Santos Sheriff's Department vzdává hold všem příslušníkům policie, hasičům, zdravotníkům, záchranářům a dalším pracovníkům první pomoci, jejichž každodenní služba je nepostradatelnou součástí bezpečné společnosti.",
      category: "Osvěta a prevence",
      content: "Dne 28. října si připomínáme National First Responders Day, den věnovaný všem mužům a ženám, kteří stojí v první linii při mimořádných událostech a neváhají riskovat vlastní bezpečí, aby ochránili životy ostatních. Los Santos Sheriff's Department vzdává hold všem příslušníkům policie, hasičům, zdravotníkům, záchranářům a dalším pracovníkům první pomoci, jejichž každodenní služba je nepostradatelnou součástí bezpečné společnosti. Práce těchto lidí často začíná ve chvíli, kdy ostatní potřebují pomoc nejvíce. Dopravní nehody, požáry, zdravotní komplikace, násilné incidenty nebo jiné krizové situace vyžadují rychlé rozhodování, profesionalitu a odvahu. Za každým výjezdem se přitom skrývá nejen povinnost, ale také člověk, který má vlastní rodinu, přátele a někoho, kdo na něj po skončení směny čeká doma. Příslušníci Los Santos Sheriff's Department si uvědomují, že služba veřejnosti není pouze o odznaku, uniformě nebo pravomocích. Je především o odpovědnosti, odhodlání a ochotě pomoci i v okamžicích, kdy situace přináší nečekaná rizika. Stejné hodnoty sdílíme s našimi kolegy z řad LSPD, SAHP, EMS a LSFD, se kterými každodenně spolupracujeme při ochraně obyvatel Los Santos County a Blaine County. National First Responders Day je zároveň příležitostí poděkovat nejen těm, kteří právě slouží, ale také těm, kteří svou službu již ukončili, a uctít památku těch, kteří se ze zásahu nikdy nevrátili. Jejich odvaha a obětavost zůstávají trvalou připomínkou toho, co znamená skutečně sloužit druhým. Nezapomínáme ani na rodiny a blízké příslušníků záchranných a bezpečnostních složek. Právě oni často nesou část tíhy této služby, čekají na návrat svých blízkých a podporují je i v těch nejnáročnějších chvílích. Dnes proto patří naše poděkování všem, kteří odpovídají na volání o pomoc, zasahují tam, odkud ostatní utíkají, a každý den dokazují, že odvaha se neprojevuje pouze velkými činy, ale také každodenní ochotou být tu pro druhé. Děkujeme za vaši službu, odvahu a obětavost. Vaše práce má smysl a vaše služba nezůstává bez povšimnutí.",
      images: [
        "/images/media/2026-10-28/image.jpg"
      ],
      author: "Lieutenant - Jayden Sinns"
    },
      {
      date: "2026-10-15",
      title: "Tisková zpráva: Říjen, měsíc boje proti rakovině prsu",
      excerpt: "Los Santos Sheriff's Department se připojuje k iniciativě boje proti rakovině prsu a připomíná důležitost prevence a včasného odhalení.",
      category: "Osvěta a prevence",
      content: "Říjen je každoročně věnován boji proti rakovině prsu, osvětě, prevenci a podpoře všech, kterých se toto onemocnění dotýká. Los Santos Sheriff's Department se připojuje k této iniciativě a připomíná důležitost včasného odhalení, pravidelných preventivních prohlídek a otevřeného přístupu k tématu, které se každoročně dotýká mnoha životů. Růžová barva, která je symbolem tohoto měsíce, představuje nejen podporu pacientek a pacientů, ale také naději, odvahu a solidaritu. Za každým příběhem spojeným s rakovinou stojí člověk, jeho rodina a blízcí, kteří společně čelí náročné životní situaci. Právě proto je důležité nezapomínat, že nikdo by na takový boj neměl zůstat sám. Prevence a včasná diagnóza mohou zachraňovat životy. Pravidelné preventivní prohlídky, znalost vlastního těla a včasná konzultace s lékařem při neobvyklých změnách mohou významně přispět k odhalení onemocnění v jeho raném stadiu. Vyzýváme proto občany, aby péči o své zdraví nepodceňovali a věnovali prevenci náležitou pozornost. Los Santos Sheriff's Department si zároveň uvědomuje, že služba veřejnosti nespočívá pouze v ochraně bezpečnosti, ale také v podpoře hodnot, které pomáhají budovat zdravější a soudržnější společnost. Vyjadřujeme proto podporu všem, kteří s tímto onemocněním bojují, těm, kteří léčbou již prošli, i rodinám, které své blízké na této cestě doprovázejí. Říjen je příležitostí zastavit se, šířit povědomí a připomenout si, že i malý krok může mít velký význam. Ať už jde o preventivní prohlídku, podporu blízkého člověka nebo pouhé šíření důležitých informací, každý z nás může přispět k tomu, aby se o tomto tématu více mluvilo a méně se na něj zapomínalo. Podporujeme prevenci. Stojíme při těch, kteří bojují. Nezapomínáme na ty, kteří svůj boj prohráli.",
      images: [
        "/images/media/2026-10-15/image.png"
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-09-11",
      title: "Výročí 11. září: Nikdy nezapomeneme",
      excerpt: "Los Santos Sheriff's Department si s hlubokým zármutkem a nejvyšší úctou připomíná oběti 11. září 2001 a všechny hrdiny, kteří tehdy sloužili druhým.",
      category: "Vzpomínkové dny",
      content: `Dnes si s hlubokým zármutkem a nejvyšší úctou připomínáme tragické události 11. září 2001 – den, který navždy změnil nejen Spojené státy americké, ale také způsob, jakým celý svět nahlíží na bezpečnost, službu veřejnosti a obětavost těch, kteří každý den chrání životy druhých.

Před pětadvaceti lety přišlo během několika hodin o život téměř tři tisíce nevinných lidí. Dnes však nevzpomínáme pouze na oběti samotného útoku. Vzdáváme hold především těm, kteří ve chvíli největšího nebezpečí běželi opačným směrem, než kam utíkali ostatní.

Mezi prvními na místě byli příslušníci policie, hasiči, zdravotníci a další záchranáři. Mnozí z nich věděli, že vstupují do prostředí, ze kterého se nemusí vrátit. Přesto pokračovali dál. Jejich oběť nám připomíná, že skutečná služba veřejnosti není pouze o pravomocích a uniformě. Je o ochotě postavit se nebezpečí ve chvíli, kdy ostatní potřebují pomoc.

Do rozsáhlých pátracích a záchranných operací byli nasazeni také záchranářští psi. Společně se svými psovody prohledávali trosky a pomáhali hledat známky života i pozůstatky těch, kteří se již domů nevrátili. Dnes proto vzpomínáme také na čtyřnohé členy záchranných týmů.

Letošní připomínka 11. září se u Los Santos Sheriff's Department nesla ve znamení společného uctění památky. Na observatoři jsme se sešli s příslušníky Los Santos Police Department, San Andreas Highway Patrol, Emergency Medical Services a Los Santos Fire Department. Toto setkání pro nás představovalo symbol toho, že bez ohledu na barvu uniformy, odznak nebo konkrétní úkol stojíme jako složky veřejné bezpečnosti vedle sebe se stejným posláním – chránit životy, pomáhat lidem a být připraveni sloužit ve chvílích, kdy nás společnost potřebuje nejvíce.

Události 11. září nám připomínají, že za každou uniformou stojí člověk. Dnes proto na chvíli odkládáme každodenní povinnosti a zastavujeme se v tiché vzpomínce na ty, kteří zahynuli, na ty, kteří pomáhali, na ty, kteří se nevrátili domů, i na jejich rodiny a blízké.

Děkujeme všem občanům, kteří si dnes najdou chvíli a věnují tichou myšlenku těm, jejichž životy byly předčasně ukončeny, i těm, kteří v ten den prokázali mimořádnou odvahu. Ať jejich příběhy nikdy nezmizí. Čest jejich památce.

Los Santos Sheriff's Department
"A Tradition of Service"`,
      images: [
        "/images/media/2001-09-11/image8.jpg",
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-07-30",
      title: "Smutná zpráva: Zemřel Deputy II Thomas Carter",
      excerpt: "S hlubokým zármutkem oznamujeme úmrtí dlouholetého člena LSSD, Deputy II Thomas Cartera.",
      category: "Smuteční oznámení",
      content: "S hlubokým zármutkem oznamujeme, že nás navždy opustil Deputy II Thomas Carter, dlouholetý a respektovaný člen Los Santos Sheriff’s Department. Deputy Carter zasvětil svůj profesní život službě veřejnosti, chránil občany našeho města a svým kolegům byl vzorem statečnosti, profesionality a oddanosti službě. Jeho odchod je nenahraditelnou ztrátou nejen pro naše oddělení, ale i pro celou komunitu, kterou s nasazením chránil. Celé vedení LSSD v této těžké chvíli stojí při jeho rodině a vyjadřuje upřímnou soustrast všem blízkým. Čest jeho památce.",
      images: [
        "/images/media/2026-07-30/image.png"
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-07-05",
      title: "Tisková zpráva: Odchod legendy. Sergeant II James Hathron se loučí po 43 letech služby",
      excerpt: "Dnes se s obrovským respektem a vděčností loučíme s mužem, který zasvětil celý svůj život ochraně a službě veřejnosti. Sergeant II James Hathron po neuvěřitelných 43 letech u ozbrojených složek odchází do zaslouženého důchodu.",
      category: "Ocenění a vyznamenání",
      content: "Dnes se s obrovským respektem a vděčností loučíme s mužem, který zasvětil celý svůj život ochraně a službě veřejnosti. Sergeant II James Hathron po neuvěřitelných 43 letech u ozbrojených složek odchází do zaslouženého důchodu. Jeho kariéra je příběhem oddanosti, profesionality a neúnavného boje za spravedlnost. James Hathron započal svou dráhu jako řadový Officer u Los Santos Police Department. Netrvalo dlouho a jeho talent se projevil naplno, když se ujal vedení tehdy nově vznikající K-9 Unit. Díky svým bohatým zkušenostem z pátracího a záchranného týmu (SAR) ve státě Washington pomohl divizi psovodů od samotných základů. Jeho vize a tvrdá práce stojí za tím, že dnes policie úspěšně operuje s více než 16 kynologickými jednotkami. Souběžně s budováním K-9 Unit se James vypracoval i na poli vyšetřování. U detektivního oddělení zanechal výraznou stopu a díky svým schopnostem to po několika letech dotáhl až na prestižní pozici Commander. V současnosti zastával u Los Santos Sheriff's Department hodnost Sergeant II, přičemž nadále předával své know-how kynologické jednotce. Své bohaté detektivní zkušenosti zúročil u LSSD především v těch nejdůležitějších fázích vyšetřování, při zajišťování místa činu v prvních momentech a při vedení odborných a klíčových výslechů. Během své dlouholeté kariéry dosáhl mnoha zásadních milníků. Mezi jeho klíčové úspěchy patří: Vedení detektivního oddělení na pozici Commander, Zodpovědné řízení a rozvoj K-9 jednotky, ze které vybudoval nepostradatelný pilíř policejní práce, Udělení Medaile za vynikající službu, která odráží jeho celoživotní přínos a obětavost, Rozkrytí zásadních případů, včetně složitého vyšetření vraždy a odhalení zkorumpovaného příslušníka policie. Sergeant II Hathron zanechává v našich řadách odkaz, na kterém budou stavět další generace zástupců šerifa i policistů. Děkujeme mu za jeho 43 let neochvějné služby a přejeme mu mnoho zdraví a klidu do nové životní etapy.",
      images: [
        "/images/media/2026-07-05/image.png",
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-07-04",
      title: "Tisková zpráva: Oslavy Dne nezávislosti",
      excerpt: "Los Santos Sheriff's Department přeje všem občanům radostné a bezpečné prožití čtvrtého července. Letošní svátek je pro mnohé z vás ve znamení rodinných setkání, oslav a večerních ohňostrojů.",
      category: "Oslavy a svátky",
      content: "Dnes s hrdostí oslavujeme Den nezávislosti, svátek připomínající zrod našeho národa a neutuchající touhu po svobodě. Los Santos Sheriff's Department přeje všem občanům radostné a bezpečné prožití čtvrtého července. Letošní svátek je pro mnohé z vás ve znamení rodinných setkání, oslav a večerních ohňostrojů. Pro naše oddělení to znamená den plného nasazení, kdy naši příslušníci hlídkují v ulicích, aby zajistili bezproblémový průběh všech veřejných i soukromých akcí. Vzhledem k rozsahu dnešních oslav je pro nás zachování veřejného pořádku absolutní prioritou. Společně s oslavami vás žádáme o maximální zodpovědnost a ohleduplnost ke svému okolí, ať už při manipulaci s pyrotechnikou, nebo za volantem. Naše hlídky jsou připraveny nepřetržitě chránit obyvatele i návštěvníky celého okresu Los Santos a Blaine County. Služba veřejnosti je naším hlavním posláním a jsme tu od toho, abyste se mohli cítit bezpečně. Děkujeme všem občanům, kteří s námi spolupracují na tom, aby dnešní sváteční den proběhl v klidu a bez zbytečných incidentů. Užijte si tento výjimečný den po boku svých rodin a přátel. Šťastný čtvrtý červenec!",
      images: [
        "/images/media/2026-07-04/image.png",
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-06-29",
      title: "Tisková zpráva: Ocenění příslušníků LSSD policejním komisařstvím",
      excerpt: "Los Santos Sheriff's Department s hrdostí oznamuje, že několik našich příslušníků bylo oceněno Policejním komisařstvím za jejich vynikající službu a přínos pro bezpečnost komunity.",
      category: "Ocenění a vyznamenání",
      content: "Policejní komisařství s hrdostí oznamuje udělení prestižních policejních medailí vybraným příslušníkům Los Santos Sheriff's Department. Tato ocenění reflektují jejich mimořádné pracovní nasazení, vysokou profesionalitu a dlouhodobé zásluhy v oblasti zajišťování bezpečnosti a veřejného pořádku. Společně s našimi zástupci byli v rámci této události oceněni také příslušníci Los Santos Police Department a San Andreas Highway Patrol. Medaile byly předány jako výraz uznání za příkladnou reprezentaci sborů a oddanost službě. Zástupci šerifa i členové velení denně nasazují své životy při ochraně obyvatel a tyto medaile jsou poděkováním za jejich neúnavnou práci a obětavost. Vedení policejního komisařství i celého oddělení tímto gratuluje všem oceněným. Níže uvádíme seznam vyznamenaných příslušníků za LSSD:  Policejní medaile za Vynikající službu od komisařství - Sheriff Dino Lopez, Undersheriff Ned Tanner, Assistant Sheriff Ruby White. Policejní medaile za Vynikající službu - Commander Eliot Cage. Policejní medaile za záslužnou službu - Lieutenant Bryan Walker, Sergeant Kenji Kiroshi, Sergeant II Bruno Cunha, Deputy III+I Harry Potterson, Deputy III Mason Sebranski, Deputy III James Clark, Deputy II Enzo Reyes. Děkujeme všem oceněným za jejich příkladnou službu a přínos pro bezpečí našich občanů. Čest jejich nasazení.",
      images: [
        "/images/media/2026-06-29/image.png",
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-05-27",
      title: "Tisková zpráva: Ohlédnutí za Memorial Day",
      excerpt: "Los Santos Sheriff's Department vzdává hold všem padlým hrdinům ozbrojených sil, jejichž odvaha a obětavost nám umožňují žít v bezpečí a svobodě.",
      category: "Memorial Day",
      content: "Včera jsme si v tichosti připomněli Memorial Day, den věnovaný památce těch, kteří položili svůj život při službě naší zemi. Los Santos Sheriff's Department vzdává hold všem padlým hrdinům ozbrojených sil, jejichž odvaha a obětavost nám umožňují žít v bezpečí a svobodě. Letošní svátek u našeho oddělení neprobíhal ve znamení žádných veřejných akcí nebo oficiálních ceremonií. Zvolili jsme cestu klidné a osobní připomínky během výkonu naší běžné služby. Vzhledem k tomu, že mnozí z našich zástupců šerifa mají za sebou vojenskou minulost, měl pro nás včerejší den o to hlubší význam. Společně s padlými vojáky jsme s úctou zavzpomínali i na naše kolegy z řad LSSD a dalších bezpečnostních sborů, kteří zaplatili nejvyšší daň při ochraně obyvatel okresu Los Santos a Blaine County. Služba veřejnosti s sebou nese mnohá rizika a my nikdy nezapomeneme na ty, kteří se z výkonu služby nevrátili domů ke svým rodinám. Děkujeme všem občanům, kteří se včera během dne na malou chvíli zastavili a připojili se k nám tichou myšlenkou věnovanou těm, kteří položili život za náš klid a mír. Čest jejich památce.",
      images: [
        "/images/media/2026-05-27/image.png",
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-03-08",
      title: "Odvaha v barvách LSSD: Děkujeme našim ženám",
      excerpt: "Los Santos Sheriff's Department vzdává hold všem ženám, které tvoří pilíře naší společnosti a zasvětily svůj život ochraně zákona.",
      category: "Mezinárodní den žen",
      content: "Vážení občané a kolegové, dnes, 8. března, si připomínáme Mezinárodní den žen. Los Santos Sheriff's Department by rád využil této příležitosti, aby vyjádřil hlubokou úctu všem ženám, které tvoří pilíře naší společnosti, a především těm, které se rozhodly zasvětit svůj život ochraně zákona. Práce u LSSD vyžaduje charakter, integritu a schopnost zachovat chladnou hlavu v situacích, kdy jde o vteřiny. Naše kolegyně každý den dokazují, že profesionalita a odvaha neznají hranic. Ať už jde o hlídkovou činnost v drsných ulicích, náročné vyjednávání v terénu nebo precizní práci v administrativě, ženy jsou v našem sboru nepostradatelné. Zároveň děkujeme všem manželkám, matkám a dcerám našich zástupců. Vaše trpělivost a podpora jsou tím, co nám umožňuje každý den se vracet domů a znovu vyrážet do služby pro bezpečí Los Santos County. Všem ženám přejeme k dnešnímu svátku hodně štěstí, bezpečí a zaslouženého respektu.",
      images: [
        "/images/media/2026-03-08/image.png",
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-02-22",
      title: "TISKOVÁ ZPRÁVA: Zásah LSSD a součinnostních složek u incidentu „Stand for Liberty“",
      excerpt: "Los Santos Sheriff's Department informuje o zásahu a koordinaci s LSPD a SAHP během incidentu „Stand for Liberty“.",
      category: "Zásahy a operace",
      content: "V podvečerních hodinách dohlíželi deputies z Los Santos Sheriff's Department na ohlášené veřejné shromáždění s názvem „Stand for Liberty“. Tato bezpečnostní operace probíhala v úzké koordinaci s kolegy z Los Santos Police Department a San Andreas Highway Patrol s cílem zajistit klidný průběh pochodu od hlavních garáží směrem k budově Department of Justice. Původně pokojný průběh akce se začal dramatizovat v oblasti Rockford Plaza, kde uvnitř davu vygradovaly názorové neshody ohledně další trasy. Situace vyvrcholila před samotnou budovou DOJ, kde se shromáždění zvrhlo v otevřené násilné střety mezi jednotlivými účastníky. Vzhledem k eskalaci agresivity a narušení veřejného pořádku musely jednotky LSSD za aktivní podpory hlídek LSPD a SAHP přistoupit k zákonnému zákroku. K obnovení klidu a ochraně okolního majetku byly využity adekvátní donucovací prostředky. Zasahující deputies a policisté použili fyzické zákroky k eliminaci přímých útoků, méně smrtící munici typu BeanBag k pacifikaci nejnebezpečnějších jedinců a v závěrečné fázi také vodní dělo, které pomohlo efektivně vyklidit prostor před vládní budovou. Celý zásah komplikovalo odpalování pyrotechniky a poškozování městského inventáře. Do probíhajících nepokojů navíc zasáhl separátní incident, při němž projíždějící motocyklista zahájil střelbu do prostoru. Tento útok je nyní předmětem intenzivního vyšetřování detektivních útvarů. Díky profesionální spolupráci všech tří bezpečnostních složek bylo na místě zadrženo více než deset osob pro podezření z výtržnictví a napadení. I přes nutnost použití síly neevidujeme žádná úmrtí ani zranění vyžadující hospitalizaci. Všem zraněným osobám z řad civilistů i příslušníků sborů byla poskytnuta okamžitá péče přímo na místě, a to díky asistenci a profesionálnímu nasazení jednotek EMS a Fire Department, které po celou dobu incidentu zajišťovaly zdravotnický dozor. LSSD děkuje partnerům z LSPD, SAHP i záchranným složkám za efektivní součinnost při ochraně bezpečnosti občanů Los Santos.",
      images: [
        "/images/media/2026-02-22/image.png",
        "/images/media/2026-02-22/image2.png",
        "/images/media/2026-02-22/image3.png",
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-02-11",
      title: "Hlasy v pozadí linky bezpečí: Mezinárodní den linky 911",
      excerpt: "Los Santos Sheriff's Department si připomíná Mezinárodní den linky 911 a vzdává hold těm, kteří jsou prvními na místě události.",
      category: "Mezinárodní den linky 911",
      content: "Když se v okrese Los Santos rozezní tísňové volání, začíná souboj s časem, ve kterém hraje hlavní roli klidný a rozhodný hlas na druhém konci linky. Mezinárodní den linky 911 je pro Los Santos Sheriff’s Department příležitostí k vyjádření hluboké úcty našim dispečerům, kteří tvoří neviditelný, ale naprosto nezbytný most mezi občany v nouzi a zástupci šerifa v terénu. Práce na našem komunikačním centru vyžaduje mnohem víc než jen technickou zručnost. Je to poslání, které v sobě spojuje roli krizového psychologa, stratéga a koordinátora. Tito profesionálové musí během několika vteřin odfiltrovat emoce a paniku, aby získali klíčové informace o poloze a povaze nebezpečí. Často jsou to právě oni, kdo poskytuje první instrukce k záchraně života nebo uklidňuje oběti v jejich nejtěžších chvílích, a to vše v době, kdy hlídky teprve míří na místo zásahu. Efektivita naší reakce však závisí také na zodpovědnosti veřejnosti. Je nesmírně důležité si uvědomit, že linka 911 je vyhrazena výhradně pro situace, kdy je bezprostředně ohrožen život, zdraví nebo majetek. Každé zneužití této linky nebo dotaz na běžné administrativní záležitosti může znamenat zpoždění pro někoho, kdo skutečně bojuje o přežití. Stejně tak je klíčové, aby volající v případě omylu nikdy okamžitě nepokládali sluchátko, ale vyčkali na spojení s operátorem a chybu vysvětlili, čímž zabrání zbytečnému výjezdu prověřovací hlídky. Dnešní den patří právě těmto mužům a ženám za pulty plnými monitorů, kteří zůstávají v anonymitě, přestože jejich rozhodnutí zachraňují životy každý den. Jsou to hrdinové, které nevidíte v záři majáků, ale bez kterých by naše komunita nebyla v bezpečí. Děkujeme našim dispečerům za jejich vytrvalost a za to, že jsou pevným bodem v chaosu, na který se můžeme my i občané Los Santos County kdykoliv spolehnout.",
      images: [
        "/images/media/2026-02-11/image.png"
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-02-04",
      title: "TISKOVÁ ZPRÁVA: LSSD PODPORUJE SVĚTOVÝ DEN BOJE PROTI RAKOVINĚ",
      excerpt: "Los Santos Sheriff's Department se připojuje k celosvětové iniciativě v rámci Světového dne boje proti rakovině.",
      category: "Světový den boje proti rakovině",
      content: "Dnes, dne 4. února, se Los Santos Sheriff's Department připojuje k celosvětové iniciativě v rámci Světového dne boje proti rakovině. Tento den, věnovaný zvýšení povědomí a podpoře prevence, je pro nás příležitostí vyjádřit solidaritu všem, kteří s touto nemocí svádějí svůj každodenní boj. Velení LSSD si uvědomuje, že nebezpečí nečíhá pouze v ulicích v podobě kriminality. Rakovina je nepřítelem, který nerespektuje zákony, hodnosti ani uniformu. Zasahuje do životů našich občanů i našich vlastních řad a připomíná nám, jak křehké a vzácné je lidské zdraví. „Boj proti rakovině vyžaduje stejnou odvahu a odhodlání, jakou prokazují naši deputies v terénu,“ uvedlo tiskové oddělení úřadu šerifa. „Dnešním dnem chceme vyslat jasný vzkaz: Nikdo v tomto boji nemusí být sám. Naší povinností je chránit životy, a to zahrnuje i podporu zdravotní osvěty a prevence, která je tou nejsilnější zbraní.“ Úřad šerifa okresu Los Santos stojí pevně za všemi pacienty, přeživšími i jejich rodinami a zůstává oddán podpoře celé naší komunity.",
      images: [
        "/images/media/2026-02-04/image.png"
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-01-31",
      title: "LSSD odhaluje novou tvář zákona: Modernizace uniforem v Los Santos County",
      excerpt: "Los Santos Sheriff's Department představuje novou řadu služebních uniforem s důrazem na bezpečnost a profesionalitu.",
      category: "Uniformy a výstroj",
      content: "Kancelář šerifa okresu Los Santos (LSSD) dnes oficiálně představila novou řadu služebních uniforem. Tato významná změna přichází jako součást širší iniciativy vedení, která je zaměřena na celkovou modernizaci sboru a především na zvýšení bezpečnosti a komfortu strážců zákona při práci v terénu. Na tiskové konferenci byl veřejnosti předveden design, který sice zachovává ikonickou 'Sheriff Green' barvu a tradici úřadu, ale zároveň přináší modernější střih a využití vysoce funkčních materiálů. Nové uniformy kladou důraz především na ostřejší rysy a vysoce profesionální vzhled, jemuž nyní dominuje tradiční klobouk typu Stetson, který podtrhuje autoritu zástupců šerifa. Kromě estetických změn však došlo i k zásadním úpravám ve funkčnosti. Uniformy jsou nyní plně uzpůsobeny pro bezproblémovou integraci nejnovější generace tělesných kamer, což má zajistit maximální transparentnost každého zásahu. Ruku v ruce s tím jde i taktická připravenost; upravené opasky a vesty umožňují ergonomičtější rozložení vybavení, a to včetně nesmrtících prostředků, které jsou na nové výstroji jasněji identifikovatelné. Šerif Lopez, který měl tu čest novou výstroj převzít poznamenal, že nová uniforma není jen o změně vzhledu. Podle jeho slov jde o symbol připravenosti sboru sloužit a chránit občany v neustále se měnícím a náročném prostředí. Občané okresu Los Santos mohou očekávat, že deputies v novém, modernizovaném ustrojení potkají v ulicích Paleto Bay, Sandy Shores i v okrajových částech metropole již v průběhu tohoto týdne. Nové uniformy naleznete níže v sekci Přehled uniforem.",
      images: [
        "/images/media/2026-01-31/image.png",
        "/images/media/2026-01-31/image2.png",
        "/images/media/2026-01-31/image3.png",
        "/images/media/2026-01-31/image4.png",
        "/images/media/2026-01-31/image5.png",
        "/images/media/2026-01-31/image6.png"
      ],
      author: "Lieutenant - Jayden Sinns"
    },
    {
      date: "2026-01-28",
      title: "TISKOVÁ ZPRÁVA: LSSD SI PŘIPOMNĚLO OBĚTI HOLOCAUSTU",
      excerpt: "Los Santos Sheriff's Department si připomnělo Mezinárodní den",
      category: "Holocaust Remembrance Day",
      content: "Včera, dne 27. ledna, se Los Santos Sheriff's Department připojilo k celosvětovému uctění Mezinárodního dne památky obětí holocaustu. Tento den, který značí výročí osvobození koncentračního tábora Osvětim-Březinka, je mementem jedné z nejtemnějších kapitol lidských dějin. Velení LSSD i řadoví zástupci si včera připomněli nejen rozsah této tragédie, ale i morální zodpovědnost, kterou nositelé odznaku mají. Historie nás učí, jak křehká může být hranice mezi právem a bezprávím. „Včerejší vzpomínka nebyla jen o pohledu do minulosti,“ uvedlo tiskové oddělení úřadu šerifa. „Byla o uvědomění si naší role v současnosti. Přísahali jsme chránit komunitu a dbát na to, aby se předsudky a nenávist v našem kraji nikdy neuchytily. Včera jsme vzpomínali na oběti a tiše obnovili tento slib.“ Úřad šerifa okresu Los Santos zůstává oddán principům rovnosti a spravedlnosti pro všechny občany bez ohledu na jejich původ či vyznání.",
      images: [
        "/images/media/2026-01-28/image.png"
      ],
      author: "Sergeant II - Jayden Sinns"
    },
    {
      date: "2026-01-09",
      title: "Více než jen odznak: LSSD si připomíná Národní den ocenění donucovacích orgánů",
      excerpt: "Los Santos Sheriff's Department si každoročně připomíná Národní den ocenění donucovacích orgánů, aby vyjádřil vděčnost a uznání svým členům za jejich neúnavnou službu a obětavost.",
      category: "Ocenění donucovacích orgánů",
      content: "Každý rok 9. ledna si celá země připomíná National Law Enforcement Appreciation Day. Pro Los Santos Sheriff's Department není tento den jen datem v kalendáři, ale příležitostí k zamyšlení nad tím, co služba veřejnosti skutečně znamená. Být šerifem v Los Santos není jen práce od devíti do pěti. Znamená to být připraven reagovat v okamžiku, kdy ostatní utíkají do bezpečí. Znamená to trávit svátky daleko od rodiny, hlídkovat v ulicích za každého počasí a čelit situacím, které vyžadují nejen fyzickou sílu, ale i empatii a rozvahu. \"Naše motto 'A Tradition of Service' bereme vážně,\" uvedlo vedení LSSD ve svém prohlášení. \"Dnešní den patří všem našim šerifům, od těch v hlídkových vozech, přes detektivy řešící složité případy, až po personál ve věznici. Vážíme si jejich obětí a nasazení.\" V tento den LSSD také děkuje komunitě Los Santos County. Důvěra mezi občany a strážci zákona je klíčová pro fungování bezpečné společnosti. Pokud dnes potkáte šerifa, neváhejte mu pokynout nebo poděkovat. I malé gesto podpory může pro ty, kteří nosí hvězdu na hrudi, znamenat mnoho. Děkujeme, že stojíte při nás. Los Santos Sheriff's Deparment\"A Tradition of Service\"",
      images: [
        "/images/media/2026-01-09/image.png"
      ],
      author: "Sergeant II - Jayden Sinns"
    },
    {
      date: "2025-12-31",
      title: "Štastný nový rok od Los Santos Sheriff's Department",
      excerpt: "Přejeme všem občanům bezpečný a šťastný nový rok 2026! Děkujeme za vaši důvěru a podporu - i v novém roce tu budeme pro vás.",
      category: "Přání",
      content: "Los Santos Sheriff's Department přeje všem občanům bezpečný a šťastný nový rok 2026! Děkujeme za vaši důvěru a podporu v uplynulém roce. Vaše bezpečnost je naší nejvyšší prioritou a i v novém roce budeme pokračovat v naší misi chránit a sloužit komunitě s odhodláním a profesionalitou. Společně můžeme čelit výzvám, které přinese nový rok, a zajistit, že Los Santos zůstane bezpečným místem pro všechny jeho obyvatele. Těšíme se na další rok spolupráce a společných úspěchů. Šťastný nový rok 2026!",
      images: [
        "/images/media/2025-12-31/image.png",
        "/images/media/2025-12-31/image2.png"
      ],
      author: "Sergeant II - Jayden Sinns"
    },
    {
      date: "2025-10-12",
      title: "Změna vedení v Los Santos Sheriff's Department",
      excerpt: "Nový Sheriff Daniel Miller přebírá vedení po Jaydenu Sinnsovi",
      category: "Změny v jednotkách",
      content: "K určitým změnám ve vedení LSSD došlo dne 21.9.2025, kde se dosavadní Sheriff Jayden Sinns rozhodl ze svojí pozice rezignovat z časových důvodů. Za jeho působnosti sbor prošel mnoha reformacemi, také přispěl k perfektní spolupráci s ostatními bezpečnostními sbory či s komunitou a fungování sboru bylo perfektní. Za jeho práci mu patří velké poděkování. Dne 22.9.2025 byl zvolen novým Sheriffem Daniel Miller, který se doposud zapojil do fungování sboru. Prošel výběrovým řízením konajícím policejním komisařstvím. Na pozici Sheriffa se hlásilo nespočet jedinců, jak z řad LSSD tak i LSPD.  Pan Miller prokázal jeho dlouholeté zkušenosti a místo zaujmul zaslouženě. Pod vedením Sheriffa Millera se sbor bude nadále zlepšovat a soustředit na zvyšování efektivity služby, komunikaci s občany a spolupráci s ostatními bezpečnostními sbory. Tímto mu patří velká gratulace a hodně úspěchů do budoucna.",
      images: [
        "/images/media/2025-10-12/image.png"
      ],
      author: "Sergeant - Emma Carter"
    },
    {
      date: "2025-09-30",
      title: "Smutná zpráva: Zemřel Commander Raffael Jeter",
      excerpt: "S hlubokým zármutkem oznamujeme úmrtí dlouholetého člena LSSD, Commander Raffaela Jetera.",
      category: "Smuteční oznámení",
      content: "S hlubokým zármutkem oznamujeme, že nás navždy opustil Commander Raffael Jeter, dlouholetý a respektovaný člen Los Santos Sheriff’s Department. Commander Jeter zasvětil svůj profesní život službě veřejnosti, chránil občany našeho města a svým kolegům byl vzorem statečnosti, profesionality a oddanosti službě. Jeho odchod je nenahraditelnou ztrátou nejen pro naše oddělení, ale i pro celou komunitu, kterou s nasazením chránil. Celé vedení LSSD v této těžké chvíli stojí při jeho rodině a vyjadřuje upřímnou soustrast všem blízkým. Čest jeho památce.",
      images: [
        "/images/media/2025-09-30/image.png"
      ],
      author: "Commander - Jayden Sinns"
    },
    {
      date: "2025-09-19",
      title: "Poslední rozloučení s Lieutenant Jake Sinns",
      excerpt: "Smuteční ceremonie za účasti kolegů a přátel",
      category: "Smuteční oznámení",
      content: "V pátek večer, 19. září 2025, se příslušníci Los Santos Police Department, Los Santos Sheriff’s Department a San Andreas Highway Patrol naposledy rozloučili se svým kolegou, Lieutenant Jake Sinns. Smuteční ceremonie se konala za účasti desítek policistů, přátel a blízkých, kteří přišli uctít jeho památku. Rozloučení začalo v 19:30 na stanici Davis, kde proběhla závěrečná instruktáž a příprava čestné jednotky. Všichni příslušníci nastoupili ve slavnostní uniformě a s černou stuhou přes odznak, jako symbol úcty a sounáležitosti. Pohřební obřad následně pokračoval pietním průvodem, během něhož byla vyjádřena hluboká úcta nejen ze strany bezpečnostních složek, ale i široké veřejnosti. Smuteční chvíle doprovázela minuta ticha a závěrečné vzdání pocty. Lieutenant Jake Sinns byl nejen oddaným policistou, ale i kolegem a přítelem, který se nesmazatelně zapsal do srdcí těch, kteří s ním měli možnost sloužit. Jeho odkaz a služba městu i občanům budou navždy připomínány. Odpočívej v pokoji, Lieutenante Sinnsi.",
      images: [
        "/images/media/2025-09-19/image.png",
        "/images/media/2025-09-19/image2.png",
        "/images/media/2025-09-19/image3.png",
        "/images/media/2025-09-19/image4.png",
        "/images/media/2025-09-19/image5.jpg",
        "/images/media/2025-09-19/image6.jpg",
        "/images/media/2025-09-19/image7.jpg",
        "/images/media/2025-09-19/image8.png",
      ],
      author: "Sheriff - Jayden Sinns"
    },
    {
      date: "2025-09-09",
      title: "LSSD zavádí možnost hlídkování na kole – bezpečnost i zdraví ruku v ruce",
      excerpt: "Los Santos Sheriff’s Department rozšiřuje své možnosti výkonu služby a nabízí členům jednotky příležitost hlídkovat také na jízdních kolech.",
      category: "Novinky z oddělení",
      content: "Los Santos Sheriff’s Department rozšiřuje své možnosti výkonu služby a nabízí členům příležitost hlídkovat také na jízdních kolech. Tento způsob patrolování přináší nejen efektivnější pohyb v hustě osídlených částech města a parcích, ale zároveň podporuje fyzickou kondici samotných příslušníků. Cyklohlídky umožňují šerifům rychle reagovat tam, kde by se vozidla obtížně dostávala – pěší zóny, úzké ulice nebo veřejné prostranství plná lidí. Zároveň jde o přístup, který přibližuje šerify komunitě a posiluje osobní kontakt s občany. Nejde však jen o výkon služby – LSSD tímto krokem podporuje také zdravý životní styl svých členů. Pohyb na kole prospívá kondici, psychické pohodě a celkové odolnosti, což se odráží i v kvalitě každodenní práce. Los Santos tak získává nejen bezpečnější ulice, ale i šerify, kteří dělají něco pro své zdraví a zároveň pro svou komunitu.",
      author: "Sheriff - Jayden Sinns"
    },
    {
      date: "2025-08-28",
      title: "Smutná zpráva: Zemřel Lieutenant Jake Sinns",
      excerpt: "S hlubokým zármutkem oznamujeme úmrtí dlouholetého člena LSSD, Lieutenant Jake Sinnse.",
      category: "Smuteční oznámení",
      content: "S hlubokým zármutkem oznamujeme, že nás navždy opustil Lieutenant Jake Sinns, dlouholetý a respektovaný člen Los Santos Sheriff’s Department. Lieutenant Sinns zasvětil svůj profesní život službě veřejnosti, chránil občany našeho města a svým kolegům byl vzorem statečnosti, profesionality a oddanosti službě. Jeho odchod je nenahraditelnou ztrátou nejen pro naše oddělení, ale i pro celou komunitu, kterou s nasazením chránil. Jake Sinns byl také bratrancem současného šerifa Jaydena Sinnse. Celé vedení LSSD v této těžké chvíli stojí při jeho rodině a vyjadřuje upřímnou soustrast všem blízkým. Čest jeho památce.",
      images: [
        "/images/media/2025-08-28/eow_sinns.png"
      ],
      author: "Undersheriff - Peter Wellington"
    },
      {
      date: "2025-08-19",
      title: "Oficiální vyjádření LSSD k anonymnímu příspěvku",
      excerpt: "Oficiální vyjádření Los Santos Sheriff's Department k anonymnímu příspěvku",
      category: "Oficiální vyjádření",
      content: "Ozbrojené složky San Andreas a hlavně LSSD vnímají obsah anonymního příspěvku, který se šíří na internetu, jako mimořádně závažnou a nepřijatelnou formu vyhrožování našim příslušníkům. Takovéto texty nejsou projevem svobody slova, ale pokusem šířit strach, zastrašovat šerify, policisty a ohrožovat jejich rodiny. Každý útok na bezpečnostní složky je zároveň útokem na bezpečnost občanů a na fungování státu jako celku. Chceme jasně sdělit: Nenecháme se zastrašit a nikdy neustoupíme před anonymními výhrůžkami. Naši příslušníci denně riskují své životy, aby chránili společnost před kriminalitou a nebezpečím. Tento závazek zůstává pevný a neměnný. Vyšetřovací orgány již podnikají potřebné kroky k identifikaci původce tohoto příspěvku. Každý, kdo se bude pokoušet ohrožovat ozbrojené složky nebo jejich členy, musí počítat s tím, že bude brán k odpovědnosti v plném rozsahu zákona. Zároveň děkujeme veřejnosti za podporu a důvěru. Jsme si vědomi, že drtivá většina občanů stojí na straně zákona, pořádku a bezpečnosti. Bezpečnost a důvěra jsou základními pilíři společnosti. A tyto pilíře budeme bránit vždy a za všech okolností.",
      author: "Sheriff - Jayden Sinns"
    },
    {
      date: "2025-08-03",
      title: "Vyjádření LSSD ke změně ve vedení San Andreas Highway Patrol",
      excerpt: "LSSD vítá nové vedení SAHP a očekává zlepšení spolupráce.",
      category: "Změny v jednotkách",
      content: "Los Santos Sheriff's Department bere na vědomí změny ve vedení San Andreas Highway Patrol, které byly v uplynulých dnech oznámeny. Přestože LSSD nebylo přímým účastníkem tohoto rozhodovacího procesu, pokládáme za důležité se k situaci vyjádřit vzhledem k dosavadní zkušenosti se spoluprací mezi našimi složkami. Jako LSSD jsme se v minulosti i přes veškerou snahu setkávali s komplikovanou komunikací s vedením SAHP. Ačkoliv existovali jednotlivci, se kterými byla spolupráce možná a kteří byli ochotni konzultovat a hledat řešení napříč složkami, celkový přístup většiny vedení i některých řadových příslušníků byl často vnímán jako arogantní, v některých případech až konfrontační. Domníváme se, že právě tento přístup mohl být jedním z důvodů, proč se u části veřejnosti vytvořil negativní obraz o SAHP. S jmenováním pana Martina Wiessnera do čela San Andreas Highway Patrol vnímáme možnost obratu k lepší kultuře spolupráce, otevřené komunikace a profesionálního vystupování navenek i dovnitř systému. Jsme přesvědčeni, že nový velitel má předpoklady k tomu, aby vrátil důvěru veřejnosti a napravil reputaci, kterou utrpěla činností jednotlivců. LSSD bude nové vedení SAHP v tomto procesu plně podporovat. Věříme, že vzájemná spolupráce mezi složkami může být silnější než kdy dřív, pokud bude založena na respektu, otevřenosti a společném cíli – bezpečnosti občanů San Andreas.",
      author: "Sheriff - Jayden Sinns"
    },
    {
      date: "2025-07-09",
      title: "Protest proti policejní brutalitě v Los Santos",
      excerpt: "Demonstrace občanů proti údajným případům policejní brutality a požadavek na transparentnost.",
      category: "Bezpečnostní opatření",
      content: "Dne 9. 7. 2025 došlo v oblasti Southside, konkrétně na parkovišti před provozovnou YouTool, k neohlášenému shromáždění občanů reagujících na veřejně šířenou výzvu. Výzva, která se šířila prostřednictvím soukromých zpráv a sociálních sítí, vyzývala k otevřenému odporu vůči příslušníkům bezpečnostních složek a vyjadřovala nenávist k jejich práci a přítomnosti. Shromáždění nebylo nahlášeno podle zákona, a na místo proto preventivně vyrazili příslušníci Los Santos Sheriff Department, Los Santos Police Department a San Andreas Highway Patrol. Všechny nasazené jednotky byly vybaveny kompletní výstrojí pro potlačení nepokojů, přičemž na místo byla vyslána i dvě vodní děla, připravená v případě potřeby použít tlakové vodní prostředky k rozptýlení davu. Počet osob na místě byl odhadován na více než 30, přičemž podle zjištění se většina účastníků rekrutovala z problémových částí Downtown LS. Situace krátce po příjezdu jednotek eskalovala. Několik jednotlivců vytáhlo kovové baseballové pálky, někteří použili tasery proti příslušníkům bezpečnostních složek. Následně došlo k hození Molotovova koktejlu na policejní linii, přičemž zasáhl zem v blízkosti jednoho z vozidel hasičského sboru. V reakci na tuto hrozbu, která mohla mít za následek těžké zranění nebo smrt, byla vůči útočníkovi použita služební zbraň. Krátce nato další osoba, která se pokusila uniknout z místa incidentu, vytáhla střelnou zbraň a zahájila palbu na šerifa, což vyústilo v přímý střet, během něhož byla osoba zasažena a zadržena. Celkově byly při zákroku použity standardní donucovací prostředky – štíty, teleskopické obušky, vodní děla a v případě bezprostředního ohrožení i střelné zbraně – vše v souladu s platnou legislativou a taktickými předpisy. Na místě působil také připravený lékařský tým z Los Santos Fire Department, který měl dočasný medic point na hasičské stanici v Downtown LS. Poskytl ošetření několika osobám, včetně civilistů a zraněných příslušníků. Po stabilizaci situace bylo zadrženo 20 osob, které čelí obviněním z útoku na příslušníky bezpečnostních složek, výtržnictví a v některých případech i z pokusu o ublížení na zdraví. Policie zdůrazňuje, že právo na shromažďování musí být uplatňováno zákonným způsobem a bez násilí. K násilným incidentům, útokům na bezpečnostní složky či pokusům o poškození veřejného nebo soukromého majetku bude přistupováno s nulovou tolerancí. Bezpečnostní složky jsou připraveny i nadále chránit bezpečnost obyvatel a garantovat pořádek ve městě Los Santos.",
      images: [
        "/images/media/2025-07-09/image.png",
      ],
      author: "Sergeant - Miguel Wilder"
    },
    {
      date: "2025-05-11",
      title: "Nový Sheriff přivítal nováčky s odznakem Sheriff’s Department",
      excerpt: "Nový šerif Jayden Sinns přivítal nové členy sboru a předal jim odznaky.",
      category: "Příběhy z oddělení",
      content: "Úřad šerifa si v posledních dnech prošel významnou administrativní změnou, která se nejvíce dotkla samotného vedení. Do pozice Sheriffa nastoupil Jayden Sinns, zkušený a respektovaný deputy s dlouholetou praxí ve veřejné službě. Jedním z jeho prvních oficiálních aktů ve funkci byla slavnostní ceremonie přijetí nových členů do řad Sheriff’s Department. Čerství absolventi policejní akademie během slavnostního aktu veřejně složili přísahu, ve které se zavázali chránit občany, dodržovat zákony a jednat čestně ve všech ohledech své služby. Každému nováčkovi byl poté předán symbol jejich nově nabyté odpovědnosti – oficiální odznak Sheriff’s Department, zhotovený ze zlata a stříbra. Ten představuje nejen čest a autoritu, ale také závazek k bezúhonné službě. Celý ceremoniál byl doprovázen hymnou státu a sboru, které umocnily slavnostní atmosféru. Událost se konala za účasti rodinných příslušníků nových strážců pořádku, kolegů z řad veteránů a několika zástupců městské rady. Sheriff Sinns ve svém projevu vyzdvihl důležitost týmové spolupráce, důvěry mezi občany a policií a potřebu neustálého vzdělávání i sebereflexe. „Být šerifem není jen titul – je to služba. A stejně tak být součástí našeho sboru není jen práce – je to poslání,“ uvedl na závěr svého vystoupení. S příchodem nového vedení a nadšených nováčků tak Sheriff’s Department vykročil do nové kapitoly – s cílem posílit bezpečnost, transparentnost a respekt k právu v celé oblasti.",
      images: [
        "/images/media/2025-05-11/Sheriff.png",
        "/images/media/2025-05-11/image.png",
        "/images/media/2025-05-11/image2.png"
      ],
      author: "Undersheriff - Peter Wellington"
    },
    {
      date: "2020-03-05",
      title: "Los Santos Sheriff's Department má nové vedení",
      excerpt: "Nové vedení LSSD představilo své plány a cíle pro zlepšení bezpečnosti a služeb.",
      category: "Změny v jednotkách",
      content: "Po odchodu bývalého šerifa Charlieho McAvoye bylo zahájeno výběrové řízení na pozici Šerifa, přihlásit se mohli členové na hodnosti poručík a výše. Vzhledem k závažnosti pozice probíhalo výběrové řízení 48 hodin od uvolnění dané kanceláře. Výběrové řízení vyhrál tehdejší Commander Danny Miller. Do postu byl usazen po boku Undersheriffa Petera Wellingtona. Společně doplnili užší vedení sboru o kolegy Jayden Sinns na pozici Commandera, a Daniel Miller na pozici Captain. Společně budou pokračovat v odkazu pana McAvoye, čestně a spravedlivě reprezentovat stát San Andreas a odznak LSSD.",
      images: [
        "/images/media/novy serif.png"
      ],
      author: "Undersheriff - Peter Wellington"
    }
  ], []);

      {/*
      type: "document",
      title: "Informační list oddělení",
      description: "Klíčové statistiky, kontakty a přehled oddělení.",
      formats: ["PDF", "DOC"],
      size: "850 KB"
    */}
      {/*
      type: "document",
      title: "Výroční zpráva o kriminalitě",
      description: "Komplexní data a analýzy kriminality za uplynulý rok.",
      formats: ["PDF"],
      size: "3,4 MB"
    */}
      {/*
      type: "video",
      title: "Prezentační video oddělení",
      description: "5minutové video představující činnost LSSD a zapojení komunity.",
      formats: ["MP4", "MOV"],
      size: "45,2 MB"
    */}

  const mediaAssets = [
    {
      type: "image",
      title: "LSSD logo ve vysokém rozlišení",
      description: "Oficiální logo oddělení pro mediální využití.",
      formats: ["PNG"],
      size: "1,3 MB"
    },
    {
      type: "image",
      title: "Oficiální portréty šerifa Lopez",
      description: "Profesionální fotografie šerifa Dina Lopez pro mediální účely.",
      formats: ["PNG"],
      size: "1,67 MB"
    },
    {
      type: "image",
      title: "Fotografie vozového parku",
      description: "Sada fotografií služebních vozidel ve vysokém rozlišení.",
      formats: ["JPG"],
      size: "7,55 MB"
    },
    {
      type: "document",
      title: "Směrnice pro přijímání stížností",
      description: "Přijímání a řešení stížností v rámci sboru LSSD.",
      formats: ["PDF"],
      size: "556 KB"
    },
  ];

  const uniformShowcase = [
    {
      title: "Ceremoniální uniforma",
      description: "Elegantní uniforma určená pro formální události a ceremoniály.",
      image: "/images/uniformy/Ceremonie.png"
    },
    {
      title: "Patrolní uniforma s kravatou",
      description: "Standardní uniforma pro denní patrolní služby, navržená pro pohodlí a odolnost.",
      image: "/images/uniformy/Kravata.png"
    },
    {
      title: "Patrolní uniforma s dlouhým rukávem a límcem",
      description: "Standardní uniforma pro denní patrolní služby, navržená pro pohodlí a odolnost.",
      image: "/images/uniformy/Dlouha1.png"
    },
    {
      title: "Patrolní uniforma s dlouhým rukávem bez límce",
      description: "Standardní uniforma pro denní patrolní služby, navržená pro pohodlí a odolnost.",
      image: "/images/uniformy/Dlouha2.png"
    },
    {
      title: "Patrolní uniforma s dlouhým rukávem s límcem i bez límce",
      description: "Porovnatelný model patrolní uniformy s dlouhým rukávem, dostupný ve variantách s límcem i bez límce.",
      image: "/images/uniformy/Dlouhe.png"
    },
    {
      title: "Patrolní uniforma s krátkým rukávem",
      description: "Standardní uniforma pro denní patrolní služby, navržená pro pohodlí a odolnost.",
      image: "/images/uniformy/Kratka.png"
    },
    {
      title: "Lehčí bunda pro patrolní službu",
      description: "Lehká a pohodlná bunda ideální pro mírné počasí během patrolní služby.",
      image: "/images/uniformy/Bundicka.png"
    },
    {
      title: "Teplejší bunda pro patrolní službu",
      description: "Teplá a pohodlná bunda ideální pro chladné počasí během patrolní služby. S reflekční prvky pro zvýšenou viditelnost.",
      image: "/images/uniformy/Bunda.png"
    },
    {
      title: "Gang Inteligence Unit (GIU) uniforma",
      description: "Uniforma speciálně navržená pro členy jednotky Gang Intelligence Unit, která kombinuje profesionální vzhled s funkčností pro práci v terénu.",
      image: "/images/uniformy/GIU.png"
    }
  ];

  const [showAll, setShowAll] = useState(false);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [fullscreenImageIndex, setFullscreenImageIndex] = useState<number | null>(null);
  const [activeImageGallery, setActiveImageGallery] = useState<GalleryImage[] | null>(null);
  const [onlinePressReleases, setOnlinePressReleases] = useState<PressRelease[]>([]);
  const [staticArticleViews, setStaticArticleViews] = useState<Record<string, number>>({});
  const [pressReleaseLoadError, setPressReleaseLoadError] = useState(false);
  const fullscreenImage = fullscreenImageIndex === null ? null : activeImageGallery?.[fullscreenImageIndex];

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    if (!client) return;

    let active = true;
    client
      .from("media_press_releases")
      .select("id, date, title, excerpt, category, content, author, article_format, is_important, important_color, important_icon, sections, image_paths, view_count")
      .eq("status", "published")
      .order("date", { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setPressReleaseLoadError(true);
          return;
        }
        setOnlinePressReleases((data ?? []).map((release) => ({
          ...release,
          images: (release.image_paths ?? []).map((path) =>
            client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
          ),
          sections: (release.sections ?? []).map((section: ArticleSection) => ({
            ...section,
            images: (section.image_paths ?? []).map((path) =>
              client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl
            ),
          })),
        })) as PressRelease[]);
      });

    return () => {
      active = false;
    };
  }, [client]);

  useEffect(() => {
    if (!client) return;
    let active = true;
    const articleKeys = staticPressReleases.map((release) => `media-${release.date}`);
    client
      .from("static_content_views")
      .select("content_key, view_count")
      .in("content_key", articleKeys)
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          console.error("Unable to load static media article views:", error.message);
          return;
        }
        setStaticArticleViews(Object.fromEntries(
          (data ?? []).map((item) => [item.content_key, Number(item.view_count)]),
        ));
      });
    return () => { active = false; };
  }, [client, staticPressReleases]);

  const getReleaseGallery = (release: PressRelease): GalleryImage[] =>
    release.sections?.length
      ? release.sections.flatMap((section) =>
        (section.images ?? []).map((src) => ({ src, alt: section.title }))
      )
      : (release.images ?? []).map((src) => ({ src, alt: release.title }));

  const openImageGallery = (gallery: GalleryImage[], src: string) => {
    const imageIndex = gallery.findIndex((image) => image.src === src);
    if (imageIndex >= 0) {
      setActiveImageGallery(gallery);
      setFullscreenImageIndex(imageIndex);
    }
  };

  // Zobrazit pouze první 3 nebo všechny podle stavu
  const pressReleases = [
    ...onlinePressReleases,
    ...staticPressReleases.map((release) => {
      const legacyKey = `media-${release.date}`;
      return {
        ...release,
        legacy_key: legacyKey,
        view_count: staticArticleViews[legacyKey] ?? 0,
      };
    }),
  ]
    .sort((first, second) => second.date.localeCompare(first.date));
  const visibleReleases = showAll ? pressReleases : pressReleases.slice(0, 3);

  return (
    <div className="bg-background">

      {/* Hero Section */}
      <section className="py-24 bg-gradient-to-br from-primary/10 to-accent/10">
        <div className="container mx-auto px-4 text-center">
          <Badge variant="outline" className="mb-6">Mediální centrum</Badge>
          <h1 className="text-4xl md:text-6xl font-bold text-primary mb-6">
            {t("mediaTitle")}
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            Získejte tiskové zprávy, fotografie, videa a další mediální materiály pro zpravodajství
            a informace o Los Santos Sheriff's Department.
          </p>
        </div>
      </section>

      {/* Press Releases */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <Badge variant="outline" className="mb-4">Nejnovější zprávy</Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-primary mb-4">
              Tiskové zprávy
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Sledujte aktuální zprávy a novinky Los Santos Sheriff's Department.
            </p>
            <Button asChild variant="link" className="mt-2">
              <Link to="/admin">Přihlášení redakce</Link>
            </Button>
          </div>

          <div className="max-w-4xl mx-auto">
            {pressReleaseLoadError && (
              <p role="alert" className="mb-4 text-center text-sm text-destructive">
                Online tiskové zprávy se nepodařilo načíst. Zkuste stránku později obnovit.
              </p>
            )}
            <div className="space-y-6">
              {visibleReleases.map((release, index) => {
                const releaseGallery = getReleaseGallery(release);
                const isHighlighted = release.is_important === true;
                const importantColor = accentStyles[release.important_color ?? "sky"] ?? accentStyles.sky;
                const ImportantIcon = importantIcons[release.important_icon ?? "alert-triangle"] ?? AlertTriangle;
                return (
                <Card
                  key={release.id ?? `${release.date}-${release.title}`}
                        className={`transition-shadow hover:shadow-lg ${
                          isHighlighted
                      ? `border-t-4 ${importantColor.card}`
                      : ""
                  }`}
                  style={isHighlighted ? {
                    borderTopColor: ({
                      slate: "#64748b", sky: "#0ea5e9", emerald: "#10b981", amber: "#f59e0b", rose: "#f43f5e", violet: "#8b5cf6",
                    } as Record<string, string>)[release.important_color ?? "sky"],
                  } : undefined}
                >
                  <CardContent className="p-6">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-3 mb-3">
                          <Badge variant="secondary" className={isHighlighted ? `gap-1.5 ${importantColor.badge}` : ""}>
                            {isHighlighted && <ImportantIcon className="h-3.5 w-3.5" />}
                            {release.category}
                          </Badge>
                          {release.is_important && (
                            <Badge variant="outline" className={`gap-1 ${importantColor.badge}`}>
                              <ImportantIcon className="h-3.5 w-3.5" />
                              Důležité
                            </Badge>
                          )}
                          <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                            <Calendar className="h-4 w-4" />
                            <span>{new Date(release.date).toLocaleDateString("cs-CZ")}</span>
                          </div>
                        </div>
                        <h3 className="text-xl font-semibold text-primary mb-2">
                          {release.title}
                        </h3>
                        <p className="text-muted-foreground">
                          {release.excerpt}
                        </p>
                        {release.view_count !== undefined && (
                          <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                            <Eye className="h-3.5 w-3.5" /> Zobrazení: {release.view_count}
                          </p>
                        )}
                        {expandedIndex === index && (
                          <div className="mt-4 space-y-4 text-muted-foreground leading-relaxed">
                            {release.sections?.length
                              ? release.sections.map((section) => (
                                <section
                                  key={section.title}
                                  className={
                                    section.accent_color
                                      ? `rounded-xl border ${accentStyles[section.accent_color]?.border ?? accentStyles.slate.border} bg-background/80 p-5 space-y-4 shadow-sm md:p-6`
                                      : "space-y-4"
                                  }
                                >
                                  <h4 className="text-xl font-semibold text-primary">
                                    {section.title}
                                  </h4>
                                  {(section.paragraphs ?? section.content?.split("\n\n") ?? []).map((paragraph, paragraphIndex, paragraphs) => (
                                    <p
                                      key={paragraphIndex}
                                      className={
                                        !section.images &&
                                        section === release.sections?.[release.sections.length - 1] &&
                                        paragraphIndex === paragraphs.length - 1
                                          ? "font-semibold text-primary"
                                          : undefined
                                      }
                                    >
                                      {paragraph}
                                    </p>
                                  ))}
                                  {section.images && (
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                      {section.images.map((img) => (
                                        <figure key={img} className="space-y-2">
                                          <button
                                            type="button"
                                            className="block w-full cursor-zoom-in"
                                            aria-label={`Zvětšit fotografii: ${section.title}`}
                                            onClick={() => openImageGallery(releaseGallery, img)}
                                          >
                                            <img
                                              src={img}
                                              alt={section.title}
                                              className="h-auto w-full rounded-lg border"
                                              style={{ objectFit: "contain", maxHeight: "500px" }}
                                            />
                                          </button>
                                        </figure>
                                      ))}
                                    </div>
                                  )}
                                </section>
                              ))
                              : release.content?.split("\n\n").map((paragraph, paragraphIndex, paragraphs) => (
                                <p key={paragraphIndex} className={paragraphIndex === paragraphs.length - 1 ? "font-semibold text-primary" : undefined}>
                                  {paragraph}
                                </p>
                              ))}
                            {release.images && release.images.length > 0 && (
                              <div className="flex flex-wrap gap-4 mt-6">
                                {release.images.map((img, idx) => (
                                  <div
                                    key={idx}
                                    className={`flex-1 ${
                                      release.images.length === 2
                                        ? "basis-1/2"
                                        : release.images.length > 2 && idx < 2
                                        ? "basis-1/2"
                                        : "basis-full"
                                    }`}
                                    style={{ minWidth: release.images.length > 1 && idx < 2 ? "300px" : "100%" }}
                                  >
                                    <button
                                      type="button"
                                      className="block w-full cursor-zoom-in"
                                      aria-label={`Zvětšit fotografii: ${release.title}`}
                                      onClick={() => openImageGallery(releaseGallery, img)}
                                    >
                                      <img
                                        src={img}
                                        alt={release.title}
                                        className="w-full h-auto rounded-lg border"
                                        style={{ objectFit: "contain", maxHeight: "500px" }}
                                      />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                            {/* Podpis autora */}
                            <div className="mt-6 text-right text-sm italic text-primary">
                              {release.author && <>Autor: {normalizeAuthorRank(release.author)}</>}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="mt-4 md:mt-0 md:ml-6">
                        <Button
                          variant="outline"
                          onClick={() => {
                            const opening = expandedIndex !== index;
                            setExpandedIndex(opening ? index : null);
                            if (opening && client && release.legacy_key) {
                              const legacyKey = release.legacy_key;
                              void recordStaticContentView(client, legacyKey).then((viewCount) => {
                                if (viewCount !== null) {
                                  setStaticArticleViews((current) => ({ ...current, [legacyKey]: viewCount }));
                                }
                              });
                            } else if (opening && client && release.id) {
                              void recordPublicContentView(client, "article", release.id).then((incremented) => {
                                if (incremented) {
                                  setOnlinePressReleases((current) => current.map((item) =>
                                    item.id === release.id
                                      ? { ...item, view_count: (item.view_count ?? 0) + 1 }
                                      : item
                                  ));
                                }
                              });
                            }
                          }}
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          {expandedIndex === index ? "Skrýt článek" : "Zobrazit více"}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                );
              })}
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
                {showAll ? "Zobrazit méně" : "Zobrazit všechny tiskové zprávy"}
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Media Assets */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <Badge variant="outline" className="mb-4">Ke stažení</Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-primary mb-4">
              Mediální materiály
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Fotografie, videa a dokumenty ve vysoké kvalitě ke stažení pro média i veřejnost.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {mediaAssets.map((asset, index) => {
              const Icon = getIcon(asset.type);
              const highlightId = asset.title === "Fotografie vozového parku" ? "media-vozovy-park" : undefined;
              let downloadUrl = "";
              let downloadName = "";
              if (asset.title === "Fotografie vozového parku") {
                downloadUrl = "/images/auta/Vozový park LSSD.zip";
                downloadName = "fotografie-vozoveho-parku";
              } else if (asset.title === "LSSD logo ve vysokém rozlišení") {
                downloadUrl = "/images/lssd-logo.png";
                downloadName = "lssd-logo";
              } else if (asset.title === "Oficiální portréty šerifa Lopez") {
                downloadUrl = "/images/sheriff/Sheriff - Foto.zip";
                downloadName = "sheriff-lopez";
              } else if (asset.title === "Směrnice pro přijímání stížností") {
                downloadUrl = "/images/stiznosti/směrnice-prijimani-stiznosti-lssd.pdf";
                downloadName = "směrnice-prijimani-stiznosti-lssd";
              }
              return (
                <Card key={index} className="hover:shadow-lg transition-shadow" id={highlightId}>
                  <CardHeader>
                    <div className="flex items-center space-x-3 mb-4">
                      <div className={`p-2 rounded-lg ${getTypeColor(asset.type)}`}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <Badge variant="outline" className="capitalize">
                        {asset.type === "image" ? "obrázek" : asset.type === "video" ? "video" : "dokument"}
                      </Badge>
                    </div>
                    <CardTitle className="text-lg">{asset.title}</CardTitle>
                    <CardDescription>{asset.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Formáty:</span>
                        <span className="font-medium">{asset.formats.join(", ")}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">Velikost:</span>
                        <span className="font-medium">{asset.size}</span>
                      </div>
                      {downloadUrl ? (
                        <a href={downloadUrl} download={downloadName} className="block">
                          <Button className="w-full">
                            <Download className="mr-2 h-4 w-4" />
                            Stáhnout
                          </Button>
                        </a>
                      ) : (
                        <Button className="w-full" disabled>
                          <Download className="mr-2 h-4 w-4" />
                          Stáhnout
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Uniform Showcase */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <Badge variant="outline" className="mb-4">Uniformy</Badge>
            <h2 className="text-3xl md:text-4xl font-bold text-primary mb-4">
              Přehled uniforem
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Prozkoumejte různé uniformy používané LSSD.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {uniformShowcase.map((uniform, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <CardTitle>{uniform.title}</CardTitle>
                  <CardDescription>{uniform.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <button
                    type="button"
                    className="block w-full cursor-zoom-in"
                    aria-label={`Zvětšit fotografii: ${uniform.title}`}
                    onClick={() => openImageGallery(
                      uniformShowcase.map((item) => ({ src: item.image, alt: item.title })),
                      uniform.image
                    )}
                  >
                    <img
                      src={uniform.image}
                      alt={uniform.title}
                      className="w-full h-auto rounded-lg border"
                      style={{ objectFit: "contain", maxHeight: "600px" }}
                    />
                  </button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Fullscreen Image Modal */}
      <Dialog
        open={fullscreenImage !== null}
        onOpenChange={(open) => {
          if (!open) {
            setFullscreenImageIndex(null);
            setActiveImageGallery(null);
          }
        }}
      >
        <DialogPortal>
          <DialogOverlay className="bg-black/90 backdrop-blur-sm" />
          <DialogContent
            className="flex h-[95vh] w-[95vw] max-w-none items-center justify-center border-0 bg-transparent p-0 shadow-none sm:rounded-none [&>button]:right-2 [&>button]:top-2 [&>button]:z-10 [&>button]:text-white"
            onKeyDown={(event) => {
              if (!activeImageGallery || activeImageGallery.length < 2 || fullscreenImageIndex === null) return;
              if (event.key === "ArrowLeft") {
                event.preventDefault();
                setFullscreenImageIndex((fullscreenImageIndex - 1 + activeImageGallery.length) % activeImageGallery.length);
              } else if (event.key === "ArrowRight") {
                event.preventDefault();
                setFullscreenImageIndex((fullscreenImageIndex + 1) % activeImageGallery.length);
              }
            }}
          >
            <DialogTitle className="sr-only">Náhled fotografie</DialogTitle>
            {fullscreenImage && (
              <>
                <img
                  src={fullscreenImage.src}
                  alt={fullscreenImage.alt}
                  className="max-h-[90vh] max-w-[95vw] rounded-lg object-contain"
                />
                {activeImageGallery && activeImageGallery.length > 1 && (
                  <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-8 rounded-full bg-neutral-800/90 px-4 py-2 text-white shadow-lg">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-12 w-12 rounded-full bg-black text-white hover:bg-black/80 hover:text-white"
                      aria-label="Předchozí fotografie"
                      onClick={() => setFullscreenImageIndex((fullscreenImageIndex - 1 + activeImageGallery.length) % activeImageGallery.length)}
                    >
                      <ChevronLeft className="h-6 w-6" />
                    </Button>
                    <span className="min-w-16 text-center text-xl tabular-nums" aria-live="polite">
                      {fullscreenImageIndex + 1} / {activeImageGallery.length}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-12 w-12 rounded-full bg-black text-white hover:bg-black/80 hover:text-white"
                      aria-label="Další fotografie"
                      onClick={() => setFullscreenImageIndex((fullscreenImageIndex + 1) % activeImageGallery.length)}
                    >
                      <ChevronRight className="h-6 w-6" />
                    </Button>
                  </div>
                )}
              </>
            )}
          </DialogContent>
        </DialogPortal>
      </Dialog>

      {/* Media Contact */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-12">
              <Badge variant="outline" className="mb-4">Dotazy médií</Badge>
              <h2 className="text-3xl md:text-4xl font-bold text-primary mb-4">
                Kontaktní informace
              </h2>
              <p className="text-muted-foreground">
                Pro mediální dotazy, žádosti o rozhovor nebo další informace kontaktujte našeho tiskového mluvčího.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-1 gap-8">
              <Card>
                <CardHeader>
                  <Users className="h-8 w-8 text-primary mb-2" />
                  <CardTitle>Vedoucí tiskového oddělení</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="font-semibold">Lieutenant - Jayden Sinns</p>
                    <p className="text-sm text-muted-foreground">Vedoucí tiskového oddělení, tiskový mluvčí</p>
                  </div>
                  <div className="space-y-2 text-sm">
                    {/*<p><strong>Telefon:</strong> (555) 123-4567 kl. 2100</p>*/}
                    <p><strong>Email:</strong> media@lssd.gov</p>
                    <div className="flex items-center space-x-2">
                      <span className="text-muted-foreground text-sm">Kontakt:</span>
                      <a
                        href={`https://discord.com/users/${"275335685970460672"}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center space-x-2 text-primary hover:underline"
                        aria-label="Otevřít Discord profil"
                      >
                        {/* jednoduchá ikona Discord (inline SVG) */}
                        <svg className="h-4 w-4" viewBox="0 0 71 55" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
                          <path d="M60.104 4.552A58.9 58.9 0 0 0 46.87.5a41.6 41.6 0 0 0-1.984 4.03 55.1 55.1 0 0 0-14.776 0A41.6 41.6 0 0 0 27.128.5 58.9 58.9 0 0 0 11.996 4.552C3.892 19.22-.317 33.63.78 47.88a59.6 59.6 0 0 0 18.28 9.3 43.3 43.3 0 0 0 4.55-7.4 37.6 37.6 0 0 1-6.77-3.2c.57-.4 1.123-.82 1.654-1.26 13.34 6.2 29.32 6.2 42.6 0 .53.44 1.08.86 1.65 1.26a37.6 37.6 0 0 1-6.77 3.2 43.3 43.3 0 0 0 4.55 7.4 59.6 59.6 0 0 0 18.28-9.3c1.148-14.25-3.964-28.66-11.07-43.328z" fill="currentColor" />
                          <path d="M23.5 34.5c-2.2 0-4-2-4-4.5s1.8-4.5 4-4.5 4 2 4 4.5-1.8 4.5-4 4.5zm24 0c-2.2 0-4-2-4-4.5s1.8-4.5 4-4.5 4 2 4 4.5-1.8 4.5-4 4.5z" fill="#fff" />
                        </svg>
                        <span className="text-sm">Jayden Sinns</span>
                      </a>
                    </div>
                   </div>
                   <div>
                     <p className="text-sm text-muted-foreground">
                       <strong>Hodiny:</strong> Pondělí – Pátek, 16:00 – 20:00
                     </p>
                   </div>
                 </CardContent>
               </Card>
              {/* druhý kontakt */}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Media;