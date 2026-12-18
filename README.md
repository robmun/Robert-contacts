# Robert Contacten — je Google-contacten in de browser

Het versienummer staat bovenaan elke pagina (jaar.maand.volgnummer).

Een webapp voor je Google-contacten: zoeken, bekijken, bewerken en delen, verjaardagen, een kaart, aanvullen uit je eigen Google-account, opschonen en bijwerken vanuit LinkedIn. Hij werkt op de computer en op de iPhone. Alles draait in je browser; de gegevens gaan alleen naar Google zelf. Er verandert nooit iets in Google zonder dat jij het eerst ziet en bevestigt.

| Knop | Pagina | Wat je er doet |
|---|---|---|
| 👥 Contacten | `contacten.html` | Zoeken, bekijken, bewerken en nieuwe contacten maken. Dit is de startpagina. |
| 🎂 Verjaardagen | `verjaardagen.html` | Wie er jarig is, met knoppen om te feliciteren. |
| 🗺 Kaart | `kaart.html` | Al je contacten met een adres op een kaart. |
| ➕ Aanvullen | `aanvullen.html` | Ontbrekende e-mailadressen, telefoonnummers en foto's vinden. |
| 🧹 Opschonen | `opschonen.html` | Dubbele contacten samenvoegen, telefoonnummers en adressen netjes maken, lege contacten opruimen. |
| 🔄 LinkedIn-sync | `linkedin.html` | Je LinkedIn-connecties vergelijken met je Google-contacten (bijvoorbeeld eens per maand). |
| ↩ Terugzetten | `herstel.html` | Iets terugzetten uit een back-up (in je Google Drive of als bestand). |
| 📜 Logboek | `logboek.html` | Alles wat de app in Google heeft veranderd, met terugdraaien; en je verborgen voorstellen. |

De installatie hieronder doe je één keer. Reken op zo'n 20 minuten.

---

## Deel 1 — Op GitHub zetten

1. Ga naar https://github.com/new
   - Repository name: `Robert-contacts` (of een andere naam, zie hieronder)
   - Kies **Public**. GitHub Pages is alleen gratis voor openbare repo's. Er staat alleen de code; er gaan geen contactgegevens mee.
   - Klik **Create repository**.
2. Klik op de pagina van je nieuwe repo op **uploading an existing file**, sleep alle bestanden erin en klik **Commit changes**. Alle bestanden moeten naast elkaar in de hoofdmap staan:
   - pagina's: `index.html`, `contacten.html`, `verjaardagen.html`, `kaart.html`, `aanvullen.html`, `opschonen.html`, `linkedin.html`, `herstel.html`, `logboek.html`
   - de code van de pagina's: `contacten.js`, `verjaardagen.js`, `kaart.js`, `aanvullen.js`, `opschonen.js`, `linkedin.js`, `herstel.js`, `logboek.js`
   - gedeeld: `common.js`, `nav.js`, `laden.js`, `doorsturen.js`, `stijl.css`, `sw.js` (voor werken zonder internet), `qr.js` (voor QR-codes) en `versie.json` (het versienummer)
   - de kaartbibliotheek: `leaflet-bundel.js` en `leaflet-bundel.css`
   - voor het beginscherm van je iPhone: `manifest.webmanifest`, `icon-180.png`, `icon-512.png`
   - de handleiding: `README.md` en `handleiding.html`, en de privacyverklaring `privacy.html` (die vraagt Google, zie Deel 2 stap 7)
3. Ga naar **Settings → Pages**.
   - Source: **Deploy from a branch**
   - Branch: **main**, map **/ (root)** → **Save**
4. Wacht 1–2 minuten en ververs de pagina. Bovenaan zie je dan het adres, bijvoorbeeld
   `https://robmun.github.io/Robert-contacts/`
   Noteer het. Het deel `https://robmun.github.io` (zonder alles wat erachter komt) heb je straks nodig.

**Een update zetten:** ga naar `https://github.com/robmun/Robert-contacts/upload/main`, sleep de **gewijzigde bestanden** erin (altijd samen met `versie.json`) en klik **Commit changes**. Leeg eerst je map Downloads, zodat je geen oude bestanden met "(1)" in de naam meestuurt. **Zet nooit back-upbestanden (`.json`) op GitHub**: de repo is openbaar, en daarin staan gegevens van je contacten. Na 1–2 minuten staat de nieuwe versie online; de app op je iPhone en computer werkt zichzelf daarna vanzelf bij (zie "Op de iPhone").

**Andere naam voor de repo?** Ga naar **Settings → General**, wijzig de naam en klik **Rename**. Het adres van de app verandert dan mee (van `…/linkedin-google-contacts/` naar `https://robmun.github.io/Robert-contacts/`); het oude adres werkt daarna niet meer. In Google Cloud hoef je niets aan te passen, want daar staat alleen `https://robmun.github.io`. Wel moet je één keer opnieuw inloggen, en het icoon op je beginscherm opnieuw maken.

## Deel 2 — Google Cloud instellen

1. **Project aanmaken.** Ga naar https://console.cloud.google.com/, klik bovenaan op de projectkiezer → **Nieuw project** → naam `Robert Contacten` → **Maken**. (Robert's project heette eerst `LinkedIn Contacts` en is hernoemd; het projectnummer 21208591537 is het begin van het Client-ID.) Kijk of dit project nu bovenaan geselecteerd is.
2. **API's aanzetten.** Ga naar **API's en services → Bibliotheek**, zoek **Google People API** en klik **Inschakelen**. Zet op dezelfde manier ook aan:
   - **Google Drive API**: daarmee bewaart de app je keuzes in je eigen Google-account (zie "Keuzes in je Google-account").
   - **Gmail API**: alleen nodig voor het tabblad "Gmail-handtekeningen" op de pagina Aanvullen.
3. **Toestemmingsscherm (OAuth) instellen.** Ga naar **Google Auth Platform** (vroeger: API's en services → OAuth-toestemmingsscherm) en klik **Aan de slag**.
   - App-naam: `Robert Contacten`, ondersteuningsmail: je Gmail-adres
   - Doelgroep: **Extern**
   - Contactgegevens: je Gmail-adres → akkoord → **Maken**
4. **Gebruikers toevoegen.** Ga naar **Doelgroep** (Audience) → **Testgebruikers → + Gebruikers toevoegen** → vul je eigen Gmail-adres in, en dat van iedereen die de app ook gebruikt (bijvoorbeeld je partner) → **Opslaan**.
5. **Client-ID maken.** Ga naar **Clients** (of **Inloggegevens → + Inloggegevens maken → OAuth-client-ID**).
   - Toepassingstype: **Webapplicatie**
   - Naam: `GitHub Pages`
   - **Geautoriseerde JavaScript-bronnen** → **+ URI toevoegen** → `https://robmun.github.io`
     (alleen dit deel, zonder `/Robert-contacts/` en zonder schuine streep aan het eind)
   - Omleidings-URI's: leeg laten → **Maken**
6. Kopieer de **Client-ID**. Die eindigt op `.apps.googleusercontent.com`. Het client-geheim (secret) heb je niet nodig.
7. **Aanrader: app publiceren.** Zolang de app op **Testen** staat, vervalt je toestemming na 7 dagen. Google vraagt dan opnieuw toestemming en stuurt je elke keer een beveiligingsmail dat de app toegang heeft gekregen. Dat voorkom je zo:
   - Ga naar **Google Auth Platform → Branding** en vul in: **App name** `Robert Contacten`, **User support email** en **Developer contact** je Gmail-adres, **Application home page** `https://robmun.github.io/Robert-contacts/contacten.html`, **Privacy policy link** `https://robmun.github.io/Robert-contacts/privacy.html`, en bij **Authorized domains** `robmun.github.io`. Laat het logo leeg (een logo betekent dat Google de app eerst wil controleren). Klik **Save**.
   - Ga naar **Audience** en klik **Publish app**. Er moet daarna **In production** staan.
   - Meldt Google dat de app geverifieerd moet worden: negeer dat en start géén verificatie. Voor eigen gebruik (minder dan 100 gebruikers) werkt de app gewoon; bij het inloggen zie je alleen *"Google heeft deze app niet geverifieerd"* → **Geavanceerd → Doorgaan**.
   - Log daarna in de app één keer uit en weer in, en vink alle vakjes aan.

Het kan tot 5 minuten duren voordat een nieuwe JavaScript-bron werkt. Krijg je `origin_mismatch`? Wacht dan even en probeer opnieuw.

## Eerste keer gebruiken

1. Open je GitHub Pages-adres. Je komt op **Contacten**.
2. Tik of klik bovenaan op de grote knop **Inloggen met Google**.
   - Je krijgt de melding *"Google heeft deze app niet geverifieerd"*. Dat klopt, want het is je eigen app. Klik **Geavanceerd → Doorgaan**.
   - Vink **toegang tot je contacten** aan, en ook de app-map in Google Drive (voor je keuzes).
3. Je contacten worden opgehaald. Dat duurt bij een paar duizend contacten een halve minuut.
4. Maak een back-up: open **Terugzetten** (op de iPhone onder **Meer**) en klik **Nu een volledige back-up maken**. Daarmee heb je in je Google Drive een kopie van alles zoals het was. Daarna doet de app dit elke week vanzelf.

### Zo ziet de app eruit

De app heeft een rustig, doorschijnend ontwerp in de stijl van Apple ("Liquid Glass"): je contacten vullen het scherm, de knoppen zweven er als glas boven.

- **Op de iPhone** staat onderin een zwevende balk met **Contacten**, **Verjaardagen**, **Kaart** en **Meer**. Onder Meer vind je Aanvullen, Opschonen, LinkedIn-sync, Terugzetten, Logboek en de handleiding. Rechts naast de balk zit het **vergrootglas**: tik erop en de balk wordt een zoekveld (✕ sluit het en maakt het leeg). Bij omlaag scrollen wordt de balk kleiner.
- **Op de laptop** staat links een **zijbalk** met alle pagina's. Op pagina's met een zoekveld spring je met **/** of **Ctrl+F** naar het zoekveld; **Esc** maakt het leeg. Op Contacten blader je met **↑ ↓** door je contacten. Hoe breder je scherm, hoe groter letters, knoppen en foto's worden, zodat de ruimte goed gebruikt wordt.
- **Het rondje met je initialen** (rechtsboven op de iPhone, bovenin de zijbalk op de laptop) laat zien hoeveel contacten je hebt en wanneer ze zijn bijgewerkt. Daar zitten **📇 Mijn visitekaartje (QR-code)** (zie Contacten), **Synchroniseren**, **Werkt alles? Controleren** (zie hieronder) en **Uitloggen**. Het rondje draait tijdens het synchroniseren, en heeft een rood stipje als je niet bent ingelogd.
- Staat op je iPhone bij Toegankelijkheid **Verminder transparantie** aan, dan worden de glazen vlakken gewoon effen; bij **Verminder beweging** zijn er geen animaties.

### Werkt alles? Controleren

Achter het rondje met je initialen zit **🩺 Werkt alles? Controleren**. In een paar seconden gaat de app na:

| Punt | Wat er gecontroleerd wordt |
|---|---|
| Internet | Of je verbinding hebt. |
| Versie | Of je de nieuwste versie hebt (zo niet: ververs de pagina). |
| Inloggen | Of je bent ingelogd, en hoe lang nog. |
| Mail-toegang | Dat er geen pasje met toegang tot je mail in de browser bewaard is. |
| Contacten | Hoeveel contacten er zijn en wanneer ze zijn bijgewerkt. |
| Keuzes in Google Drive | Of je keuzes in je Google Drive staan (anders zie je ze niet op je andere toestellen). |
| Back-ups in Google Drive | Wanneer de laatste wekelijkse back-up is gemaakt. |
| Profielfoto's ophalen | Of Google toestaat dat de app profielfoto's ophaalt (nodig voor Aanvullen → Foto's → Profielfoto overnemen). |
| Zonder internet | Of de app klaar is om ook zonder internet te openen. |
| Opslag in deze browser | Hoeveel ruimte de kopie gebruikt, en of Safari hem kan opruimen. |

Elk punt krijgt ✅ (werkt), ⚠️ (let op, met uitleg wat je kunt doen), ❌ (werkt niet, met uitleg) of ➖ (nu niet te controleren). Onderaan staan je toestel, browser en versie. Werkt er iets niet, maak dan een schermafbeelding van dit venster: daarop staat alles wat nodig is om het probleem te vinden.

### Inloggen en synchroniseren

Bovenaan een pagina verschijnt alleen een melding als er iets te melden is: inloggen, bezig met synchroniseren, geen internet of een fout.

- **Inloggen:** ben je niet ingelogd, dan staat bovenaan de knop **Inloggen met Google** (de eerste keer als groot blok). Kent de app je al, dan staat er **Doorgaan als Robert** (op een ander toestel met de naam van wie daar inlogt). Eén tik is genoeg; de inlog geldt voor alle pagina's en tabbladen.
- **Een inlog duurt een uur.** Meer geeft Google niet aan een app zonder eigen server. Daarna verschijnt de knop weer. Je contacten blijven intussen gewoon zichtbaar (uit de opgeslagen kopie); alleen voor bijwerken en opslaan moet je opnieuw inloggen.
- **Automatisch inloggen bij het openen kan niet.** Het inlogvenster van Google is een pop-up, en browsers (zeker Safari) laten een pop-up alleen toe na een tik of klik van jou.
- **Je contacten worden één keer opgehaald** en als kopie in deze browser bewaard. Alle pagina's gebruiken die kopie, dus ze openen meteen. Bij het openen van een pagina (als je ingelogd bent) en met **Synchroniseren** (achter het rondje met je initialen) haalt de app alleen op wat er in Google is veranderd, bijvoorbeeld iets wat je op je telefoon hebt aangepast. Na meer dan 7 dagen zonder synchroniseren haalt de app alles opnieuw op.
- Wijzigingen die je in de app doorvoert, komen meteen in de kopie.
- **Uitloggen** (achter het rondje) wist de inlog en de kopie van je contacten uit deze browser. Je keuzes blijven bewaard in je Google-account. Gebruik je een gedeelde computer, log dan altijd uit.

### Op de iPhone

De app werkt in Safari op de iPhone; alle pagina's passen zich aan het kleine scherm aan.

- **Icoon op je beginscherm:** open de app in Safari, tik op **Deel** (vierkantje met pijl) → **Zet op beginscherm** → **Voeg toe**. Je krijgt een icoon "Robert Contacten" in de vorm van een notitieboekje met jouw foto (staat de naam te lang onder het icoon, dan kun je hem in het venster Zet op beginscherm inkorten), dat meteen de contactenlijst opent. Staat de app al op je beginscherm en zie je nog het oude icoon? Houd het icoon ingedrukt → **Verwijder app** → **Verwijder van beginscherm**, en zet hem daarna opnieuw op je beginscherm. De iPhone haalt het icoon alleen op bij het toevoegen. De app opent dan in Safari, zodat inloggen en de opgeslagen kopie gewoon werken.
- **Pop-ups:** gebeurt er niets als je op de inlogknop tikt, kijk dan bij **Instellingen → Apps → Safari** of **Blokkeer pop-ups** uit staat (of sta pop-ups toe voor je github.io-adres).
- **Zonder internet:** heb je de app één keer met internet geopend, dan opent hij daarna ook zonder verbinding (in het vliegtuig, of op een plek zonder bereik). Bovenaan staat dan **📴 Geen internet**. Je ziet de opgeslagen kopie van je contacten: zoeken, bekijken, bellen, de route en verjaardagen werken gewoon. Bewerken, inloggen en synchroniseren kan weer zodra je verbinding hebt; dan werkt de app zichzelf ook vanzelf bij. Dit werkt ook op de computer.
- **Automatisch bijwerken:** elke keer dat je de app opent, of ernaar terugkeert vanaf je beginscherm, kijkt hij in `versie.json` op GitHub of er een nieuwere versie is. Zo ja, dan laadt hij die meteen; je ziet het aan het versienummer bovenaan. Ben je op dat moment iets aan het bewerken of aanvinken, dan verschijnt eerst een balk **Nieuwe versie … — Later / Bijwerken**, zodat er niets verloren gaat. Zonder internet werkt de app gewoon verder met de versie die hij heeft. Dit werkt ook op de computer.

---

## Contacten (`contacten.html`)

Een overzicht van al je Google-contacten, met profielfoto of initialen, op alfabet. Dit is de startpagina.

- **Zoeken** op naam, bedrijf, functie, e-mail, telefoonnummer (ook als je "06…" typt terwijl er "+31 6…" staat), plaats, label of de naam van een partner of kind: op de iPhone met het vergrootglas onderin, op de laptop in het zoekveld boven de lijst.
- **Labels:** boven de lijst staan de meest gebruikte labels als knopjes; via **Labels ▾** kies je een ander label. Er staan alleen labels in die echt in Google Contacts bestaan.
- **Alfabet:** op de iPhone staat rechts langs de rand A–Z. Schuif er met je duim langs en je springt naar die letter.
- **Tik of klik op een contact** voor de contactkaart. Op de iPhone schuift die over het scherm (**‹** of terugvegen brengt je terug naar de lijst); op de laptop staat hij rechts naast de lijst.
  - Bovenaan de **foto**, groot, met dezelfde foto vervaagd als achtergrond, en de naam en functie.
  - Daaronder vijf ronde knoppen: **bericht**, **bel**, **WhatsApp**, **mail** en **route**. Een knop is grijs als het gegeven ontbreekt.
  - **Route** werkt per toestel anders. Op de **iPhone** (en iPad) kies je onderin **Waze**, **Google Maps** of **Apple Kaarten**; de app die je kiest opent meteen met de route (staat die app niet op je telefoon, dan opent de website). Op **Windows** (en andere computers) gaat Route direct naar de route in Google Maps.
  - Dan de gegevens in blokken: telefoonnummers, e-mail, adressen, verjaardag, partner en kinderen, links, labels en notitie. Elke regel heeft een **gekleurd icoontje** en daarboven de soort in tekst:

    | Icoon | Soort |
    |---|---|
    | 📱 smartphone (groen) | **mobiel**. Een Nederlands 06-nummer krijgt dit icoon ook als het in Google als "overig" of zonder soort staat. |
    | 📞 hoorn (groen) | **vast · thuis**, **vast** of **hoofdnummer** |
    | 🏢 gebouw (groen) | **vast · werk** |
    | 🖨 printer (grijs) | **fax thuis** of **fax werk** |
    | ✉️ envelop (blauw) | **e-mail · privé** |
    | @ (donkerblauw) | **e-mail · werk** |
    | 🏠 huisje (oranje) | **adres · thuis** (🏢 gebouw bij **adres · werk**, 📍 speld bij een ander adres) |
    | 🎂 taart (roze) | **verjaardag** |
    | LinkedIn-logo / 🌐 wereldbol | **LinkedIn**, **website** of **link** |
    | 👥 twee poppetjes (roze) | **partner**, **kind** en andere familie |
    | 🏷 label / 🗒 notitieblok | **labels** en **notitie** |

  - **Snelknoppen rechts op de regel:** bij een mobiel nummer **WhatsApp** en **bericht**, bij een vast nummer **bellen**, bij een e-mailadres **kopiëren** (het knopje wordt even een groen vinkje).
  - **Extra informatie:** bij de verjaardag staat hoe oud iemand wordt en wanneer ("wordt 23 · over 65 dagen", "morgen jarig", "wordt vandaag 40 🎉"). Bij een adres staat hoe ver het van je af is ("145 km van je"). Dat laatste alleen als je locatie bekend is: doordat je in het afgelopen uur op de **Kaart** de locatieknop gebruikte, of doordat je de app eerder toestemming gaf. De contactkaart vraagt zelf nooit om je locatie, en je locatie gaat nergens naartoe.
  - **Partner, kinderen en familie:** staat bij een contact een partner of kind (in Google Contacts heet dat "relaties"), dan zie je dat als "partner" of "kind" met de naam. Staat die persoon ook in je contacten, dan is de naam een link naar dat contact, met erbij wanneer die jarig is. Het werkt ook andersom: noemt Esther Peter als partner, dan staat op de kaart van Peter "partner van Esther", ook als dat bij Peter zelf niet is ingevuld. Een kind met alleen een voornaam ("Sophie") wordt gevonden als "Sophie" met de achternaam van de ouder in je contacten staat.
  - Een adres laat alle regels zien, ook de tweede adresregel uit Google Contacts. Bij elk adres staan **🗺 Kaart** (Google Maps) en **🧭 Route**. Route werkt zoals de ronde knop: kiezen op de iPhone, direct Google Maps op Windows.
  - Op een schermafbeelding (zie hieronder) blijven de icoontjes staan; de snelknoppen, afstand en knoppen verdwijnen.
  - Knopjes **Google Contacts ↗** en **Google Foto's ↗** (zoekt in Google Foto's op de naam; werkt als je in Google Foto's gezichten een naam hebt gegeven).
- **Schermafbeelding om te versturen:** twee manieren.
  - Via **Delen** (rechtsboven op de kaart): vink aan wat zichtbaar mag zijn en tik op **✂︎ Schermafbeelding**.
  - Of tik onder de foto op **✂︎ Schermafbeelding**: achter elk gegeven (en bij de foto en functie) verschijnt een **×**. Tik weg wat niet op de foto moet en tik op **Klaar**.

  Je ziet dan een **schone kaart**: alleen de gekozen gegevens, zonder knoppen en zonder tabbalk. Maak je schermafbeelding (iPhone: zijknop + volume omhoog) en verstuur hem. Eén tik op de kaart brengt je terug; **Alles weer tonen** of een ander contact openen zet alles terug. Er verandert niets in Google.
- **📤 Delen** (rechtsboven op de kaart): als visitekaartje (`.vcf`) of als schermafbeelding (zie hierboven). Het visitekaartje: Vink aan wat er mee gaat (foto, functie, elk telefoonnummer, e-mailadres en adres, verjaardag, links; de notitie staat standaard uit). Op de iPhone tik je op **Delen…** en kies je WhatsApp, AirDrop, Berichten of Mail; de ontvanger tikt op het kaartje en kan het opslaan in zijn of haar contacten. Op de computer download je het kaartje met **Download (.vcf)**.
- **▦ QR-code** (in Delen): de aangevinkte gegevens als QR-code. De ander scant hem met de camera van zijn of haar telefoon en kan je meteen opslaan, zonder app en zonder internet. Een foto past niet in een QR-code. Vink **Dit is mijn eigen visitekaartje** aan, dan onthoudt de app welk contact jij bent en welke gegevens erin staan. Je opent je QR-code daarna met twee tikken: het rondje met je initialen → **📇 Mijn visitekaartje (QR-code)**. (Zonder dat vinkje zoekt de app je eigen contact op het e-mailadres van je Google-account, met functie, telefoon, e-mail en links.)
- **Wijzig** (rechtsboven op de kaart): profielfoto, naam, functie en werkgever, telefoonnummers en e-mailadressen (meerdere, met soort), alle adressen (thuis/werk/overig, met **Adresregel 2** voor bijvoorbeeld een gebouwnaam of toevoeging; toevoegen en weghalen kan), verjaardag (jaar mag leeg), **partner, kinderen en familie** (kies de naam uit je contacten of typ hem, met de soort: partner, echtgenoot, kind, moeder, vader, broer, zus, familie, vriend(in) …), links, Google-labels en notitie. Klik **Bekijk wijzigingen**: je ziet per veld **nu** (rood) en **wordt** (groen). Pas met **Opslaan in Google** wordt het opgeslagen. Met **✕** linksboven stop je zonder op te slaan.
- **Contact verwijderen:** helemaal onderaan het bewerkscherm (✎ Wijzig) staat **Contact verwijderen…**. Je ziet eerst wie er weggaat; pas met **Ja, verwijderen** gebeurt het. Vooraf zet de app een back-up van dat contact in je Google Drive. Spijt? In het **Logboek** zet je het met **↶ Terugdraaien** terug (met een nieuw intern nummer).
- **Profielfoto** (bovenaan het bewerkscherm):
  - **📷 Foto toevoegen** of **Andere foto**: kies een foto uit je fotobibliotheek, of maak er op de iPhone direct een met de camera. De foto wordt vierkant bijgesneden; met de schuifjes **Zoom**, **Links/rechts** en **Boven/onder** zet je het gezicht goed in het rondje.
  - **Foto verwijderen** haalt een foto weg die bij het contact is gezet.
  - Komt de foto van het eigen Google-profiel van die persoon, dan kun je hem niet verwijderen, wel vervangen door een eigen foto. De app zegt dat erbij.
  - Bij **Bekijk wijzigingen** zie je de oude en de nieuwe foto naast elkaar; pas na **Opslaan** gaat de foto naar Google. Met **Ongedaan maken** zet je je keuze terug vóór het opslaan.
  - Een fotowijziging staat in het Logboek, maar kan daar niet worden teruggedraaid.
- **＋ Nieuw** (boven de lijst): hetzelfde formulier, leeg. Na **Bekijk wijzigingen** en **Aanmaken** staat het contact in Google Contacts.
- **📋 Uit tekst** (boven de lijst): plak een e-mailhandtekening, de tekst van een visitekaartje of een profiel en tik op **Herkennen**. De app haalt er naam, functie, bedrijf, telefoonnummers (mobiel/werk), e-mailadressen, adres en website uit en vult het formulier in. Controleer en verbeter wat nodig is, en sla op zoals bij een nieuw contact. Lijkt het op iemand die al in je contacten staat (zelfde e-mail, telefoon of naam), dan zie je dat meteen; met **Dat contact aanvullen** komen alleen de nieuwe gegevens bij het bestaande contact.

Andere gegevens van een contact die het formulier niet toont (zoals een tweede werkgever) blijven gewoon staan, net als adressen die je niet wijzigt.

## Verjaardagen (`verjaardagen.html`)

- **Vandaag jarig** (oranje blok): met foto, de leeftijd die iemand wordt (als het geboortejaar bekend is) en ronde knoppen voor **WhatsApp**, **Bellen**, **Mailen** en **Contact**. Contact opent het contact op de pagina Contacten. (Een webpagina kan op de iPhone geen bepaald contact in de Contacten-app van Apple openen; dat staat Apple niet toe.)
- **Komende 30 dagen:** dezelfde knoppen, kleiner.
- Staat iemand als partner of kind bij een ander contact, dan staat dat onder de naam, bijvoorbeeld "kind van Esther Korteweg" (zie Contacten → Partner, kinderen en familie).
- **Het hele jaar:** twaalf maanden, te beginnen bij de huidige maand. Vandaag is gemarkeerd, verjaardagen die deze maand al geweest zijn staan lichter. Zoek op naam of filter op label.
- **Agenda-bestand (.ics) met herinnering om 08:00:** alle (getoonde) verjaardagen als jaarlijks terugkerende afspraken, elk met een melding om 08:00 op de dag zelf. Te importeren in Apple Agenda of Outlook. Nieuwe verjaardagen komen er pas in als je het bestand opnieuw downloadt en importeert. Gebruik je Google Agenda, dan kun je daar ook de agenda **Verjaardagen** aanzetten, die dezelfde verjaardagen uit Google Contacts laat zien.
- Verjaardagen aanvullen of verbeteren doe je op de pagina **Contacten** (✎ Bewerken).

### Elke ochtend om 08:00 een melding op je iPhone

Een webpagina kan zelf geen meldingen sturen zonder eigen server. Je iPhone kan het wel, met de app **Opdrachten** (Shortcuts). De namen in de menu's kunnen per iOS-versie iets verschillen.

1. Zorg dat je Google-contacten op je iPhone staan: **Instellingen → Apps → Contacten → Accounts → Gmail** → zet **Contacten** aan.
2. Open **Opdrachten** → tabblad **Automatisering** → **+** → kies **Tijdstip**.
3. Stel **08:00** in, kies **Dagelijks** en **Voer onmiddellijk uit**.
4. Voeg de actie **Zoek contacten** toe. Tik op **Voeg filter toe** → **Verjaardag** → **is vandaag**.
5. Voeg **Als** toe met de voorwaarde **heeft een waarde**.
6. Zet daarbinnen de actie **Toon melding** met de tekst "🎂 Jarig vandaag: " gevolgd door de gevonden contacten.

Alternatief zonder Opdrachten: importeer het agenda-bestand hierboven in Apple Agenda.

## Contactenkaart (`kaart.html`)

Zet al je Google-contacten met een adres op een kaart. Er hoeft in Google Cloud niets extra voor ingesteld te worden.

- De kaart wordt vanzelf getekend zodra je contacten er zijn. De eerste keer duurt het even: elk adres wordt omgezet naar een plek op de kaart (Nederlandse adressen via PDOK van het Kadaster, buitenlandse via OpenStreetMap — die laatste max. 1 per seconde). Alleen de adrestekst gaat daarheen, geen namen. De uitkomsten worden in je browser onthouden, dus de volgende keer is de kaart direct klaar.
- Klik op een punt voor naam, bedrijf, adres, telefoon en e-mail, met links naar **Google Contacts** en **LinkedIn**, en de knop **🧭 Route** (iPhone: Waze, Google Maps of Apple Kaarten; Windows: direct Google Maps).
- **Waar ben ik?** Tik op de ronde knop met het pijltje (linksboven op de kaart). De eerste keer vraagt je iPhone of browser toestemming om je locatie te gebruiken. Je ziet dan een **blauwe stip** op je plek (met een lichte cirkel voor de nauwkeurigheid) en de kaart gaat erheen; de stip beweegt mee als jij beweegt. Heb je de kaart weggeschoven, dan brengt een tik je terug; nog een tik zet het uit. Je locatie blijft op je toestel en wordt nergens naartoe gestuurd. De app onthoudt je laatste plek een uur lang, zodat de contactkaart kan laten zien hoe ver een adres van je af is. Heb je per ongeluk geen toestemming gegeven: Instellingen → Privacy en beveiliging → Locatievoorzieningen → Safari-websites → "Bij gebruik van app".
- Zoek op naam, bedrijf, straat of plaats, of filter op een **label** (bijvoorbeeld "Bussum").
- Adressen die niet gevonden werden staan onder de zoekbalk, met een link om ze in Google Contacts te verbeteren.
- De kaart leest alleen; hij verandert niets in je contacten.

### In Google Maps (via Google My Maps)

1. Filter eventueel eerst (bijvoorbeeld op een label) en klik **Exporteren voor Google My Maps**. Je krijgt een `.kml`-bestand met precies de contacten die op dat moment op de kaart staan.
2. Ga op je computer naar https://mymaps.google.com → **Nieuwe kaart maken** → bij "Laag zonder titel" op **Importeren** → kies het `.kml`-bestand.
3. Geef de kaart een naam. Je ziet hem daarna ook in de **Google Maps-app** op je telefoon: **Opgeslagen → Kaarten**.

Let op: My Maps accepteert maximaal 2000 punten per laag. Heb je er meer, exporteer dan in delen (bijvoorbeeld per label) en importeer elk bestand in een eigen laag. Het is een momentopname: nieuwe of gewijzigde adressen komen er pas in als je opnieuw exporteert en importeert. De My Maps-kaart staat in je eigen Google Drive en is privé, tenzij je hem zelf deelt.

## Aanvullen (`aanvullen.html`)

Vindt extra gegevens in je eigen Google-account. Alles wordt eerst voorgelegd: niets is vooraf aangevinkt, en er verandert pas iets na **Doorvoeren**. Bestaande gegevens blijven altijd staan; er wordt alleen toegevoegd.

- **Andere contacten:** Google bewaart iedereen met wie je hebt gemaild. Heeft zo iemand dezelfde naam als een van je contacten (hoofdletters, tussenvoegsels en volgorde tellen niet mee), en een e-mailadres of telefoonnummer dat je nog niet hebt, dan krijg je dat als voorstel. De eerste keer vraagt Google toestemming om Andere contacten te lezen.
- **Gmail-handtekeningen:** voor contacten zonder telefoonnummer zoekt de app hun laatste mails op en haalt telefoonnummers uit hun handtekening. Geciteerde of doorgestuurde tekst wordt overgeslagen en je eigen nummer genegeerd. Kies hoeveel contacten tegelijk (25, 100, 250 of allemaal); al doorzochte contacten worden de volgende keer overgeslagen. Je mail wordt alleen gelezen, nooit gewijzigd. Hiervoor moet de **Gmail API** aan staan (Deel 2) en geef je de eerste keer toestemming om je mail te lezen. Het pasje waarmee de app je mail mag lezen wordt **nooit bewaard**: het bestaat alleen zolang het doorzoeken duurt en wordt daarna weggegooid. Daardoor flitst er bij elke keer doorzoeken even een Google-venster langs. Je krijgt geen nieuwe toestemmingsvraag en geen mail van Google, want de toestemming zelf blijft in je account staan.
- **Werkgever controleren:** je contacten met een LinkedIn-link, de langst niet gecontroleerde bovenaan. Open het profiel met **LinkedIn-profiel ↗** en klik **Klopt nog**, of **Nieuwe functie/werkgever** → invullen → **Opslaan**. De datum van controle wordt onthouden (ook in je Google-account).

- **Foto's:** vijf onderdelen, bovenaan te kiezen (het getal is hoeveel contacten erin staan).
  - **Profielfoto overnemen.** Contacten zonder eigen foto, maar met een profielfoto van hun eigen Google-account. De app toont die, maar je iPhone vaak niet. Vink ze aan en klik **Overnemen**: de foto wordt dan als eigen contactfoto in Google Contacts gezet, en staat daarna ook op je iPhone. Terugdraaien kan per contact via **Wijzig → Foto verwijderen**.
  - **Nieuwere Google-foto?** Contacten met een eigen foto én een Google-profielfoto. Je ziet ze naast elkaar: links jouw foto, rechts hun Google-profielfoto. Kies **Mijn foto houden** of **Google-foto gebruiken**. Je ziet dat contact pas weer als die persoon een andere profielfoto neemt. (Terughalen kan in het Logboek bij Verborgen voorstellen.)
  - **Vergelijk met LinkedIn.** Contacten met een foto én een LinkedIn-link, die het langst niet vergeleken zijn bovenaan. De app kan LinkedIn-foto's niet zelf ophalen, dus open het profiel met **LinkedIn ↗** en kijk. Klopt de foto nog: **Foto is goed** (de datum wordt onthouden, ook op je andere toestellen). Is de LinkedIn-foto beter: **Andere foto**, en plak hem (zie hieronder).
  - **Zonder foto.** Al je contacten zonder foto, met wie een LinkedIn-link heeft bovenaan (met **alleen met LinkedIn** zie je alleen die). Per contact **LinkedIn ↗**, **Google Afbeeldingen ↗** (zoekt op internet op de naam en werkgever), **Foto toevoegen** en **Overslaan** (terughalen in het Logboek).

  - **Verschoven.** Foto's die verschoven in het rondje staan: bovenin (of opzij) een effen zwarte of gekleurde balk, en het gezicht te laag. De app kijkt alle foto's één keer na (het getal is hoeveel er verschoven zijn); de ergste staan bovenaan, met erbij hoeveel van de foto effen is. Per contact **LinkedIn ↗**, **Google Contacts ↗**, **Bijsnijden** (de app knipt de balk eraf en zet het gezicht in het midden; daarna kun je nog schuiven en **Opslaan in Google**), **Andere foto** (plakken of slepen, zie hieronder) en **Foto is goed** als de app zich vergist, bijvoorbeeld bij een donkere achtergrond (terughalen in het Logboek). Met **Opnieuw nakijken** kijkt de app alles opnieuw na.

  **Een foto toevoegen of vervangen** gaat in Vergelijk met LinkedIn, Zonder foto en Verschoven op dezelfde manier:
    - **Computer:** klik met de rechtermuisknop op de foto → *Afbeelding kopiëren*, en druk in de app op **Ctrl+V** (of sleep de foto in het ronde vak, of klik **Plakken**).
    - **iPhone:** bewaar de foto in je fotobibliotheek en kies hem met **Kies foto**, of houd je vinger in het ronde vak en kies *Plak*.
    - Zet het gezicht goed met **Zoom**, **Links/rechts** en **Boven/onder**, en klik **Opslaan in Google**.

  Staat Google het ophalen van profielfoto's niet toe, dan meldt de app dat bij Profielfoto overnemen en Nieuwere Google-foto?; kopiëren en plakken werkt dan nog wel.

  Automatisch foto's uit Google Foto's of LinkedIn halen kan niet: Google laat apps sinds maart 2025 niet meer in je fotobibliotheek kijken (alleen in foto's die je zelf aanwijst), en LinkedIn heeft er geen koppeling voor en staat automatisch ophalen niet toe.

Met **Niet meer voorstellen** verdwijnt een voorstel voorgoed.

## Opschonen (`opschonen.html`)

Ruimt je contacten op. Niets is vooraf aangevinkt, en vóór elke wijziging zet de app automatisch een back-up in je Google Drive, die je met **Terugzetten** kunt terugzetten.

- **Dubbelen:** contacten die waarschijnlijk dezelfde persoon zijn, omdat ze hetzelfde e-mailadres, telefoonnummer of dezelfde naam hebben. Groen gemarkeerd is een sterke aanwijzing (zelfde naam én zelfde e-mail of telefoon); oranje betekent: controleer goed. Per groep zie je de contacten naast elkaar. Kies welk contact blijft (het **hoofdcontact**; de app stelt het contact met de meeste gegevens voor), bekijk onder **Wordt na samenvoegen één contact** het resultaat en vink **Samenvoegen** aan.
  - Bij het samenvoegen komen alle telefoonnummers, e-mailadressen, adressen, links, functies, labels en bijzondere datums bij het hoofdcontact, zonder dubbele waarden. Notities worden onder elkaar gezet. De naam en verjaardag van het hoofdcontact blijven; heeft het hoofdcontact geen verjaardag of foto, dan wordt die van het andere contact overgenomen. Daarna wordt het andere contact verwijderd.
  - Is het geen dubbel (bijvoorbeeld twee verschillende mensen met dezelfde naam), klik dan **Geen dubbel**; die groep zie je dan niet meer.
- **Telefoonnummers:** Nederlandse nummers die nog niet internationaal zijn (zoals `06-12345678`, `020 1234567` of `+31 (0)6 …`) worden `+31 6 12 34 56 78` voor mobiel of `+31 20 123 4567` voor vast. Zo werken bellen en WhatsApp overal, ook vanuit het buitenland. Nummers die al met `+` beginnen (bijvoorbeeld `+31 6 53342948` of `+31 (0)6 21 60 45 40`) blijven zoals ze zijn, net als buitenlandse nummers en servicenummers (0800/0900).
- **Adressen:** Nederlandse adressen netjes: het huisnummer achter de straatnaam (`84 Juliana van Stolberglaan` wordt `Juliana van Stolberglaan 84`), de postcode als `1234 AB` en het land als `Nederland`. Adressen zonder postcode of plaats verschijnen pas in de lijst nadat je op **Ontbrekende postcodes en plaatsen opzoeken** hebt geklikt; de knop vermeldt hoeveel het er zijn. De app zoekt ze op bij het Kadaster (PDOK) en neemt een postcode alleen over als huisnummer, plaats en straat kloppen. Staat de straatnaam er net anders in (bijvoorbeeld twee woorden aan elkaar), dan stelt hij ook de straatnaam van het Kadaster voor. Adressen die niet gevonden worden staan onderaan onder **Niet gevonden bij het Kadaster**, zodat je de spelling zelf kunt nakijken. Alleen de adrestekst gaat naar PDOK.
- **Namen:** contacten waarvan voor- en achternaam goed in hun eigen veld staan, maar die in Google als **"Achternaam, Voornaam"** worden weergegeven (bijvoorbeeld "Rupert, Aart" of "Vries, Jan de"), vaak na een import uit Outlook. Ze worden **"Voornaam Achternaam"**, zoals op je iPhone; voor- en achternaam zelf blijven precies zoals ze zijn. Namen met extra tekst, zoals "Bagga, Raj (Vader Brahma)", blijven staan. Met **Alles aanvinken** en **Doorvoeren** doe je ze in één keer; elke naam staat daarna in het Logboek en is daar terug te draaien.
- **Onvolledig:** contacten zonder naam, of zonder telefoon, e-mail en adres. Open ze om aan te vullen, of vink aan wat weg mag en klik **Verwijderen**. Met **Laten staan** verdwijnt een contact uit deze lijst.

Met **Niet meer voorstellen**, **Geen dubbel** en **Laten staan** verdwijnt een voorstel voorgoed (ook op je andere toestellen).

## LinkedIn-sync (`linkedin.html`)

Vergelijkt je LinkedIn-connecties met je Google-contacten, en jij kiest per persoon (en per veld) wat er in Google Contacts wordt bijgewerkt of toegevoegd. Doe dit af en toe, bijvoorbeeld eens per maand, met een verse export.

### LinkedIn-export aanvragen

1. Ga in LinkedIn naar **Ik → Instellingen en privacy → Gegevensprivacy → Een kopie van je gegevens ophalen**.
2. Kies de **eerste** optie: **Download larger data archive, including connections…** (bij "Want something in particular?" staat Connecties niet meer in de lijst). Klik **Request archive**.
3. Na een paar minuten tot een dag krijg je een mail (vaak eerst een snelle mail met een deel, later de rest). Download de zip en pak hem uit. Je hebt alleen het bestand `Connections.csv` nodig; zit het nog niet in de eerste zip, wacht dan op de tweede mail.

### Let op: wijziging bij LinkedIn (december 2026)

Sinds december 2026 zitten in de LinkedIn-export **geen functies, werkgevers en e-mailadressen** van je connecties meer. In `Connections.csv` staan alleen nog naam, profiellink en de datum waarop je verbonden raakte.

- **Werkt nog:** connecties koppelen aan je Google-contacten (op naam en LinkedIn-link), de **LinkedIn-link** toevoegen, **nieuwe connecties** als contact aanmaken (alleen naam en link) en je onthouden keuzes.
- **Werkt niet meer met nieuwe exports:** voorstellen voor een nieuwe functie of werkgever, en voor e-mailadressen van connecties. Die kolommen zijn leeg; de app slaat ze over. Functies bijwerken kan wel met **Werkgever controleren** op de pagina Aanvullen.
- **Bewaar je laatste oude export** (die van vóór december 2026, met functies en werkgevers). Die kun je nog gebruiken om functies bij te werken, al raken de gegevens daarin langzaam verouderd.

### Zo werkt het

1. Open **LinkedIn-sync** (op de iPhone onder **Meer**). Vóór het doorvoeren zet de app vanzelf een back-up van de contacten die veranderen in je Google Drive; met **Back-up maken** maak je er zelf een van alles.
2. Sleep `Connections.csv` in het vak.
3. Loop de tabbladen door. Alleen wat aangevinkt is wordt doorgevoerd. Vooraf aangevinkt is alléén de **LinkedIn-link bij een zekere koppeling** (groen label "zekere koppeling"). Zeker betekent: het e-mailadres komt overeen, jij hebt de persoon zelf gekoppeld, of de naam klopt én het bedrijf klopt (volgens de werkgever of het e-maildomein in Google). Wil je dat niet, zet dan onderaan het vinkje **LinkedIn-link automatisch aanvinken** uit.
   - **Wijzigingen:** de persoon staat al in Google en LinkedIn heeft nieuwere gegevens (functie/werkgever, LinkedIn-link, e-mail). Vink de persoon aan (dan gaan alle velden mee) of vink losse velden aan.
   - **Koppelen aan bestaand contact…** (bij Nieuw en Twijfelgevallen): herkent de app iemand niet, maar staat hij wél in Google Contacts, klik dan op deze knop, zoek op naam, e-mail of bedrijf en kies het juiste contact. De persoon verhuist naar Wijzigingen. Verkeerd gekoppeld? Klik **Ontkoppelen**.
   - **Twijfelgevallen:** meerdere contacten met dezelfde naam, of een naam die er alleen op lijkt (bijvoorbeeld "Eva Mulder" en "Eva van Mulder"). Kies het juiste contact, kies **Nieuw contact aanmaken**, of laat het op overslaan staan.
   - **Nieuw:** de persoon staat nog niet in Google. Vink aan wie je wilt toevoegen. Nieuwe contacten krijgen het label **LinkedIn**, zodat je ze makkelijk terugvindt.
   - **Up-to-date:** hier hoeft niets te gebeuren.
   - **Genegeerd:** alles waarvan je hebt gezegd dat je het niet meer voorgesteld wilt krijgen (zie hieronder).
4. Klik **Doorvoeren**. Google staat ongeveer 60 wijzigingen per minuut toe, dus 200 wijzigingen duren zo'n 3–4 minuten. Laat het tabblad open tot het klaar is.

### "Niet meer voorstellen" en "Nooit toevoegen"

Een vinkje weghalen betekent: *nu niet*. Wil je een voorstel nooit meer zien, klik dan op:
- **Niet meer voorstellen** naast een voorgestelde wijziging, of bij een twijfelgeval;
- **Nooit toevoegen** bij iemand in het tabblad Nieuw.

De app onthoudt precies de waarde die je afwees. Wijs je "Manager @ Bol" af en wordt iemand later "Directeur @ Bol", dan krijg je dat nieuwe voorstel wél te zien. In het tabblad **Genegeerd** kun je een keuze met **Terugzetten** ongedaan maken.

## Terugzetten (`herstel.html`)

Zet dingen terug uit een back-up.

### Back-ups in je Google Drive

De app maakt zelf back-ups en zet die in de verborgen app-map van je eigen Google Drive (dezelfde map als je keuzes en het logboek). Je hoeft daarvoor niets te downloaden, en er komen dus ook geen back-upbestanden in je map Downloads terecht.

- **Elke week** automatisch een volledige back-up van al je contacten, met alle gegevens. De laatste 8 blijven bewaard. Werk je op meerdere toestellen, dan telt de laatste back-up van welk toestel dan ook.
- **Vóór elke grote wijziging** (Opschonen, LinkedIn-sync, Terugzetten, een contact verwijderen) een back-up van de contacten die veranderen. De laatste 20 blijven bewaard.
- **Zelf een maken:** op deze pagina met **Nu een volledige back-up maken**, of met **Back-up maken** op LinkedIn-sync.
- Bovenaan deze pagina staat de lijst, met datum en soort. Klik **Gebruiken** om er een te vergelijken met je huidige contacten.
- Lukt Drive niet (geen toestemming voor de app-map of geen internet), dan downloadt de app de back-up als bestand, zoals vroeger.

### Back-upbestanden

Oudere back-ups (en back-ups die gedownload werden omdat Drive niet lukte) kies je met **Back-upbestand kiezen**:

| Bestand | Wat wordt teruggezet |
|---|---|
| `google-contacten-backup-….json` (LinkedIn-sync) | Functie/werkgever, links en e-mailadressen; contacten die sindsdien weg zijn worden opnieuw aangemaakt. |
| `voor-terugzetten-….json` (deze pagina) | Maakt een terugzetting weer ongedaan. |
| `voor-opschonen-samenvoegen-….json` (Opschonen) | Het hoofdcontact terug zoals het was, en de samengevoegde dubbelen opnieuw aanmaken. |
| `voor-opschonen-telefoon-….json` / `voor-opschonen-adressen-….json` / `voor-opschonen-namen-….json` (Opschonen) | Telefoonnummers, adressen of namen terug zoals ze waren. |
| `voor-opschonen-verwijderd-….json` (Opschonen) | Verwijderde onvolledige contacten opnieuw aanmaken. |
| `labels-en-notities-backup-….json` (oudere versie van de app) | Labels en notities zoals ze waren. Verwijderde labels worden opnieuw aangemaakt. |
| `labels-backup-….json` (oudere versie van de app) | Labels zoals ze waren. |
| `verwijderde-contacten-….json` (oudere versie van de app) | Verwijderde contacten worden opnieuw aangemaakt. |

1. Klik bij een back-up in Drive op **Gebruiken**, of kies een back-upbestand (je huidige contacten komen uit de kopie in je browser).
2. Per tabblad (Labels, Notities, Gegevens, Verwijderde contacten) zie je per contact **nu** (rood) en **wordt** (groen). Bij Gegevens gaat het om naam, functie/werkgever, telefoonnummers, e-mailadressen, adressen, verjaardag, links en notitie. Vink aan wat je terug wilt.
3. Klik **Doorvoeren**. De app zet eerst de huidige toestand als back-up in je Google Drive, zodat je ook dit weer kunt terugdraaien.

Een opnieuw aangemaakt contact krijgt in Google een nieuw intern nummer; links naar het oude contact werken dan niet meer.

---

## Logboek (`logboek.html`)

**Wijzigingen:** alles wat deze app in Google Contacts verandert, wordt vastgelegd: wanneer, via welke pagina, bij welk contact, en per gegeven wat er **was** (rood) en wat het **werd** (groen). Zo zie je bijvoorbeeld precies wat er bij het samenvoegen van een dubbel is gebeurd.

- Met **↶ Terugdraaien** zet je één wijziging terug: een gewijzigd gegeven gaat terug naar hoe het was, een nieuw contact wordt weer verwijderd, een verwijderd contact wordt opnieuw aangemaakt (met een nieuw intern nummer), een label weer weggehaald of toegevoegd. Is het gegeven sindsdien opnieuw veranderd, dan vraagt de app eerst of je het toch wilt terugzetten.
- Een samenvoeging draai je terug in twee stappen: eerst het verwijderde dubbel opnieuw aanmaken, daarna de wijziging van het hoofdcontact terugdraaien.
- Zoek op naam, of kies een soort (gewijzigd, nieuw, verwijderd, labels).
- Het logboek bewaart 12 maanden. Het staat in je browser en, als je keuzes in je Google-account worden bewaard, ook in de verborgen app-map in je Google Drive. Zo zie je op je iPhone ook wat je op de computer hebt gedaan.
- Wijzigingen die je buiten deze app doet (in Google Contacts zelf of op je telefoon) staan hier niet in.

**Verborgen voorstellen:** alles waarvan je hebt gezegd dat je het niet meer wilt zien: **Geen dubbel** en **Laten staan** (Opschonen), **Niet meer voorstellen** bij telefoonnummers en adressen (Opschonen) en bij Aanvullen. Met **Weer tonen** komt een voorstel terug op de pagina waar het vandaan kwam. Verborgen keuzes van LinkedIn-sync zet je terug op die pagina, in het tabblad Genegeerd.

## Keuzes in je Google-account

Je keuzes (Niet meer voorstellen, Nooit toevoegen, Geen dubbel, gecontroleerde werkgevers, enzovoort) worden na het inloggen bewaard in een **verborgen app-map in je eigen Google Drive**. Daardoor zie je in elke browser en op elke computer of telefoon hetzelfde. Keuzes die je op verschillende toestellen maakt worden samengevoegd: een keuze op je iPhone overschrijft nooit je keuzes op de laptop. Een keuze verdwijnt alleen als je hem zelf terugdraait (**Weer tonen** in het Logboek, of **Terugzetten** bij LinkedIn-sync). Bij het inloggen vraagt Google daarvoor eenmalig om toestemming ("bestanden in de app-map van deze app bekijken en beheren"). De app kan alleen in die eigen map; je andere Drive-bestanden ziet hij niet.

Op de pagina LinkedIn-sync staat of het werkt. Staat er "Keuzes staan alleen in deze browser", dan is de Google Drive API nog niet aangezet (Deel 2 stap 2) of heb je de toestemming niet aangevinkt. De knoppen **Keuzes opslaan als bestand** en **laden uit bestand** blijven werken als extra reservekopie.

## Wat de app wel en niet doet

- **Niets zonder jouw bevestiging.** Elke wijziging zie je eerst (nu/wordt, of een vinkje), en pas na **Opslaan** of **Doorvoeren** gaat hij naar Google.
- LinkedIn-sync en Aanvullen **voegen alleen toe of werken bij**. Ze verwijderen nooit contacten of gegevens. Een nieuwe functie vervangt wel de oude functie/werkgever bij dat contact.
- Alleen **Opschonen** en **Contact verwijderen** (in het bewerkscherm) verwijderen contacten: de dubbelen na het samenvoegen, onvolledige contacten die jij aanvinkt, en een contact dat jij zelf verwijdert. Altijd na een bevestiging en met een back-up vooraf.
- LinkedIn-sync **past nooit namen aan** in Google Contacts. Een naam als "Jeroen (vader Faas) Jansen" blijft dus precies zo staan.
- Namen vergelijken: de volgorde van de woorden en tussenvoegsels (de, van, der…) tellen niet mee, dus "Willem Vries de" op LinkedIn = "Willem de Vries" in Google. Hoofd- en kleine letters, accenten (é = e), tekst tussen haakjes en titels zoals "MBA" of "Ir." tellen ook niet mee. Twijfelt de app, dan beslist hij niets zelf.
- **De app onthoudt koppelingen via de LinkedIn-link** in het Google-contact. Dat gebeurt in Google zelf, dus het werkt ook op een andere computer.
- De app maakt **nooit nieuwe Google-labels** aan, behalve het label **LinkedIn** voor nieuwe connecties en bij het terugzetten van een oude back-up.
- Een kopie van je contacten staat in deze browser, tot je op **Uitloggen** klikt. Er gaat niets naar een andere server dan Google zelf.

### Veiligheid

- **Het inlogpasje.** Na het inloggen krijgt de app van Google een pasje dat een uur geldig is. Het gewone pasje (contacten en de app-map in Drive) bewaart de app in deze browser, zodat je niet per pagina opnieuw hoeft in te loggen. Een pasje waarmee je **mail** te lezen is, wordt nooit bewaard (zie Aanvullen).
- **Geen andere projecten op github.io zonder nadenken.** Alles wat je op `robmun.github.io` zet, deelt dezelfde opslag in je browser, en dus ook dat pasje. Zet je daar ooit iets anders neer, gebruik dan alleen code die je vertrouwt. Een eigen domeinnaam voor de app voorkomt dit helemaal.
- **Alleen eigen code.** Elke pagina heeft een streng beveiligingsbeleid (Content-Security-Policy): alleen code uit de eigen bestanden van de app (en het inlogscript van Google) mag draaien. Code die ergens in een pagina terechtkomt, wordt geweigerd. De app praat alleen met Google, PDOK (Kadaster) en OpenStreetMap. De kaartbibliotheek (Leaflet) staat in de app zelf, niet op een andere server.
- **Gegevens van anderen zijn alleen tekst.** Namen, adressen, notities en links uit Google, LinkedIn, Gmail of geplakte tekst worden altijd als gewone tekst getoond, nooit als code. Dat is getest met opzettelijk kwaadaardige namen en links op alle pagina's, met en zonder het beveiligingsbeleid: er zitten dus twee sloten op de deur.
- **Getest met 5.000 contacten.** De lijst staat er binnen een halve seconde, Opschonen rekent binnen een seconde, en de kaart heeft de eerste keer een paar seconden nodig (daarna direct).
- **Back-ups** staan in je eigen Google Drive (zie Terugzetten), niet in je map Downloads, zodat ze niet per ongeluk ergens anders belanden.
- **Grote wijzigingen die halverwege stoppen.** Tijdens Doorvoeren (Opschonen, Aanvullen, LinkedIn-sync, Terugzetten) waarschuwt je browser als je het tabblad sluit. Valt de verbinding weg, dan stopt de app netjes. Hij haalt daarna de echte stand bij Google op, zodat je precies ziet wat er nog openstaat; dat voer je gewoon opnieuw door. Bij samenvoegen staat erbij als het "half gelukt" is (hoofdcontact aangevuld, dubbel nog niet verwijderd): opnieuw samenvoegen is dan veilig.

## Problemen

| Melding | Oplossing |
|---|---|
| Steeds een beveiligingsmail van Google dat de app toegang heeft gekregen | De app staat in Google Cloud nog op **Testen**; dan vervalt je toestemming elke 7 dagen. Publiceer de app (Deel 2 stap 7). |
| Er gebeurt niets bij inloggen | Zet de pop-upblokkering uit voor je github.io-adres (op de iPhone: Instellingen → Apps → Safari → Blokkeer pop-ups). |
| `origin_mismatch` / `redirect_uri_mismatch` | Controleer in Deel 2 stap 5 of de JavaScript-bron precies `https://<gebruikersnaam>.github.io` is. Wacht daarna 5 minuten. |
| `access_denied` / "app wordt getest" | Het Gmail-adres staat niet bij Testgebruikers (Deel 2 stap 4), of publiceer de app (stap 7). |
| "Je hebt geen toegang tot je contacten gegeven" | Log opnieuw in en vink het vakje voor contacten aan. |
| Bij **Werkt alles?** staat ❌ bij Keuzes in Google Drive | Zet de **Google Drive API** aan (Deel 2 stap 2), wacht een paar minuten, log in de app uit en weer in, en vink bij Google het vakje voor de app-map aan. |
| `People API has not been used in project…` | De People API staat niet aan (Deel 2 stap 2), of er stond een ander project geselecteerd. |
| Bovenaan staat "De app kon niet goed laden", of de balk is leeg | Druk op **Ctrl+F5** (iPhone: trek de pagina omlaag om te verversen). Helpt dat niet, controleer dan of alle gewijzigde bestanden en `versie.json` op GitHub staan. |
| Een pagina geeft "404" | Dat bestand staat niet (of met een andere naam) op GitHub. Upload alle bestanden opnieuw. |
| "Dit contact is intussen ergens anders gewijzigd" | Je (of iemand anders) heeft het contact op een ander toestel aangepast terwijl de app het wilde wijzigen. Google weigert dat, zodat er niets overschreven wordt. Tik op **Synchroniseren** (achter het rondje met je initialen) en probeer het opnieuw. |
| "Dit contact bestaat niet meer in Google" | Het is ergens anders verwijderd. Synchroniseer; het verdwijnt dan ook uit de app. |
| De browser vraagt "Pagina verlaten?" | De app is nog wijzigingen aan het doorvoeren. Kies **Annuleren** en wacht tot hij klaar is. |
| De kaart blijft leeg | Staan `leaflet-bundel.js` en `leaflet-bundel.css` op GitHub? |
| Een pagina blijft leeg of half | Staan alle `.js`-bestanden op GitHub (ook `laden.js` en de code van die pagina, bijvoorbeeld `kaart.js`)? Druk daarna op Ctrl+F5. |
| Werkt niet als je een `.html`-bestand dubbelklikt | Dat klopt. Google-inlog werkt alleen vanaf het GitHub Pages-adres. |
