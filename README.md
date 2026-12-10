# LinkedIn → Google Contacts

*Versie 26.12.7* — het versienummer staat bovenaan elke pagina (jaar.maand.volgnummer).

Een webapp van één bestand. Hij vergelijkt je LinkedIn-connecties met je Google-contacten, en jij kiest per persoon (en per veld) wat er in Google Contacts wordt bijgewerkt of toegevoegd. Alles draait in je browser. De gegevens gaan alleen naar Google zelf.

Je doet de installatie hieronder één keer. Reken op zo'n 20 minuten.

---

## Deel 1 — Op GitHub zetten

1. Ga naar https://github.com/new
   - Repository name: `linkedin-google-contacts`
   - Kies **Public**. GitHub Pages is alleen gratis voor openbare repo's. Het staat er alleen de code; er gaan geen contactgegevens mee.
   - Klik **Create repository**.
2. Klik op de pagina van je nieuwe repo op **uploading an existing file**, sleep alle bestanden erin (`index.html`, `kaart.html`, `labels.html`, `notities.html`, `aanvullen.html`, `herstel.html`, `common.js`, `nav.js`, `stijl.css` en `README.md`) en klik **Commit changes**. Alle bestanden moeten naast elkaar in de hoofdmap staan.
3. Ga naar **Settings → Pages**.
   - Source: **Deploy from a branch**
   - Branch: **main**, map **/ (root)** → **Save**
4. Wacht 1–2 minuten en ververs de pagina. Bovenaan zie je dan het adres, bijvoorbeeld
   `https://robmun.github.io/linkedin-google-contacts/`
   Noteer het. Het deel `https://robmun.github.io` (zonder alles wat erachter komt) heb je straks nodig.

## Deel 2 — Google Cloud instellen

1. **Project aanmaken.** Ga naar https://console.cloud.google.com/, klik bovenaan op de projectkiezer → **Nieuw project** → naam `LinkedIn Contacts` → **Maken**. Kijk of dit project nu bovenaan geselecteerd is.
2. **People API aanzetten.** Ga naar **API's en services → Bibliotheek**, zoek **Google People API** en klik **Inschakelen**.
   Zet op dezelfde manier ook aan:
   - **Google Drive API**: daarmee bewaart de app je keuzes in je eigen Google-account (zie "Keuzes in je Google-account").
   - **Gmail API**: alleen nodig voor het tabblad "Gmail-handtekeningen" op de pagina Aanvullen.
3. **Toestemmingsscherm (OAuth) instellen.** Ga naar **API's en services → OAuth-toestemmingsscherm** (in het nieuwe menu heet dit **Google Auth Platform**) en klik **Aan de slag**.
   - App-naam: `LinkedIn Contacts`, ondersteuningsmail: je Gmail-adres
   - Doelgroep: **Extern**
   - Contactgegevens: je Gmail-adres → akkoord → **Maken**
4. **Jezelf als testgebruiker toevoegen.** Ga naar **Doelgroep** (Audience) → **Testgebruikers → + Gebruikers toevoegen** → vul je eigen Gmail-adres in → **Opslaan**.
   Laat de app op **Testen** staan. Je hoeft hem niet te laten verifiëren door Google.
5. **Client-ID maken.** Ga naar **Clients** (of **Inloggegevens → + Inloggegevens maken → OAuth-client-ID**).
   - Toepassingstype: **Webapplicatie**
   - Naam: `GitHub Pages`
   - **Geautoriseerde JavaScript-bronnen** → **+ URI toevoegen** → `https://robmun.github.io`
     (alleen dit deel, zonder `/linkedin-google-contacts/` en zonder schuine streep aan het eind)
   - Omleidings-URI's: leeg laten → **Maken**
6. Kopieer de **Client-ID**. Die eindigt op `.apps.googleusercontent.com`. Het client-geheim (secret) heb je niet nodig.

Het kan tot 5 minuten duren voordat een nieuwe JavaScript-bron werkt. Krijg je `origin_mismatch`? Wacht dan even en probeer opnieuw.

## Deel 3 — LinkedIn-export aanvragen

1. Ga in LinkedIn naar **Ik → Instellingen en privacy → Gegevensprivacy → Een kopie van je gegevens ophalen**.
2. Kies de **eerste** optie: **Download larger data archive, including connections…** (bij "Want something in particular?" staat Connecties niet meer in de lijst). Klik **Request archive**.
3. Na een paar minuten tot een dag krijg je een mail (vaak eerst een snelle mail met een deel, later de rest). Download de zip en pak hem uit. Je hebt alleen het bestand `Connections.csv` nodig; zit het nog niet in de eerste zip, wacht dan op de tweede mail.

### Let op: wijziging bij LinkedIn (december 2026)

Sinds december 2026 zitten in de LinkedIn-export **geen functies, werkgevers en e-mailadressen** van je connecties meer. In `Connections.csv` staan alleen nog naam, profiellink en de datum waarop je verbonden raakte.

Wat dat betekent voor de app:
- **Werkt nog:** connecties koppelen aan je Google-contacten (op naam en LinkedIn-link), de **LinkedIn-link** toevoegen, **nieuwe connecties** als contact aanmaken (alleen naam en link), je onthouden keuzes en de contactenkaart.
- **Werkt niet meer met nieuwe exports:** voorstellen voor een nieuwe functie of werkgever, en voor e-mailadressen van connecties. Die kolommen zijn leeg; de app slaat ze over.
- **Bewaar je laatste oude export** (die van vóór december 2026, met functies en werkgevers). Die kun je nog gebruiken om functies bij te werken, al raken de gegevens daarin langzaam verouderd.
- De "Member Data Portability API" waar LinkedIn naar verwijst, geeft naar verwachting dezelfde gegevens als de download. Actuele functies en contactgegevens zie je alleen nog door zelf iemands profiel te bekijken.

## Gebruiken

1. Open je GitHub Pages-adres in Chrome.
2. **Stap 1:** plak de Client-ID en klik **Inloggen en Google-contacten ophalen**.
   - Je krijgt de melding *"Google heeft deze app niet geverifieerd"*. Dat klopt, want het is je eigen app. Klik **Doorgaan**.
   - Vink **toegang tot je contacten** aan.
   - Klik daarna op **Back-up downloaden**. Daarmee heb je een kopie van alles zoals het was.
3. **Stap 2:** sleep `Connections.csv` in het vak.
4. **Stap 3:** loop de tabbladen door. Alleen wat aangevinkt is wordt doorgevoerd. Vooraf aangevinkt is alléén de **LinkedIn-link bij een zekere koppeling** (groen label "zekere koppeling"). Zeker betekent: het e-mailadres komt overeen, jij hebt de persoon zelf gekoppeld, of de naam klopt én het bedrijf klopt (volgens de werkgever of het e-maildomein in Google). Wil je dat niet, zet dan onderaan het vinkje **LinkedIn-link automatisch aanvinken** uit.
   - **Wijzigingen:** de persoon staat al in Google en LinkedIn heeft nieuwere gegevens (functie/werkgever, LinkedIn-link, e-mail). Vink de persoon aan (dan gaan alle velden mee) of vink losse velden aan.
   - **Koppelen aan bestaand contact…** (bij Nieuw en Twijfelgevallen): herkent de app iemand niet, maar staat hij wél in Google Contacts, klik dan op deze knop, zoek op naam, e-mail of bedrijf en kies het juiste contact. De persoon verhuist naar Wijzigingen. De app onthoudt de koppeling (en ziet hem ook via de LinkedIn-link als je die meeneemt). Verkeerd gekoppeld? Klik **Ontkoppelen**.
   - **Twijfelgevallen:** meerdere contacten met dezelfde naam, of een naam die er alleen op lijkt (bijvoorbeeld "Eva Mulder" en "Eva van Mulder"). Kies het juiste contact, kies **Nieuw contact aanmaken**, of laat het op overslaan staan.
   - **Nieuw:** de persoon staat nog niet in Google. Vink aan wie je wilt toevoegen. Nieuwe contacten krijgen het label **LinkedIn**, zodat je ze makkelijk terugvindt.
   - **Up-to-date:** hier hoeft niets te gebeuren.
   - **Genegeerd:** alles waarvan je hebt gezegd dat je het niet meer voorgesteld wilt krijgen (zie hieronder).
5. Klik **Doorvoeren**. Google staat ongeveer 60 wijzigingen per minuut toe, dus 200 wijzigingen duren zo'n 3–4 minuten. Laat het tabblad open tot het klaar is.

### "Niet meer voorstellen" en "Nooit toevoegen"

Een vinkje weghalen betekent: *nu niet*. Wil je een voorstel nooit meer zien, klik dan op:
- **Niet meer voorstellen** naast een voorgestelde wijziging, of bij een twijfelgeval;
- **Nooit toevoegen** bij iemand in het tabblad Nieuw.

De app onthoudt precies de waarde die je afwees. Wijs je "Manager @ Bol" af en wordt iemand later "Directeur @ Bol", dan krijg je dat nieuwe voorstel wél te zien. In het tabblad **Genegeerd** kun je een keuze met **Terugzetten** ongedaan maken.

Deze keuzes worden in je browser bewaard. Klik na een sessie op **Keuzes opslaan als bestand** en bewaar dat bestand (bijvoorbeeld in Google Drive). Heb je je browsergegevens gewist of gebruik je een andere computer, dan zet **Keuzes laden uit bestand** alles terug.

Draai het af en toe opnieuw met een verse LinkedIn-export om nieuwe connecties en LinkedIn-links bij te houden. Contacten die je al hebt bijgewerkt komen dan onder **Up-to-date**. Functies en werkgevers worden met exports van na december 2026 niet meer bijgewerkt (zie hierboven).

### Keuzes in je Google-account

Je keuzes (Niet meer voorstellen, Nooit toevoegen, Geen label nodig, gecontroleerde werkgevers, enzovoort) worden na het inloggen bewaard in een **verborgen app-map in je eigen Google Drive**. Daardoor zie je in elke browser en op elke computer hetzelfde. Bij het inloggen vraagt Google daarvoor eenmalig om toestemming ("bestanden in de app-map van deze app bekijken en beheren"). De app kan alleen in die eigen map; je andere Drive-bestanden ziet hij niet.

Bovenaan de pagina staat of het werkt. Staat er "Keuzes staan alleen in deze browser", dan is de Google Drive API nog niet aangezet (Deel 2 stap 2) of heb je de toestemming niet aangevinkt. De knoppen **Keuzes opslaan als bestand** en **laden uit bestand** blijven werken als extra reservekopie.

## Wat de app wel en niet doet

- De app (LinkedIn-sync) **voegt alleen toe of werkt bij**. Hij verwijdert nooit contacten of gegevens; verwijderen kan alleen in de Labelcontrole, per contact en na bevestiging. Een nieuwe functie vervangt wel de oude functie/werkgever bij dat contact. Andere velden, zoals telefoon, adres en notities, blijven onaangeraakt.
- De app **past nooit namen aan** in Google Contacts. Een naam als "Jeroen (vader Faas) Jansen" blijft dus precies zo staan.
- Namen vergelijken: de volgorde van de woorden en tussenvoegsels (de, van, der…) tellen niet mee, dus "Willem Vries de" op LinkedIn = "Willem de Vries" in Google.
- Koppelen gaat in deze volgorde: e-mailadres → LinkedIn-link → naam. Bij het vergelijken van namen maakt het niet uit of je hoofd- of kleine letters gebruikt (jeroen jansen = Jeroen Jansen), en ook accenten (é = e) tellen niet mee. Tekst tussen haakjes wordt genegeerd, net als titels zoals "MBA" of "Ir.". Twijfelt de app, dan beslist hij niets zelf; zo'n persoon komt onder Twijfelgevallen. Dat gebeurt bijvoorbeeld als twee LinkedIn-connecties dezelfde naam hebben.
- **De app onthoudt koppelingen via de LinkedIn-link.** Als je een wijziging doorvoert, zet de app de LinkedIn-link van die persoon in het Google-contact. Bij een volgende export herkent de app hem daaraan, hoe je hem in Google ook genoemd hebt. Dat onthouden gebeurt in Google zelf, dus het werkt ook op een andere computer. Laat het vinkje bij **LinkedIn-link** daarom aan staan.
- Je Client-ID wordt in je browser onthouden. Contactgegevens worden nergens opgeslagen: ververs je de pagina, dan zijn ze weg.
- De inlog geldt een uur. Daarna vraagt Google gewoon opnieuw om in te loggen.

## Problemen

| Melding | Oplossing |
|---|---|
| `origin_mismatch` / `redirect_uri_mismatch` | Controleer in Deel 2 stap 5 of de JavaScript-bron precies `https://<gebruikersnaam>.github.io` is. Wacht daarna 5 minuten. |
| `access_denied` / "app wordt getest" | Je Gmail-adres staat niet bij Testgebruikers (Deel 2 stap 4). |
| "Je hebt geen toegang tot je contacten gegeven" | Log opnieuw in en vink het vakje voor contacten aan. |
| `People API has not been used in project…` | De People API staat niet aan (Deel 2 stap 2), of er stond een ander project geselecteerd. |
| Er gebeurt niets bij inloggen | Zet de pop-upblokkering uit voor je github.io-adres. |
| Werkt niet als je `index.html` dubbelklikt | Dat klopt. Google-inlog werkt alleen vanaf het GitHub Pages-adres. |

---

## Contactenkaart (`kaart.html`)

Een tweede pagina die al je Google-contacten met een adres op een kaart zet. Zet `kaart.html` naast `index.html` in je repo; hij gebruikt dezelfde Google-inlog en er hoeft in Google Cloud niets extra ingesteld te worden. Je opent hem met de knop bovenaan elke pagina, of direct via `…/linkedin-google-contacts/kaart.html`.

- Klik **Inloggen en contacten op de kaart zetten**. De eerste keer duurt het even: elk adres wordt omgezet naar een plek op de kaart (Nederlandse adressen via PDOK van het Kadaster, buitenlandse via OpenStreetMap — die laatste max. 1 per seconde). Alleen de adrestekst gaat daarheen, geen namen. De uitkomsten worden in je browser onthouden, dus de volgende keer is de kaart direct klaar.
- Klik op een punt voor naam, bedrijf, adres, telefoon en e-mail, met links naar **Google Contacts**, **LinkedIn** en **Route**.
- Zoek op naam, bedrijf, straat of plaats, of filter op een **label** (bijvoorbeeld "Bussum").
- Adressen die niet gevonden werden staan onder de zoekbalk, met een link om ze in Google Contacts te verbeteren.
- De kaart leest alleen; hij verandert niets in je contacten.

### In Google Maps (via Google My Maps)

1. Filter eventueel eerst (bijvoorbeeld op een label) en klik **Exporteren voor Google My Maps**. Je krijgt een `.kml`-bestand met precies de contacten die op dat moment op de kaart staan.
2. Ga op je computer naar https://mymaps.google.com → **Nieuwe kaart maken** → bij "Laag zonder titel" op **Importeren** → kies het `.kml`-bestand.
3. Geef de kaart een naam. Je ziet hem daarna ook in de **Google Maps-app** op je telefoon: **Opgeslagen → Kaarten**.

Let op: My Maps accepteert maximaal 2000 punten per laag. Heb je er meer, exporteer dan in delen (bijvoorbeeld per label) en importeer elk bestand in een eigen laag. Het is een momentopname: nieuwe of gewijzigde adressen komen er pas in als je opnieuw exporteert en importeert. De My Maps-kaart staat in je eigen Google Drive en is privé, tenzij je hem zelf deelt.

---

## Labelcontrole (`labels.html`)

Een derde pagina met twee taken. Zet `labels.html` naast de andere bestanden in je repo; hij gebruikt dezelfde Google-inlog. Je opent hem met de knop bovenaan elke pagina. De pagina maakt **nooit nieuwe labels** en verandert niets zonder jouw vinkje en klik op **Doorvoeren**. Contacten verwijderen gebeurt alleen als jij dat per contact aangeeft.

1. Klik **Inloggen en ophalen**, en daarna eerst **Back-up labels downloaden**.
2. **Zonder label:** contacten die nog geen enkel label hebben. Kies per contact een of meer **bestaande** labels uit de keuzelijst; elk gekozen label verschijnt als groen bolletje, met × haal je het weer weg. Werkt iemand volgens Google bij Oracle, Oracle NetSuite, Ordina of ServiceNow, dan staat dat label al klaar als voorstel (bij Oracle NetSuite het NetSuite-label), maar het is pas aangevinkt als jij het aanvinkt. Met **Zet bij alle getoonde** geef je alle contacten die je met de zoekbalk hebt gevonden in één keer hetzelfde label. **Geen label nodig** haalt iemand voortaan uit deze lijst.
   **Contact verwijderen** markeert iemand (rood) om te verwijderen; met **Niet verwijderen** draai je dat terug. Pas bij **Doorvoeren** wordt het contact echt uit Google Contacts verwijderd. Je krijgt dan eerst een melding met de namen, en de app downloadt automatisch een bestand `verwijderde-contacten-….json` met alle gegevens van die contacten. Bewaar dat bestand. Maak vooraf ook een export van al je contacten in Google Contacts (Google CSV).
3. **Nieuwe werkgever:** alleen deze vier wissels, en alleen als de werkgever in Google Contacts niet meer bij dat bedrijf hoort:

   | Label | Wordt bij vertrek |
   |---|---|
   | Oracle | Ex Oracle |
   | Oracle NetSuite (of NetSuite) | Ex NetSuite |
   | Ordina | Ex Ordina |
   | ServiceNow | Ex ServiceNow |

   Staat er geen werkgever in Google, dan gebeurt er niets. Labels worden gevonden zonder op hoofdletters, spaties of streepjes te letten ("ex-Oracle" = "Ex Oracle"). Bestaat een van deze labels niet in Google, dan meldt de pagina dat en stelt hij die wissel niet voor; maak het label dan eerst zelf aan in Google Contacts.
4. **Genegeerd:** wat je op **Niet meer voorstellen** of **Geen label nodig** hebt gezet. Verandert de werkgever in Google, dan komt een wissel-voorstel terug.

**Labels in de notitie:** heb je je labels met "Labels → notities" naar de notitie verplaatst, dan leest de Labelcontrole ook de regel `Labels: …` bovenaan de notitie, en werkt die regel bij. Een wissel naar bijvoorbeeld *Ex Oracle* wordt dan in de notitie gezet. Staat een label nog als Google-label, dan wordt dat label aangepast. De contactenkaart laat in het labelfilter ook de labels uit de notities zien.

De wissels kijken naar de **werkgever zoals die in Google Contacts staat**. Werk die eerst bij (met de hoofdapp en je oude LinkedIn-export, of zelf in Google).

Je keuzes staan in je browser. Sla ze op met **Keuzes opslaan als bestand** en laad ze in een andere browser met **Keuzes laden uit bestand**.

---

## Labels naar notities (`notities.html`)

Zet de labels van elk contact als regel bovenaan de notitie, en verwijdert daarna de labels zelf uit Google Contacts. De contacten blijven bestaan. Je opent de pagina met de knop **📝 Labels → notities** bovenaan elke pagina.

1. **Ophalen en back-up.** Klik **Inloggen en ophalen**. Maak ook een volledige export in Google Contacts (Google CSV).
2. **Labels in de notitie zetten.** Je ziet per contact hoe de notitie wordt: bovenaan een regel als `Labels: Bob BFC 2015/16, Oracle` (groen), met de bestaande notitie daaronder. Klik **Notities bijwerken**; na een bevestiging downloadt de app eerst automatisch een back-up (`labels-en-notities-backup-….json`) en werkt dan de notities bij, 200 tegelijk. Staat de regel er al, dan wordt het contact overgeslagen, dus je kunt deze stap gerust opnieuw doen als er iets misging.
3. **Labels verwijderen.** Een label komt pas in deze lijst als bij **al** zijn contacten de regel in de notitie staat. Na een bevestiging verwijdert de app die labels uit Google Contacts. Alleen de labels verdwijnen, de contacten niet.

Let op: na stap 3 zijn er geen labels meer, dus werken de Labelcontrole en het labelfilter op de contactenkaart niet meer.

---

## Aanvullen (`aanvullen.html`)

Vindt extra gegevens in je eigen Google-account. Alles wordt eerst voorgelegd: niets is vooraf aangevinkt, en er verandert pas iets na **Doorvoeren**. Bestaande gegevens blijven altijd staan; er wordt alleen toegevoegd.

- **Andere contacten:** Google bewaart iedereen met wie je hebt gemaild. Heeft zo iemand dezelfde naam als een van je contacten (hoofdletters, tussenvoegsels en volgorde tellen niet mee), en een e-mailadres of telefoonnummer dat je nog niet hebt, dan krijg je dat als voorstel. De eerste keer vraagt Google toestemming om Andere contacten te lezen.
- **Gmail-handtekeningen:** voor contacten zonder telefoonnummer zoekt de app hun laatste mails op en haalt telefoonnummers uit hun handtekening. Geciteerde of doorgestuurde tekst wordt overgeslagen en je eigen nummer genegeerd. Kies hoeveel contacten tegelijk (25, 100, 250 of allemaal); al doorzochte contacten worden de volgende keer overgeslagen. Je mail wordt alleen gelezen, nooit gewijzigd. Hiervoor moet de **Gmail API** aan staan (Deel 2) en geef je de eerste keer toestemming om je mail te lezen.
- **Werkgever controleren:** je contacten met een LinkedIn-link, de langst niet gecontroleerde bovenaan. Open het profiel met **LinkedIn-profiel ↗** en klik **Klopt nog**, of **Nieuwe functie/werkgever** → invullen → **Opslaan**. De datum van controle wordt onthouden (ook in je Google-account).

Met **Niet meer voorstellen** verdwijnt een voorstel voorgoed.

## Terugzetten (`herstel.html`)

Zet dingen terug uit een back-upbestand dat een van de pagina's heeft gemaakt:

| Bestand | Wat wordt teruggezet |
|---|---|
| `labels-en-notities-backup-….json` (Labels → notities) | Labels en notities zoals ze waren. Verwijderde labels worden opnieuw aangemaakt. |
| `labels-backup-….json` (Labelcontrole) | Labels zoals ze waren. |
| `verwijderde-contacten-….json` (Labelcontrole) | Verwijderde contacten worden opnieuw aangemaakt. |
| `google-contacten-backup-….json` (LinkedIn-sync) | Functie/werkgever, links en e-mailadressen; contacten die sindsdien weg zijn worden opnieuw aangemaakt. |
| `voor-terugzetten-….json` (deze pagina) | Maakt een terugzetting weer ongedaan. |

1. Klik **Inloggen en huidige contacten ophalen** en kies het back-upbestand.
2. Per tabblad (Labels, Notities, Gegevens, Verwijderde contacten) zie je per contact **nu** (rood) en **wordt** (groen). Vink aan wat je terug wilt.
3. Klik **Doorvoeren**. De app downloadt eerst automatisch de huidige toestand (`voor-terugzetten-….json`), zodat je ook dit weer kunt terugdraaien.

Een opnieuw aangemaakt contact krijgt in Google een nieuw intern nummer; links naar het oude contact werken dan niet meer.
