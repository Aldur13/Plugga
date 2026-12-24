# Plugga

**Ny här?** Du behöver en AI-nyckel för att få svaren rättade. Så här skaffar du en gratis Groq-nyckel: [GROQ-NYCKEL.md](GROQ-NYCKEL.md).

## Version 6.0 – granskningskandidat för webbappen

Den separata granskningsgrenen `v6.0-audit-fixes` innehåller riktade stabilitetsfixar och tester. Detta är ännu inte en komplett Android-release.

- **Geografi – rättad solo-start.** Den ursprungliga `beginSoloRound`-funktionen fångas nu under samma namn som v5.8-överlagringen anropar. Det åtgärdar ett verifierat `ReferenceError` som stoppade solo-omgångar.
- **Geografi – Realtime-diagnostik.** Multiplayeradaptern använder Supabase Realtime, inte PeerJS. CDN-reservkälla och felhantering för Realtime-sändning och Presence har lagts till. Anslutningsfel städar nu upp den lokala sessionen och visas i gränssnittet.
- **Geografi – rumskapacitet.** Värden avvisar nya deltagare när rummet når 30 personer inklusive värden. Detta är en klientbaserad deltagargräns, inte ett lasttest eller en garanti om kapacitet.
- **Regressionstester.** Geografitesterna kontrollerar den exakta funktionsreferensen, 30-personersgränsen, simulerad tvåvägskommunikation och fel vid kanalinitiering/Presence-timeout. CI syntaxkontrollerar även `rum-net.js`.
- **Säkrare Geography-frågor.** Gästappen HTML-kodar fjärrfrågor och tillåter endast enkel `<span>`-markering; annan markup behandlas som text. Ett regressionsprov kontrollerar att attribut och taggar inte tolkas.
- **CI-resultat.** Senaste verifierade körningen på v6.0-grenen: 155 tester godkända, 0 underkända; konto-/lagringsregressioner, Supabase Edge Function-typkontroll, JavaScript-syntax och geografi-data kontrollerade.
- **Källarkiv.** CI skapar ett ZIP-artefakt för hela spårade webbprojektet på v6.0-grenen. Det innehåller inte någon native Android-app.
- **Versionsmärkning och dokumentation.** Webbappen och geografi använder v6.0-etiketter/cache-ID:n; geografidokumentationen beskriver den faktiska Realtime-transporten och dess begränsningar.

**Viktiga begränsningar:** Realtime-rum är fortfarande värdauktoritativa i webbläsaren, inte serverauktoritativa. Geografimultiplayer saknar varaktig serverbaserad rumshantering, värdmigrering och en verifierad tokenbaserad återanslutningsprocess. Den offentliga klientnyckeln är avsedd att finnas i webbläsaren; den gör inte spelmeddelanden eller poäng manipulationssäkra. 30 spelare och fem samtidiga matcher har inte lasttestats.

**Android:** Den här repository-versionen innehåller webbkälla men ingen native Android-app, Android-manifest eller Gradle-projekt. Följaktligen finns det ingen APK/AAB eller Android-version att bygga från detta repo. Webbplatsen kan köras i en Android-webbläsare, men det ersätter inte test eller leverans av en native-app.

## Version 5.8 – tävlingar, AI-frågor och nya geografispel

- **Tävla – nya frågor med skyddsnät.** Värden kan aktivera försiktiga AI-omformuleringar. AI:n instrueras att bevara samma fakta, svar, namn, siffror och svårighetsgrad. Om den inte kan föreslå en säker variant används originalfrågan. Värden kan överklaga en konstig variant; alla deltagare (även värden) röstar och originalet återställs först när minst hälften röstat ja. Omröstningen pausar frågetiden.
- **Dagens tävling.** En ny menygenväg startar en femfrågorsmatch med ett datum- och ämnesstyrt, reproducerbart frågeurval. Resultatlistan sparas lokalt på enheten; den är inte en global topplista.
- **Svårighetsgrad i Tävla.** Värden kan välja blandad, lättare, medel eller utmaning. Nivån uppskattas automatiskt från frågans och facits längd eftersom de befintliga korten inte har en separat lärargranskad svårighetsmärkning.
- **Turneringsträd.** Markerade turneringsmatcher visar ett resultatbaserat utslagsträd efter matchen. Avancemang räknas fram från matchens totalpoäng; det är inte separata playoff-matcher med nya frågor.
- **Animerad live-tabell.** Efter varje rättad runda visas totalpoäng, placering och upp-/nedflyttning i en animerad leaderboard.
- **Geografi – Survival, Endless och Timed.** Samtliga tre lägen finns både solo och multiplayer. Survival börjar med tre liv och ett resultat under 300 poäng kostar ett liv; Endless fortsätter tills spelaren avslutar (solo) eller värden avslutar (multiplayer); Timed samlar poäng under vald total speltid. Multiplayer-värden räknar poäng och liv och skickar uppdaterat spelläge till deltagarna.
- **Befintliga funktioner bevarade.** Grå/gröna svarsrutor, delade lagsvar, observatörer, återanslutning och matchhistorik med svar/AI-bedömningar behålls från tidigare versioner.

## Version 5.7 – språkverkstad och geografi

- **Språk som egen, synlig del.** Skapa ordlistor manuellt eller importera TXT/JSON. TXT-format: `Språk 1#Språk 2` följt av en ord-/översättningsrad per rad. JSON kan innehålla `words`, `cards`, `entries` eller ett paket med `decks`.
- **Fyra sätt att öva.** Skrivövning, Gissa ordet, Memory och Ord-race använder den valda ordlistan. Memory och ordspelen registrerar träningsresultat.
- **AI-språklärare.** Tutor använder appens redan konfigurerade AI-leverantör och API-inställning. Det ingår ingen ny gratis AI-nyckel; utan konfiguration visas ett tydligt felmeddelande.
- **Uttalsträning.** Webbläsarens SpeechRecognition kan transkribera ett sagt ord. Poängen jämför transkriberad text med facit och är inte en akustisk eller fonetisk uttalsbedömning. Webbläsare och mikrofonbehörigheter varierar.
- **Språkduell.** Rumskod, värd och deltagare via Supabase Realtime; högst 20 deltagare. Kräver konfigurerad Supabase och att värdens sida är öppen under matchen.
- **Språksynk.** Ordlistor och träningsresultat följer med befintlig Plugga-kontosynk. Logga in med samma konto på en annan enhet. Äldre appversioner känner inte till dessa fält; använd v5.8 på enheter som ska synka språkdata.
- **Geografi.** Kartan döljs i inställningsvyn och visas först när en solo- eller multiplayeromgång startat.
- **Mobil.** Responsiva språkformulär, spelrutor och touchanpassade kontroller.

## Version 5.5 – live inlämningsstatus och öppna AI-bedömningar

- **Svarsrutor i Tävla.** Varje deltagare visas som en liten rundad rektangel. Den är grå tills värden har tagit emot ett ifyllt, låst svar och blir då grön. Statusen uppdateras live och skickas även med vid återanslutning. I laglägen blir lagets rutor gröna först när alla lagmedlemmar har godkänt det gemensamma svaret.
- **AI-domarnas motiveringar.** När flera domare ger olika poäng kan alla i matchen öppna respektive domares poäng, motivering, kommentar och noterade sakfel för de berörda svaren. Vid stor oenighet visas även överdomarens bedömning. API-nycklar och tekniska API-loggar skickas inte till deltagarna.
- **Enhetlig versionsmärkning.** I 5.5-versionen synkades appens titel, hörnmärke och lokala skript till samma versionsnummer.

## Tillägg efter 5.2 – Geografi, loggvy och stabilare anslutning

- **Ny flik Geografi.** Geografiappen (`geografi/`) visas som egen flik i Plugga. Den har fyra spellägen, åtta kartvyer och multiplayer. Alla bibliotek och landgränser ligger i repot (`geografi/vendor/`), så inget beror på unpkg/jsDelivr.
- **Detaljerad logg.** Knappen **🐞 Logg** (nere till höger i Plugga, nere till vänster i Geografi) visar tidsstämplad logg över signalserver, ICE/WebRTC, återförsök och Realtime-reserven. *Kopiera* lägger loggen och miljöinfo i urklipp.
- **Tävla ansluter bättre.** TURN-servrar har lagts till (utan dem faller WebRTC ofta på skol- och mobilnät), ett WebRTC-försök får högst 6 s och Supabase Realtime tar över efter första misslyckade försöket. Supabase-biblioteket har reserv-CDN.
- **Tester.** `test/geografi.test.js` är ny och CI kontrollerar även geografiskripten.

## Version 5.2 – stabilare tävlingsanslutning

- **Bättre reservanslutning.** Om PeerJS aldrig lyckas öppna sin signalanslutning (vanligt på nätverk som blockerar WebSocket) växlar deltagaren automatiskt till Supabase Realtime (om projektets Supabase-inställningar är konfigurerade) i stället för att avbryta efter 15 sekunder. Även oväntade PeerJS-fel före inträde provar reservsystemet först.
- **Enhetlig versionsmärkning.** Appen visar v5.2 och lokala skript använder samma cache-version. PeerJS-biblioteket och Supabase-CDN lämnas oförändrade.
- **Anonym historik.** Offentliga spelarnamn visas som Spelare 1, Spelare 2 osv. Lag visas fortsatt som Lag A/Lag B; exakt namn som förekommer ensamt i svar/feedback ersätts också.

## Version 5.1 – svarslogg och rättelser

- **Nytt område: Öva till prov december åk 7** (Matematik → Geometri). 25 frågor i fem nivåer, från omkrets och vinklar till Pythagoras sats och resonemang.
- **Rättelse för delade kort.** Uppladdning av kort fungerade inte ("Du har inte rätt att göra det"). Orsaken var att databasen saknade läsrätt på kolumnen `q_norm`, som behövs för att hoppa över dubbletter. Raden `grant select (q_norm) …` finns nu i `supabase/v4.4-shared-cards.sql`. Kör SQL-filen igen (workflowet *Apply Supabase SQL* eller SQL Editor).
- **Svarslogg i Register.** Varje rättad fråga sparas på enheten (de 500 senaste) med fråga, ditt svar, facit, dom och feedback. Under Register kan du filtrera på Rätt/Nästan/Fel, bläddra med *Visa fler* och rensa loggen. Vinner du en överklagan uppdateras domen i loggen.
- **Förklara svaret** visar nu ren text (inga tabeller eller `**`) och får inte hitta på siffror eller säga emot bedömningen.
- **Mejllänkar** (bekräfta e-post, glömt lösenord) skickar tillbaka till sidan du faktiskt använder, `https://aldur13.github.io/plugga`, inte den gamla Flashcards-adressen. Ändra också *Site URL* och *Redirect URLs* i Supabase (Authentication → URL Configuration) till den nya adressen, annars kan gamla länkar fortfarande peka fel.

## Version 5.0 – Plugga-varumärke och skrivläge

- **Skrivläge.** Skapa en egen skrivuppgift med ämne, språk, instruktioner samt minsta och högsta antal ord. Texteditorn räknar ord live och sparar utkast automatiskt på den här enheten.
- **AI-bedömning av texter.** Tre separata granskare (lärare, kritisk granskare och språkexpert) ger oberoende återkoppling. En slutdomare granskar originaltexten och granskarnas bedömningar. Om slutdomaren inte svarar visas en tydligt markerad preliminär bedömning från en tillgänglig granskare.
- **Skrivhistorik.** Inlämnade texter och återkoppling sparas lokalt i webbläsaren.
- **Skrivtävling i Tävla.** Värden kan skapa en gemensam uppgift med ordgränser, språk, instruktioner, tidsgräns, deltagargräns, blind AI-bedömning och inställning för åskådarnas insyn.
- **Inlämningsrutor.** Deltagarnas rutor är grå tills de lämnat in och blir gröna när värden har tagit emot inlämningen. Inlämnad text låses.
- **Följ de andras skrivande.** När du har lämnat in kan du se de andra deltagarnas utkast och hur de uppdateras live. Deltagare som inte lämnat in får inte se andras texter.
- **Åskådare.** Åskådare är skrivskyddade. Värden måste tillåta åskådare i den befintliga lobbyn och dessutom aktivera att skrivtävlingens texter får visas.
- **Begränsningar.** Värdens webbläsare är fortfarande matchens auktoritet och måste vara öppen medan tävlingen och AI-bedömningen körs. Skrivhistoriken sparas lokalt; den här versionen har inte molnsynkad skrivhistorik eller kollaborativ lagredigering av långa texter.

## Version 4.8 – tydligare koder, eget värdnamn och fusksäkrare tävling

- **Offentlig historik per spelare.** Alla kan gå med i en match även om de inte bockat i samma rutor som värden. Är värdens ruta ibockad publiceras matchen anonymt, men svar från spelare som inte godkänt visas som *Inte offentligt* (svarstext och poäng publiceras aldrig för dem). Har värden inte godkänt publiceras inget, men matchen sparas lokalt.
- **Värden väljer eget namn** när spelet skapas. Två spelare får aldrig exakt samma namn, inte heller med olika stora och små bokstäver.
- **Tydligare spelkoder.** Koden visas i ett typsnitt med entydiga tecken, och bara tecken som inte går att blanda ihop används (inga I, L, O, 0, 1, B/8, S/5, G/6, Q, U/V, Z/2). Återanslutningsnycklar är nu 16 slumpade tecken från webbläsarens säkra slumpgenerator.
- **Ingen inklistring i svarsrutan i Tävla.** Klistra in, dra in text och Ctrl+V är avstängt, och stora textklipp som hamnar i rutan på en gång tas bort. Det är en spärr mot att kopiera svar, inte ett vattentätt skydd: den som skriver av ett svar för hand kan ingen kod stoppa.
- **Enter låser in svaret** i både Plugga och Tävla. Shift+Enter ger ny rad.
- **Version 4.8 överallt.** Märket nere i hörnet och sidans titel visar v4.8 (äldre filer skrev tidigare över märket med v4.2 och v4.3).
- **Stabilitet.** Skärmen hålls tänd under en pågående match så att mobiler inte somnar och tappar anslutningen, och värden får en varning om fliken stängs mitt i en match.


## Ämnesmeny med delar och spridd rättning (v4.5)

**Ämnesvalet** under Öva är nu nedfällbart: *Ämne → Område → Delar* (till exempel Biologi → Andningen → del 1 och del 2). Rubrikerna visar "x av y valda", och knappen till höger väljer eller väljer bort allt i gruppen. Områden med fler än 12 kort delas automatiskt i jämna delar om cirka 10 kort. I tävlingsmenyn fäller man ut ett ämne och väljer områden.

**Spridd rättning i tävlingar** (`flashcards-v45-distributed-grading.js`): spelare som har en egen nyckel hjälper värden att rätta. Värden delar upp svaren, ingen rättar sitt eget svar, och uteblir en hjälpare rättar värden själv. Nycklar skickas aldrig mellan spelare, bara frågan, facit och svaren. Man kan stänga av det under fliken AI.

## Delade kort (v4.4)

Alla kort som laddas upp blir universella och kan användas i övning och tävling. Varje uppladdning måste klassas in i ett **ämne** (fast lista) och ett **område**.

**Aktivera (ingen SQL Editor behövs):**
1. På GitHub: Settings → Secrets and variables → Actions. `SUPABASE_ACCESS_TOKEN` (sbp_...) finns redan för edge-funktionerna.
2. Actions → **Apply Supabase SQL** → Run workflow. Den kör `supabase/v4.4-shared-cards.sql` mot databasen och lägger in 53 biologikort.
3. Ladda om sidan. Under fliken **AI** finns rutan **Dela kort med alla** (man måste vara inloggad för att dela).

**Moderering:** sätt kolumnen `dolt` till `true` på en rad i Supabase → Table Editor → `shared_cards` för att gömma ett olämpligt kort för alla.

Kort-id i appen är `100000 + nr` (molnsynken tillåter bara id upp till sex siffror).


Ett läxförhör om de första flodkulturerna och om jordens inre och yttre krafter. Eleven skriver svaret med egna ord,
en AI rättar mot facit, och appen håller reda på vilka frågor som sitter och
vilka som behöver repeteras.

**Sidan ligger här:** https://aldur13.github.io/plugga/

Appens gränssnitt är en statisk webbplats. Multiplayer använder PeerJS först och
Supabase Realtime som reserv; konto och offentlig matchhistorik använder också
Supabase. Ingen egen server behöver byggas eller drivas av projektägaren.

## Version 4.2 – återanslutning och autosparad matchhistorik

Version 4.2 bygger vidare på funktionerna i v4.1 och lägger till ett separat `flashcards-v42-resume.js`.

- **Smartare övning:** schemalagd repetition, dagens utmaning, nivå/kunskapsöversikt,
  märken, mörkt/ljust tema och ljudreglage.
- **Egna frågeset:** AI kan skapa skrivfrågor, flervalsfrågor och sant/falskt från
  anteckningar. Frågor kan exporteras och importeras som JSON.
- **AI-förklaring:** efter rättning kan eleven be om en stegvis förklaring.
- **Lagspelet:** 2v2, 4v4, 8v8 och 12v12. Varje lag har en gemensam svarsruta.
  Medlemmarna kan redigera den, och varje lagmedlem måste godkänna den aktuella
  versionen innan den låses. En ändring nollställer tidigare godkännanden.
- **Åskådarläge:** en separat observatörsingång med spelkod och observatörsnamn.
  Åskådare räknas inte som spelare och kan se svar som skrivs i realtid.
- **Matchhistorik:** historiken sparas lokalt och kan publiceras anonymt med
  frågor, svar, poäng och AI-feedback. Publicering kräver samtycke från värden
  och alla spelare samt att värden är inloggad på ett konto.
- **Återanslutning för spelare:** varje spelare får en personlig återanslutningstoken som sparas lokalt i samma webbläsare. Om fliken eller hela webbläsaren stängs kan spelaren öppna Plugga igen, välja **Gå med i spel** och trycka på **Återanslut till matchen**. Den senaste oskickade svarstexten sparas också lokalt och kan återställas.
- **Längre reservplats:** en frånkopplad spelare behåller sin plats i lobbyn i upp till 10 minuter. Under en pågående match ligger spelarens plats kvar tills matchen avslutas, så spelaren kan återkomma senare.
- **Historik autosparas:** värdens webbläsare uppdaterar sin lokala matchhistorik när rundor, utkast och svar ändras. Historiken innehåller färdiga rundor och den senast sparade pågående rundan. Samma match uppdateras i historiken i stället för att skapa dubbletter.
- **Versionsmärke:** `Plugga v4.2` visas i nedre hörnet.

### Aktivera offentlig matchhistorik

1. Öppna Supabase Dashboard för projektet och välj **SQL Editor**.
2. Kör filen `supabase/v4.1-match-history.sql`.
3. Värden måste vara inloggad under **Konto** innan matchen avslutas för att
   historiken ska kunna publiceras. Utan inloggning sparas den lokalt på värdens
   enhet.
4. Offentlig historik är frivillig: värden och varje spelare måste aktivt godkänna
   publiceringen i lobbyn. Det går att spela utan att publicera; då stannar historiken
   lokalt hos värden. Namn ersätts med deltagar- eller lagnamn och e-post, telefonnummer
   och länkar filtreras bort. Skriv ändå aldrig privata uppgifter i ett svar.


### Återanslutning och autosparning i v4.2

- Återanslutningstokenen sparas i spelarens `localStorage` i upp till 30 dagar. Den gäller i samma webbläsare och på samma enhet; privat läge, rensad webbplatsdata eller en annan enhet har inte den sparade tokenen.
- Spelaren kan rensa sin sparade session via **Glöm sparad match** på sidan **Gå med i spel**.
- Värdens webbläsare är fortfarande matchens auktoritet. Värden måste ha matchen öppen; om värdens flik stängs försvinner den aktiva matchen.
- Autosparad matchhistorik lagras lokalt i IndexedDB på värdens enhet. De 25 senaste matcherna speglas också i localStorage som reserv. Det är inte en molnbackup. Offentlig Supabase-publicering är fortfarande separat och kräver samtycke från alla deltagare.
- Det behövs ingen ny SQL-migration för v4.2-återanslutning eller lokal autosparning. `supabase/v4.1-match-history.sql` behövs fortfarande bara för offentlig matchhistorik.

### Multiplayer – viktiga begränsningar

- PeerJS är förstahandsanslutning och Supabase Realtime reserv. Båda kräver nät.
  Värdens webbläsare är fortfarande matchens auktoritet och måste vara öppen.
  Om värdens enhet eller flik stängs kan matchen inte fortsätta av sig själv.
- Lagspelet kräver exakt antal spelare, inklusive värden: 4 för 2v2, 8 för 4v4,
  16 för 8v8 och 24 för 12v12. Solo är fortfarande det vanliga individuella läget.
  Lagets text synkas medan man skriver; om flera personer skriver på exakt samma
  ställe samtidigt gäller den senaste synkade ändringen, inte teckenvis konfliktlösning.
- Markeringen **Turneringsmatch** sparas i historiken. Den här versionen har
  ännu inte ett automatiskt turneringsträd med grupper, semifinaler och final.
- Åskådarläget är en separat roll, inte en separat e-post-/lösenordskontotyp.
  Det använder en egen inloggningsvy med spelkod och observatörsnamn. Värden måste
  aktivt slå på åskådare i lobbyn innan någon kan titta.
- Matchhistorik är offentlig när den publiceras. Publicera bara när alla spelare
  förstår detta och har samtyckt. Anonymisering kan inte garantera att fritext
  aldrig innehåller ett personnamn eller annan identifierande detalj.
- v4.2-ändringarna har inte testats i en riktig match med flera enheter. Kör först en liten privat match innan en större tävling.


## Version 4.3 – flera oberoende AI-domare i Tävla

v4.3 lägger till en valfri domarpanel under **Plugga → AI**. Den vanliga AI-inställningen är fortfarande huvuddomare. Värden kan lägga till upp till två extra domare med varsin leverantör, API-nyckel och valfri modell.

- Varje domare får samma fråga, facit och anonymiserade svar och bedömer oberoende av de andra.
- Poängen sammanvägs med medianen, så en enskild avvikande bedömning får mindre genomslag.
- Om domarnas poäng skiljer minst 20 poäng på något svar görs ett extra överdomaranrop som granskar svaren och de oberoende bedömningarna.
- Om en extra domare misslyckas används de domare som svarade. Om ingen domare kan rätta visas det befintliga försöks-igen-flödet.
- Resultatvyn visar hur många domare som svarade, om de var oense och om överdomaren användes.
- Om inga extra domare är konfigurerade används den vanliga rättningen.

Extra domarnycklar kan sparas i webbläsaren om man inte använder kontots nyckelvalv. Med nyckelvalvet (se nedan) hämtas domarnycklar från det inloggade kontot och används bara av värdens webbläsare. De skickas aldrig till spelarna eller matchhistoriken. SambaNova går via en egen Supabase Edge Function. Använd bara API-nycklar du har tillåtelse att använda och kontrollera leverantörens eventuella kostnader och gränser.

### Aktivera SambaNova-proxyn

SambaNova-proxyn publiceras som en Supabase Edge Function. Repot innehåller arbetsflödet
`.github/workflows/deploy-sambanova.yml`, som publicerar funktionen automatiskt när
proxykoden ändras och kan även köras manuellt.

För att aktivera publiceringen en gång:

1. Skapa en Supabase Personal Access Token för projektet.
2. Öppna GitHub-repot och gå till **Settings → Secrets and variables → Actions**.
3. Skapa en repository secret med namnet `SUPABASE_ACCESS_TOKEN` och klistra in tokenvärdet.
4. Öppna fliken **Actions**, välj **Deploy SambaNova proxy** och kör **Run workflow**.

Projekt-ID:t är redan angivet i arbetsflödet. Tokenen används bara av GitHub Actions
vid publicering; den läggs inte i webbappen. SambaNova-nyckeln ska fortfarande anges
i appens AI-inställningar och skickas vidare av proxyn utan att sparas på servern.
Om Actions visar att publiceringen hoppades över saknas `SUPABASE_ACCESS_TOKEN`.

Du kan också publicera manuellt från repots rotmapp med Supabase CLI:
```sh
npx supabase login
npx supabase functions deploy sambanova-proxy --project-ref cicxvhjydsmgnysbkjlu --no-verify-jwt
```

**Viktigt:** AI-domare kan fortfarande göra misstag. Flera modeller är inte en garanti för korrekthet, särskilt om de bygger på liknande modeller eller samma felaktiga antaganden. Värden bör kunna granska resultat och använda överklagandefunktionen där den finns.

## Vad som finns i appen

- **Öva** — 164 frågor i 19 områden. Den frågar oftare om det du är osäker på.
- **Statistik** — hur stor del av materialet du kan, per område.
- **Register** — de frågor du svarat fel på, samlade för repetition.
- **AI** — vilken tjänst och nyckel som används.
- **Konto** (valfritt) — spara progressen i molnet och använd den på flera enheter. Se *Konton och molnprogress* längst ner.

Områdena är Jordbruksrevolutionen, Högkulturer, Historiska begrepp, Antikens
världar, Sumererna, Babylonien och Assyrien, Fenicierna, Judarna, Egypten och
Faraoner, samt (geografi) Jordens inre, Jordens plattor, Vulkaner, Jordbävningar, Bergarter, Yttre krafter och vittring, Vatten och hav, Vind, ras och skred och Inlandsisen och människan.

### Välj ämnen

Första gången sidan öppnas får man kryssa i vilka områden övningen ska hämta
frågor ur. Listan är numrerad och sorterad **svagast först**, så numret är
samtidigt rekommendationen: nummer 1 är det du kan sämst, och de tre svagaste
märks *rekommenderas*. Varje rad visar hur många frågor området har och hur
stor del du kan. Har man inte svarat på något ännu står listan i bokstavsordning
och ingenting rekommenderas — det finns inget att gå på då.

Knapparna **Alla ämnen** och **De tre svagaste** fyller i åt en. Valet sparas i
webbläsaren, och går att ändra när som helst genom att trycka på områdesnamnet
ovanför frågan (*Egypten · byt*).

Rättningen blir strängare ju bättre du kan en fråga (fem nivåer), och från
nivå 2 formuleras frågan om så att man inte kan lära sig facit utantill.
Allt du gjort sparas i din egen webbläsare — inget skickas till någon server
utom själva AI-tjänsten (och, om du själv väljer att logga in, din progress till ditt konto i molnet).

### Två namn på samma sak

Rättaren får uttryckligen veta att samma sak kan heta olika saker: Huang He och
Gula floden är en och samma flod, Ra och Re samma gud, Mesopotamien och
Tvåflodslandet samma område. Den kräver aldrig båda namnen, och räknar inte ett
alternativnamn som en egen post i en uppräkning. Ungefärliga årtal räcker, och
svenska eller engelska namn duger lika bra.

### Öppna frågor

Vissa frågor ber om exempel — *"Nämn två berömda egyptiska byggnader"*, *"Vad är
ett imperium? Ge exempel."* Där är facit bara ett par av många möjliga svar, och
Abu Simbel är ett lika riktigt svar som Karnak. Sådana kort märks med `oppen:1`
i `CARDS`, och då får rättaren veta att vilka sakligt korrekta exempel som helst
duger, att inget ska anges som saknat, och att detta går före strängheten på
höga nivåer. Är rättaren osäker på om ett exempel utanför facit stämmer ska den
eskalera till den starkare modellen istället för att chansa.

För bestämda frågor — vilka floder, vilket årtal, vad ett ord betyder — gäller
fortfarande att facit är svaret och ska täckas.

### Överklaga

Blev rättningen ändå fel finns knappen **Överklaga rättningen** under varje svar
som inte blev helt rätt. Man skriver en kort motivering, och då prövas fallet av
den kraftfullaste modell tjänsten har — `starkast` i `PROV`, till exempel
gpt-oss-120b hos Groq eller Gemini 2.5 Pro. Överdomaren ser frågan, facit,
elevens svar, den första rättningens dom och elevens argument, och avgör sakligt.
Den är instruerad att ge eleven rätt bara när argumentet faktiskt stämmer, inte
för att det är välformulerat.

Bifalls överklagandet räknas statistiken om från hur den såg ut *före*
rättningen, så att ett felaktigt minus inte blir kvar. Avslås den står den
första domen fast. En rättning kan överklagas en gång.

## Nycklar

Appen kan hämta sin nyckel på två sätt, och båda fungerar samtidigt.

### 1. Delade nycklar (`keys.json`)

Sidan hämtar en lista med delade nycklar ur filen **`keys.json`**, som ligger
bredvid `index.html`. Alla som öppnar sidan får samma lista, så ingen behöver
skaffa något eget för att komma igång.

```json
{
  "nycklar": [
    { "namn": "Skolans Groq-nyckel", "prov": "groq", "key": "gsk_..." },
    { "namn": "Ellens Gemini-nyckel", "prov": "gemini", "key": "AIza..." }
  ]
}
```

`namn` är etiketten som visas i listan, `prov` är tjänsten (`groq`, `gemini`,
`kimi`, `anthropic`, `openai`, `mistral`, `openrouter`, `hf`) och `key` är
nyckeln. `model` och `model2` är valfria — utan dem används tjänstens
standardmodeller.

**Så lägger man till en nyckel:** under fliken **AI** finns *Lägg till en nyckel
som alla får*. Fyll i namn, tjänst och nyckel, tryck **Kopiera rad** och sedan
**Öppna keys.json** — GitHubs redigerare öppnas, klistra in raden bland de andra
och spara. Nyckeln är delad för alla nästa gång sidan laddas. Det går lika bra
att redigera `keys.json` direkt.

Vill man hellre lägga nycklarna i `index.html` finns arrayen `SHARED_KEYS` högst
upp i skriptet. Den slås ihop med listan från `keys.json`.

#### Hur sidan väljer nyckel

- Nycklarna provas uppifrån och ner. Blir en nyckel **avvisad** (fel nyckel,
  slut på krediter, modellen finns inte) hoppar sidan direkt vidare till nästa
  och gör om anropet — eleven märker ingenting.
- Den nyckel som svarar blir **standard**: nästa fråga, och nästa besök, börjar
  där. Det syns som *Används nu* i listan.
- En nyckel som bara är **överbelastad** (för många frågor på kort tid) döms inte
  ut. Den hoppas över i fem minuter och provas sedan igen.
- Är alla nycklar utdömda provar sidan hela listan igen istället för att ge upp,
  så en nyckel som börjar fungera igen fångas upp av sig själv.
- **Testa alla** under fliken AI pingar varje nyckel och visar vilka som lever.
- Minnet av vilka nycklar som slutat fungera är per webbläsare. Utan en server
  kan en elevs resultat inte nå de andra — var och en upptäcker en död nyckel
  första gången den används, och hoppar sedan över den.

> **Läs det här först.** `keys.json` är publik. Nycklarna där går att läsa av
> vem som helst som besöker sidan, och att använda till annat. Lägg **bara** in
> gratisnycklar utan betalkort — en Groq-nyckel från
> [console.groq.com](https://console.groq.com) eller en Gemini-nyckel från
> [aistudio.google.com](https://aistudio.google.com) kräver bara ett konto.
> Lägg **aldrig** in en nyckel som är kopplad till fakturering (OpenAI,
> Anthropic, Kimi) — då kan någon annan handla för dina pengar. Sidan hindrar
> det inte, men den varnar rött både i listan och när man lägger till.

### 2. Egen nyckel

Under fliken **AI** kan vem som helst välja *Egen nyckel* och klistra in sin
egen, för Groq, Gemini, OpenAI, Anthropic, Mistral, OpenRouter, Hugging Face
eller en modell man kör själv (Ollama, LM Studio).

- Nyckeln sparas i webbläsarens `localStorage` och finns kvar nästa gång man
  öppnar sidan — man behöver bara lägga in den en gång, per enhet.
- Den sparas så fort man lämnar fältet, även om man glömmer trycka **Spara**.
- Varje tjänst har sin egen sparade nyckel, så man kan byta fram och tillbaka.
- Under **Sparade nycklar** syns vilka som ligger sparade (maskerade) och när,
  med en **Ta bort**-knapp för varje.
- Nyckeln lämnar aldrig webbläsaren annat än till den tjänst man valt.


### API-nycklar kopplade till kontot (krypterat nyckelvalv)

Under **Plugga → AI → API-nycklar på kontot** kan du spara upp till tre nycklar per leverantör och upp till två extra AI-domare. Den första nyckeln för en leverantör används först; om leverantören avvisar den eller kontot når en kvot provas nästa nyckel. Välj **Egen nyckel** under AI-inställningarna för att använda kontots huvudnyckel. Extra domare från kontot används i Tävla när du startar en match.

**Engångsinställning i Supabase-projektet** (cicxvhjydsmgnysbkjlu):

1. Kör först supabase/setup.sql om kontot/progressen inte redan är uppsatt. Kör sedan hela supabase/api-keys-vault.sql i Supabase SQL Editor.
2. Öppna Project Settings → Edge Functions → Secrets och lägg till FLASHCARDS_VAULT_KEY. Skapa ett separat slumpmässigt värde lokalt, till exempel med kommandot openssl rand -base64 48. Värdet måste vara minst 32 tecken. Spara det direkt i Supabase; lägg det aldrig i GitHub, webbappen eller en chatt.
3. GitHub Actions publicerar funktionen api-keys-vault automatiskt när dess kod ändras. Den använder projektets befintliga SUPABASE_ACCESS_TOKEN-secret.
4. Logga in på Plugga, byt till kontoprofilen under Profil, öppna Plugga → AI och tryck Hämta från konto / synka. Lägg sedan in nycklarna och spara.

**Säkerhetsmodell:** webbläsaren skickar nyckelvalvet till en Supabase Edge Function med den inloggade användarens session. Funktionen verifierar sessionen och krypterar hela valvet med AES-256-GCM innan det skrivs till databasen. Krypteringsnyckeln ligger bara som Supabase Function Secret. Databastabellen har RLS aktiverat utan klientpolicyer och klientrollerna har inga tabellrättigheter; endast Edge Functionens service-roll kan läsa eller skriva ciphertext. Funktionen dekrypterar bara efter att användarens session har verifierats. Nycklarna måste ändå skickas till respektive AI-leverantör när du använder tjänsten, och den som har tillgång till en inloggad webbläsare kan använda nycklarna där. Radera nycklar du inte längre använder och skydda kontot.

Om FLASHCARDS_VAULT_KEY saknas eller byts ut går det inte att läsa redan sparade nycklar. Behåll samma hemliga värde säkert och skapa en säkerhetskopia utanför repot.

### När en nyckel inte fungerar

- Felmeddelandena säger vad som faktiskt är fel: nyckeln godtogs inte, för
  många frågor på kort tid, slut på krediter, modellen finns inte, eller att
  tjänsten är nere.
- En nyckel som avvisas flaggas, och en ruta på **Öva**-fliken talar om det
  istället för att rättningen bara tystnar.
- Finns delade nycklar tar de över automatiskt när elevens egen nyckel inte
  godtas, så pluggandet aldrig stannar. Rättningen märks då med
  *"rättad med den delade nyckeln"*.
- **Testa**-knappen under fliken AI gör ett riktigt anrop och rapporterar
  utfallet. **Visa logg** visar de senaste anropen om något krånglar.

## Publicera sidan

Den ligger på GitHub Pages:

1. **Settings → Pages**
2. **Source:** Deploy from a branch
3. Branch: `claude/website-launch-setup-u4g39j`, mapp `/ (root)` → **Save**

Sidan är uppe efter någon minut. Varje push till grenen uppdaterar den.

## Ändra frågorna

Frågorna ligger i `CARDS` i `index.html`, en rad per fråga:

```js
{id:1,k:"Jordbruksrevolutionen",q:"Vad levde människan av …?",a:"Hon var jägare och samlare. …"}
```

`k` är områdesnamnet som visas i statistiken, `q` frågan och `a` facit som
AI:n rättar mot. Lägg till, ta bort eller skriv om fritt — `id` ska vara unikt.

## Köra lokalt

```
python3 -m http.server 8000
```

och öppna http://localhost:8000. (Att dubbelklicka på filen fungerar inte:
webbläsaren blockerar anrop till AI-tjänster från `file://`.)

## Struktur och Språk-läge

- **Plugga**: frågorna är ordnade som ämne → kategori → område (se `STRUKTUR` i `index.html`).
  Nya frågor läggs i `CARDS`, och nya områden läggs in under rätt kategori i `STRUKTUR`.
- **Språk → Glosor**: tyska glosor från tyskboken, utan AI. De ligger i `GLOSOR` som rader
  `svenska # tyska` (alternativ skiljs med `;`). Substantiv skrivs med artikel (`der Zug`).
- **Nära-svar** (kan stängas av): är en bokstav fel, eller saknas stor bokstav eller artikel,
  får man veta att man är nära och prova igen.

## Tävla, profiler och säkerhet

**Tävla.** Värdens webbläsare är servern. Spelarna ansluter direkt till värden med en femtecknad kod (WebRTC via
PeerJS, som ligger i `peerjs.min.js` i repot så att inget skript laddas från tredje part). Värden väljer tid per
runda, antal rundor, högsta antal spelare och vilka kategorier frågorna hämtas från. Alla svar rättas i en enda
faktagranskning med den starkaste modellen (1–100 poäng) med **värdens egen AI-nyckel**. Webbsökning används om
leverantören stöder det (Groq, OpenRouter, Anthropic), annars rättas det utan sökning och resultatet visar det.

**Profiler.** Varje profil har egen progress i webbläsaren. "Min profil" använder samma lagring som tidigare, så
befintlig progress ligger kvar. Progress kan sparas som JSON-fil och laddas in som en ny profil (skriver aldrig
över något).

**Säkerhet.** AI-nycklar sparas bara i värdens webbläsare och skickas aldrig till spelarna. Namn och svar rensas och
visas som ren text. Meddelanden begränsas i storlek, typ och antal (ett svar per spelare och runda). Svaren
behandlas som data i prompten, så uppmaningar i ett svar ger 1 poäng. Spelare kan bara gå med innan spelet startar,
och värden kan ta bort spelare.

## Konton och molnprogress (steg 1)

Ett konto är **valfritt** och ersätter inte något: appen fungerar precis som förut utan inloggning. Med ett konto
sparas progressen också i molnet (Supabase), så att man kan fortsätta på en annan enhet. Allt ligger i `konto.js`
(en egen liten klient, ingen extern kod) och `supabase/setup.sql`. Saknas `konto.js` fungerar appen ändå.

**Så fungerar det**
- Varje konto får en egen lokal profil, `u` + 10 tecken. **Min profil rörs aldrig av sig själv.** Gammal progress
  flyttas in med knappen *Flytta in progress från Min profil* (den slår ihop, den skriver inte över).
- Synken sker några sekunder efter varje ändring, och när sidan öppnas. Den slår ihop **per fråga** med hjälp av tre
  lägen: den här enheten, molnet och senast synkade läget. Är bara en sida ändrad vinner den. Har båda ändrat samma
  fråga behålls den där du övat mest (`ratt + fel`). Rätta svar går alltså aldrig förlorade, och en nollställning
  (som tvingar molnet) och en överklagan som sänker en nivå fungerar också.
- Skrivningen till molnet är villkorad på radens `updated_at`. Har en annan enhet hunnit ändra emellan görs en ny runda.
- Allt som kommer från molnet rensas innan det används: bara frågenummer som siffror, heltal inom gränser, korta
  texter, inga okända fält. Tomma poster (0/0/0) räknas som "ingen post".
- Utloggning sparar först och tar sedan bort kontots lokala kopia, så att inget ligger kvar på en delad dator.
  Kan inte molnet nås frågar appen innan den loggar ut.
- Radera konto tar bort e-post, inloggning och molnprogress för gott (`delete_my_account()` i databasen).

**Det här behöver göras en gång i Supabase** (Dashboard för projektet `cicxvhjydsmgnysbkjlu`)
1. **SQL Editor** → klistra in hela `supabase/setup.sql` → *Run*. Det går bra att köra igen.
2. **Authentication → URL Configuration**: *Site URL* = `https://aldur13.github.io/plugga` och samma adress under
   *Redirect URLs*.
3. **Authentication → Sign In / Providers → Email**: *Minimum password length* = 10.
4. **Bekräfta e-post och mejlutskick, läs det här innan du bjuder in vänner:** Supabases inbyggda mejltjänst är bara
   till för test. Den skickar **bara till adresser som tillhör projektets organisation** och har en mycket låg gräns
   per timme. Vänner som skapar konto får alltså inget bekräftelsemejl, och inte heller något mejl för glömt
   lösenord. Det går att lösa med egen SMTP (Authentication → Emails → SMTP Settings, till exempel Brevo eller
   Resend, som har gratisnivåer). Lägg **inte** till vänner som medlemmar i organisationen för att komma runt det:
   medlemmar kommer åt hela projektet, inklusive databasen. Att stänga av *Confirm email* gör att inget mejl behövs
   för att skapa konto, men då bekräftas aldrig att adressen är äkta, och glömt lösenord fungerar fortfarande inte.

**Säkerhet och integritet**
- Nyckeln i `konto.js` är Supabase **publishable key**. Den är gjord för att ligga öppen i webbläsaren. Det som skyddar
  datan är radnivåsäkerheten (RLS) i `setup.sql`: bara den egna raden går att läsa och skriva, och den som inte är
  inloggad (`anon`) har inga rättigheter alls. Secret-nyckeln, `service_role` och databaslösenordet ska **aldrig**
  in i koden eller i en chatt.
- Inloggningsuppgifterna (en session) ligger i webbläsarens `localStorage`, som all annan progress. All text från
  molnet och från konton visas som ren text.
- Appen sparar e-postadresser (även vänners). En vuxen bör titta över Supabase-projektet och hur adresserna hanteras.
- GitHub-tokens som klistrats in i chattar ska raderas på github.com/settings/tokens. Nästa push kräver en ny
  *fine-grained* token: bara repot `Plugga`, *Contents: read and write*, giltig en dag.

**Senare steg:** uppladdning av frågepaket som JSON (med validering och privata paket), därefter AI-anrop via en
serverfunktion och Supabase Realtime för Tävla.

## Tävla: reservanslutning

Tävla försöker först ansluta spelare direkt med PeerJS/WebRTC. Värden öppnar
samtidigt en Supabase Realtime-kanal för samma femteckenskod. Om en spelares
PeerJS-anslutning misslyckas efter flera försök växlar klienten automatiskt
till Realtime-kanalen. Realtime använder samma spelmeddelanden och värden
fortsätter att hantera svar och poäng. Supabase-konfigurationen återanvänds
från `konto.js`; ingen extra API-nyckel behövs.

Det här är en kostnadsfri reservväg inom Supabases gratiskvot, inte en garanti
om obegränsad gratis drift. Supabase-projektets Realtime-kvoter och eventuella
pausregler gäller. SDK:n laddas från jsDelivr, så reservvägen kräver att nätet
tillåter den domänen.

**TURN och databas-polling är inte aktiverade.** En tillförlitlig TURN-reläserver
kräver en egen eller extern relätjänst; det finns ingen stabil, officiell och
obegränsad gratis TURN-server att förlita sig på. Databas-polling kräver en
serverdel med säkra behörighetsregler och ska inte byggas genom att exponera
alla spelares svar i en öppet skrivbar tabell. Om Realtime inte fungerar visas
ett anslutningsfel i stället för att låtsas att en pollingreserv finns.


### Tävla: avgränsning för poäng och lag

Tävla behåller rundpoäng, matchresultat och tillfälliga lag i den enskilda matchen. Det finns ingen separat långsiktig ranking: inga Elo- eller spelarbetyg, divisioner, placeringsmatcher, globala topplistor, säsonger eller permanenta lagrankningar.

## v5.7 — Språk, uttal och språkdueller

Öppna huvudfliken **Språk** i Plugga. Där finns nu knapparna **Skapa språklista** och **Importera TXT / JSON** direkt på startsidan. Egna listor kan innehålla upp till 200 ord vardera.

TXT-format (en rad per ordpar):

```text
Language 1#Language 2
apa#Affe
hund#Hund
katt#Katze
```

JSON-format:

```json
{
  "name": "Tyska",
  "language1": "Svenska",
  "language2": "Tyska",
  "words": [
    { "a": "apa", "b": "Affe" },
    { "a": "hund", "b": "Hund" }
  ]
}
```

Varje egen lista har skrivövning, Gissa ordet, Memory, Ord-race, Uttalsträning, AI-lärare och Språkduell. AI-läraren använder den AI-leverantör och nyckel som redan konfigurerats under Plugga → AI. Uttalsträning använder webbläsarens Speech Recognition när den finns; poängen är en textmatchning av transkriptionen, inte en fonetisk analys. Mikrofonen kräver webbläsarbehörighet och taligenkänningen kan använda webbläsarens externa taligenkänningstjänst.

Språkduell använder projektets befintliga Supabase Realtime-konfiguration. Värden måste hålla sidan öppen, och alla spelare behöver internetanslutning. Den som skapar rummet väljer ordlistan och kontrollerar rättningen. Det är en lättviktig live-match, inte ett permanent matcharkiv.

Egna språklistor och träningsresultat sparas lokalt. För synk mellan enheter behöver eleven logga in på samma Plugga-konto på varje enhet. v5.7 lägger till `sprak-v57-decks` och `sprak-v57-progress` i den befintliga JSON-baserade `progress`-synken; ingen ny SQL-tabell behövs. Använd v5.8 på alla enheter för att undvika att äldre klienter skriver bort de nya fälten.

Geografi: kartan visas först efter att ett quiz eller en multiplayer-match startat. **Ändra inställningar** återgår till startläget och döljer kartan igen.
