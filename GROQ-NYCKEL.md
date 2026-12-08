# Skaffa en gratis Groq-nyckel

Flashcards använder en AI för att rätta dina svar. Groq är gratis, snabb och kräver inget betalkort. Du behöver bara en e-postadress (eller ett Google- eller GitHub-konto).

## Skapa nyckeln

1. Gå till **https://console.groq.com** och skapa ett konto (e-post, Google eller GitHub).
2. Öppna **API Keys** i menyn till vänster, eller gå direkt till **https://console.groq.com/keys**.
3. Klicka på **Create API Key**.
4. Skriv ett namn som du känner igen, till exempel `Flashcards`, och bekräfta.
5. **Kopiera nyckeln direkt.** Den börjar med `gsk_` och visas bara en gång. Stänger du rutan utan att kopiera den måste du ta bort nyckeln och skapa en ny.

## Lägg in nyckeln i Flashcards

1. Öppna Flashcards och gå till **Plugga → AI**.
2. Välj **Groq — gratis** under *Tjänst* (det är förvalt).
3. Klistra in nyckeln i rutan **API-nyckel**.
4. Tryck **Testa**. Fungerar det visas ett grönt meddelande.
5. Tryck **Spara**. Nyckeln ligger kvar i den här webbläsaren nästa gång du kommer tillbaka.

Nu kan du rätta svar i Plugga, och du kan vara värd i **Tävla** (värden rättar med sin egen nyckel).

## Bra att veta

- **Dela aldrig nyckeln** med någon, och lägg den aldrig i `keys.json` på GitHub om repot är offentligt. Alla som öppnar sidan kan läsa den filen.
- Nyckeln sparas bara i din webbläsare och skickas bara till Groq.
- Den gratis nivån har gränser för hur många förfrågningar du kan göra per minut och dag. Blir sidan långsam eller svarar med ett gränsfel, vänta en stund och försök igen.
- Har du råkat visa nyckeln för någon? Gå till https://console.groq.com/keys, ta bort den och skapa en ny.
- Groq byter ibland vilka modeller som finns. Om rättningen slutar fungera efter en tid, välj en annan modell i listan under *Snabb modell* i fliken AI.
