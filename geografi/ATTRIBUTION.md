# Attribution and external services

- **OpenStreetMap contributors** — map tiles are served from `tile.openstreetmap.org`. Visible attribution is included in the map. Follow the tile usage policy: https://operations.osmfoundation.org/policies/tiles/.
- **Natural Earth / world-atlas** — country boundary data is loaded from `world-atlas` TopoJSON: https://github.com/topojson/world-atlas. Natural Earth map data is public domain; the world-atlas project documents its package license in its repository.
- **Leaflet** — interactive map library, https://leafletjs.com/.
- **PeerJS** — WebRTC connection/signalling client, https://peerjs.com/.

The city and region reference coordinates in `assets/geo-data.js` are included as approximate educational data points.

## Medföljande bibliotek (mappen `vendor/`)

- Leaflet 1.9.4 – BSD-2-Clause (`LICENSE-leaflet.txt`)
- PeerJS 1.5.5 – MIT (`LICENSE-peerjs.txt`)
- topojson-client 3.1.0 – ISC
- world-atlas 2.0.2 (`countries-50m.json`, Natural Earth) – ISC / public domain (`LICENSE-world-atlas.txt`)
- Bakgrundskartan hämtas från OpenStreetMap och kräver synlig attribution: © OpenStreetMap-bidragsgivare.
