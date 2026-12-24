# Plugga – Geografi

Geography is a static sub-application in `geografi/`. It is exposed both from the Plugga navigation and directly at `https://aldur13.github.io/Plugga/geografi/`.

## Features

- **Quiz modes:** countries, capitals, cities and regions.
- **Map data:** Leaflet and TopoJSON are bundled locally. Country polygons are read from `vendor/countries-50m.json`; the map intentionally has no labelled tile layer so it cannot reveal city/capital answers.
- **Scoring:** distance-based scoring from 1 to 1,000 points: `round(1000 × e^(-km / 700))`. Exact country selections can earn 1,000 points.
- **Solo modes:** Standard, Survival, Endless and Timed, with the time and life rules implemented in `assets/app.js`.
- **Multiplayer:** a host creates a six-character room code. The geography multiplayer adapter is `assets/rum-net.js`, which uses Supabase Realtime Broadcast and Presence; it does not use PeerJS. Geography lobby admission is capped at 30 participants including the host.
- **Diagnostics:** the in-app log shows connection events and can copy a diagnostic report.

## Runtime dependencies and limitations

Leaflet, TopoJSON and the country topology are committed under `vendor/`. The Supabase JavaScript client is loaded from jsDelivr, with an unpkg fallback. Multiplayer needs network access and a reachable Supabase Realtime service. A blocked or unavailable CDN/Supabase service means multiplayer cannot connect; map and solo behavior do not require a multiplayer room.

The host browser remains authoritative and must stay open. This is not a server-authoritative game service: room messages use the public client key and client-side scoring. Do not treat client messages or scores as tamper-proof, and do not use this transport for sensitive data. The 30-participant limit is enforced by the host UI/code; it is not a verified capacity guarantee. Live performance at 30 players and five simultaneous rooms has not been load-tested.

Geography multiplayer has no durable room service or host migration. The Realtime client now waits up to 30 seconds for Supabase's automatic channel reconnect before ending a room, and a guest that reconnects resends its join message so the host can restore that player's live connection. A long outage, disabled Realtime service, invalid project configuration or blocked WebSocket connection still prevents multiplayer from working.

Region coordinates are approximate and must not be used for navigation. See `ATTRIBUTION.md` for data and library licenses.
