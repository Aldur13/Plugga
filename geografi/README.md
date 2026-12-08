# Plugga – Geografi (inbyggd i Plugga)

Geografiappen ligger i mappen `geografi/` och visas i Plugga under fliken **Geografi** (i en ram). Den kan också öppnas direkt på `/geografi/`.

- **Spellägen:** länder, huvudstäder, städer och regioner. Avståndspoäng 1–1 000: `round(1000 × e^(-km / 700))`.
- **Multiplayer:** värd skapar ett rum med sex tecken, andra går med via koden (PeerJS, med TURN-servrar för svåra nätverk).
- **Felsökning:** knappen **🐞 Logg** nere till vänster visar en detaljerad logg över anslutningen. Tryck *Kopiera* och skicka loggen vid problem.
- **Utan externa bibliotek:** Leaflet, TopoJSON, PeerJS och landgränserna (`vendor/`) ligger i repot. Bara bakgrundskartan (OpenStreetMap) hämtas utifrån.

Regionlägets koordinater är ungefärliga och ska inte användas för navigering. Se `ATTRIBUTION.md` för källor och licenser.
