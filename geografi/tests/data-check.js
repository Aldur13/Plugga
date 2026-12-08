const assert = require('node:assert/strict');
global.window = global;
require('../assets/geo-data.js');
const data = global.GEO_DATA;
assert(data.countries.length >= 100, 'Expected 100+ countries');
assert(data.cities.length >= 150, 'Expected 150+ capital/city locations');
assert(data.regions.length >= 90, 'Expected 90+ regions');
for (const [label, rows] of Object.entries({countries:data.countries,cities:data.cities,regions:data.regions})) {
  const ids = new Set();
  for (const row of rows) {
    assert(row.id && !ids.has(row.id), `${label}: missing or duplicate id`);
    ids.add(row.id);
    assert(row.name, `${label}: missing name`);
    assert(Number.isFinite(row.lat) && Math.abs(row.lat) <= 90, `${label}: invalid latitude for ${row.name}`);
    assert(Number.isFinite(row.lon) && Math.abs(row.lon) <= 180, `${label}: invalid longitude for ${row.name}`);
    assert(row.scope && data.scopes[row.scope], `${label}: unsupported scope for ${row.name}`);
  }
}
assert.equal(data.regions.filter(row => row.country === 'Sverige').length, 21, 'Expected all 21 Swedish counties');
assert.equal(data.regions.filter(row => row.country === 'USA').length, 50, 'Expected all 50 US states');
console.log(`OK: ${data.countries.length} countries, ${data.cities.length} city/capital points, ${data.regions.length} region points.`);
