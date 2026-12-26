import type { CommandOfficer, EndOfWatchOfficer } from "@/lib/site-content";

export const defaultCommandStaff: CommandOfficer[] = [
  {
    name: "Dino Lopez",
    title: "Sheriff",
    experience: "33 let",
    image: "/images/Lopez3.png",
    description: "V čele LSSD stavím na pevných základech a hodnotách, které jsem si osvojil v rodině s hlubokou policejní historií. Kráčet ve stopách svého otce pro mě znamená spojit osvědčené principy policejní práce s moderními metodami řízení. Mým cílem je vést sbor tak, aby byl hrdým nástupcem generací, které chránily zákon před námi",
    achievements: ["Krirové řízení a komunikace", "Zavedení certifikací krizového vyjednávání"],
    status: "alive"
  },
  {
    name: "Ned Tanner",
    title: "Undersheriff",
    experience: "15 let",
    image: "/images/Tanner.jpg",
    description: "Narodil se v Texasu po studiu se přestěhoval do Los Santos, celý život zasvětil práce pro úřad okresního šerifa LS kde vykonává funkci vedení sboru mezi jeho hodnoty patří vymáhaní práva, ctění spravedlnosti a ochrana občanu",
    achievements: ["Úspěšně absolvovaná policejní akademie Los Santos", "Medaile za záslužnou službu", "Medaile za výbornou službu"],
    status: "alive"
  },
  {
    name: "Ruby White",
    title: "Assistant Sheriff",
    experience: "10 let",
    image: "/images/White.png",
    description: "Vede svou službu s profesionalitou, důrazem na odpovědnost a respekt k pravidlům. Poručík Ruby White je známá svým pevným postojem, spolehlivostí v terénu a schopností rozhodovat se i v náročných situacích.",
    achievements: ["Medaile za záslužnou službu", "Dlouhodobě stabilní výkon ve velení","Prokázané velitelské schopnosti v operařní praxi", "Captain of Academy"],
    status: "alive"
  },
  {
    name: "Elliot Cage",
    title: "Commander",
    experience: "5 let",
    image: "/images/Elliot Cage.png",
    description: "Elliot Cage je dlhoročným pilierom LSSD, ktorý si svoju povesť vybudoval na nekompromisnom dodržiavaní zákona a chladnej hlave v tých najvypätejších situáciách. Od svojho nástupu do zboru preukazoval výnimočný inštinkt pre prácu v teréne, čo ho prirodzene doviedlo až k hodnosti Sergeant. Medzi kolegami je známy ako priamy a čestný líder, ktorý sa nebojí prevziať zodpovednosť v momentoch, kedy ide o sekundy. Jeho prítomnosť v službe je pre mladších deputy zárukou bezpečia a odborného vedenia.",
    achievements: ["Medaila za vynikíjúcu službu"],
    status: "alive"
  }, 
  {
    name: "Michael Callahan",
    title: "Captain",
    experience: "5 let",
    image: "/images/Callahan.png",
    description: "Během služby u LSSD prošel akademií s nadprůměrnými praktickými výsledky a následně se podílel na desítkách zásahů, při kterých přispěl k záchraně lidských životů. Je známý klidným rozhodováním v krizových situacích a spolehlivým výkonem v terénu. Kromě operativní činnosti se aktivně zapojil do interního rozvoje oddělení, kdy navrhl úpravy služební aplikace zjednodušující administrativu a každodenní práci deputies. Díky kombinaci zkušeností, technického přehledu a schopnosti vést ostatní byl jmenován do hodnosti Sergeant.",
    achievements: ["Iniciativa pro zlepšení služební aplikace"],
    status: "alive"
  },
  {
    name: "Bruno Cunha",
    title: "Captain",
    experience: "20 let",
    image: "/images/Cunha.png",
    description: "Jako zkušený příslušník s bohatými zkušenostmi z terénu i velení se Sergant II Bruno Cunha specializuje na vedení speciálních jednotek, výcvik nových příslušníků a koordinaci vysoce rizikových operací. Od svého nástupu do Los Santos Sheriff's Department dne 25. 7. 2025 si vybudoval pověst spolehlivého, disciplinovaného a rozhodného velitele, který dokáže zachovat klid i v těch nejnáročnějších situacích.",
    achievements: ["Policajná medaila za záslužnú službu", "Zasahujíci jednotka S.W.A.T. při únosu guvernéra, které vedlo k bezpečné záchraně rukojmí a zadržení pachatelů", "Vybudování respektu napříč několika specializovanými divizemi a dlouhodobé vedení jejich rozvoje"],
    status: "alive"
  },
  {
    name: "Jayden Sinns",
    title: "Lieutenant",
    experience: "38 let",
    image: "/images/Jayden Sinns.png",
    description: "Jako administrativní talent s velkými vizemi a smyslem pro dlouhodobé plánování se Lieutenant Sinns zaměřuje na budování přátelského a otevřeného prostředí podporujícího spolupráci a vzájemnou důvěru. Svou kariéru zahájil jako zkušený deputy a FTO, pod jehož vedením prošla řada nováčků, z nichž někteří dnes patří mezi nejlepší členy sboru. Díky svým schopnostem, vytrvalosti a profesionálnímu přístupu si postupně vybudoval respekt napříč oddělením a dosáhl hodnosti Lieutenant. V této roli se nyní především soustředí na PR a mediální prezentaci LSSD, posilování vztahů s veřejností a budování pozitivního obrazu sboru. Klade důraz na transparentnost, otevřenou komunikaci a moderní přístup k informování komunity, přičemž aktivně podporuje inovace v oblasti bezpečnosti a práce s médii.",
    achievements: ["Absolvent státní policejní akademie s vyznamenáním", "Policejní medaile za záchranu života", "Pochvala za vynikající vedení a přínos k rozvoji oddělení"],
    status: "alive"
  },
  {
    name: "Bryan Walker",
    title: "Lieutenant",
    experience: "15 let",
    image: "/images/Walker.jpg",
    description: "Pán Walker už od začiatku dbal na funkčnosť a hlavne udržiavanie vzťahov a profesionality v zbore Sheriffa. Najskôr začal dobrovoľne ako FTO už pri hodnosti Deputy II, kde školil Deputies a preukázal svoj záujem o pomoc svojim ľuďom. Okrem rôznych zásluh vo fielde sa následne uchádzal o pozíciu Sergeanta, kde uspel s výbornými výsledkami a následne sa staral o zmenu na stanici v Sandy Shores HQ. Pán Walker okrem iného usporadúval aj rôzne akcie pre ľud alebo práve pre úrad Sheriffa, kde sa na mnohých aj účastnil, čo ho viedlo práve k neskorším povýšeniam až k medaile za zásluhy. Walker sa naďalej usiluje o to, aby boli jednotky úradu Sheriffa ústretové k občanom a v dobrom kolektíve.",
    achievements: ["Policajná medaila za záslužnú službu"],
    status: "alive"
  },
  {
    name: "Kenji Kiroshi",
    title: "Lieutenant",
    experience: "14 let",
    image: "/images/Kiroshi.jpg",
    description: "Ako skúsený a zodpovedný člen Los Santos Sheriff Department sa Lieutenant Kiroshi dlhodobo zameriava na budovanie profesionálneho a rešpektovaného prostredia. Počas svojej kariéry si vybudoval povesť človeka, ktorý dokáže zachovať chladnú hlavu a zároveň viesť svojich kolegov správnym smerom. K svojej práci pristupuje s dôrazom na disciplínu, spravodlivosť a dôveru medzi jednotlivými členmi LSSD. Vo svojej súčasnej pozícii sa aktívne podieľa na dohľade a rozvoji zboru a podpore mladších členov. Zároveň verí v otvorenú komunikáciu, tímovú spoluprácu a neustále zlepšovanie, vďaka čomu sa snaží prispievať k modernému a efektívnemu fungovaniu LSSD.",
    achievements: ["Medaile za záslužnú službu"],
    status: "alive"
  },
  /*
  {
    name: "Jayden Sinns",
    title: "Commander",
    experience: "30 let",
    image: "/images/Jayden Sinns.png",
    description: "Jako administrativní lídr s velkými vizemi a smyslem pro dlouhodobé plánování se šerif Sinns zaměřuje na budování přátelského a otevřeného prostředí podporujícího spolupráci a vzájemnou důvěru. Začínal jako zkušený zástupce šerifa a FTO (školící důstojník v terénu), pod jehož vedením prošla řada nováčků – z nichž někteří dnes patří mezi nejlepší. Díky svým schopnostem se stal uznávaným seržantem, který si vytrvale šel za svým snem postoupit do vyššího vedení. To se mu podařilo – nejprve na pozici poručíka, následně Commander pro administrativní činnost, a nakonec byl zvolen šerifem. Jeho cílem je neustále zlepšovat služby a vztahy s komunitou, přičemž se zaměřuje na transparentnost, otevřenou komunikaci a inovace v oblasti bezpečnosti.",
    achievements: ["Absolvent státní policejní akademie s vyznamenáním", "Policejní medaile za záchranu života", "Pochvala za vynikající vedení a přínos k rozvoji oddělení"],
    status: "alive"
  }
    */
];

export const defaultSupervisorStaff: CommandOfficer[] = [
  {
    name: "Noah Cromwell",
    title: "Sergeant II",
    experience: "",
    image: "/images/Cromwell.jpg",
    description: "",
    achievements: [],
    status: "alive"
  },
  {
    name: "Glenn Hawkins",
    title: "Sergeant II",
    experience: "",
    image: "/images/Hawkins.jpg",
    description: "",
    achievements: [],
    status: "alive"
  },
  {
    name: "James Clark",
    title: "Sergeant",
    experience: "",
    image: "/images/Clark.jpg",
    description: "",
    achievements: [],
    status: "alive"
  },
  {
    name: "Ethan Rose",
    title: "Sergeant",
    experience: "9 let",
    image: "/images/Rose.png",
    description: "Sergeant Ethan Rose je známý především svým profesionálním, férovým a zároveň lidským přístupem ke službě. Během svého působení u Los Santos Sheriff’s Department si vybudoval respekt nejen mezi kolegy, ale také mezi členy dalších oddělení. Ke své práci přistupuje s důrazem na čest, disciplínu a odpovědnost, přičemž nikdy nezapomíná na důležitost týmové spolupráce a vzájemné podpory. Jako člen MBU Division se zaměřuje především na udržování pořádku, podporu ostatních jednotek a řešení situací, které vyžadují klidný, rozhodný a profesionální přístup. Je přátelský a ochotný pomoci každému, kdo jeho pomoc potřebuje, zároveň však dokáže být ve službě přísný a nekompromisní, pokud jde o dodržování pravidel a standardů sboru. Rose věří, že dobrý vedoucí není pouze ten, kdo dokáže vydávat rozkazy, ale především ten, kdo jde ostatním příkladem. Ke svým podřízeným proto přistupuje férově, snaží se jim předávat své zkušenosti a podporuje jejich profesní růst. Jeho cílem je vytvářet prostředí založené na důvěře, respektu a vzájemné spolupráci, kde každý člen sboru ví, že se může na své kolegy spolehnout.",
    achievements: ["Postup na hodnost Sergeant díky dlouhodobému profesionálnímu přístupu a spolehlivosti ve službě", "Budování dobrých vztahů mezi jednotlivými odděleními a jednotkami LSSD", "Výrazný přínos k výcviku a rozvoji nových členů sboru"],
    status: "alive"
  },
  {
    name: "Alex Brooks",
    title: "Sergeant",
    experience: "",
    image: "/images/Brooks.jpg",
    description: "",
    achievements: [],
    status: "alive"
  },
  {
    name: "Dorian Stone",
    title: "Sergeant",
    experience: "",
    image: "/images/Stone.jpg",
    description: "",
    achievements: [],
    status: "alive"
  },
];

export const defaultEndOfWatchStaff: EndOfWatchOfficer[] = [
  {
    name: "Thomas Carter",
    title: "Deputy II",
    experience: "4 roky",
    image: "/images/Thomas_Carter.png",      
    description: "Celý svůj život přežíval v touze po pomstě své matky a snaze pomáhat druhým.",
    achievements: ["Ocenění za statečnost.", "Ocenění za záchranu života."],
    status: "dead",
    dateOfDeath: "2026-07-30",
    memorialQuote: "I když sis někdy nevěděl rady, tak jsi nikdy nenechal někoho v problémech. Odpočívej v pokoji.",
  },
  {
    name: "Raffael Jeter",
    title: "Commander",
    experience: "20 let, 15 let v detektivních týmech",
    image: "/images/Jeter.png",      
    description: "Aktuálně společně s celým vedením vede sbor LSSD k lepším zítřkům a svými schopnostmi přispívá k disciplíně sboru.",
    achievements: ["Ocenění za policejní služby", "Odhalení a vyšetření nelegálních buněk"],
    status: "dead",
    dateOfDeath: "2025-09-30",
    memorialQuote: "I když si byl přísný, vždy jsi nám pomáhal stát se lepšími důstojníky. Odpočívej v pokoji.",
  },
  {
    name: "Jake Sinns",
    title: "Lieutenant",
    experience: "10 let",
    image: "/images/Jake Sinns.png",
    description: "Celý svůj život zasvětil práci u šerifů a snažil se být nápomocný ostatním kolegům i občanům.",
    achievements: ["Medaile za vynikající službu"],
    status: "dead",
    dateOfDeath: "2025-08-28",
    memorialQuote: "I když si nám zničil tolik aut, nikdy nezapomeneme na tvou službu a oddanost.",
  },
  // Add more deceased colleagues here as needed
];
