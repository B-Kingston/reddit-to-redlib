/*
 * Public Redlib instances, synced from:
 * https://github.com/redlib-org/redlib-instances/blob/main/instances.md
 * Last synced: 2026-12-27
 *
 * Only WWW instances are listed. The list's Tor (.onion) instance is omitted
 * because a normal browser cannot reach it without a Tor proxy.
 */
globalThis.REDLIB_INSTANCES = Object.freeze([
  Object.freeze({
    host: "redlib.catsarch.com",
    country: "US",
    countryName: "United States",
    version: "v0.69.0",
    badges: Object.freeze([]),
  }),
  Object.freeze({
    host: "redlib.cow.rip",
    country: "IN",
    countryName: "India",
    version: "v0.69.0",
    badges: Object.freeze(["Cloudflare"]),
  }),
  Object.freeze({
    host: "redlib.nadeko.net",
    country: "CL",
    countryName: "Chile",
    version: "v0.40.0",
    badges: Object.freeze([]),
  }),
  Object.freeze({
    host: "redlib.privadency.com",
    country: "DE",
    countryName: "Germany",
    version: "v0.40.0",
    badges: Object.freeze([]),
  }),
  Object.freeze({
    host: "redlib.hbubli.cc",
    country: "DE",
    countryName: "Germany",
    version: "v0.36.0",
    badges: Object.freeze([]),
  }),
  Object.freeze({
    host: "redlib.utilibre.org",
    country: "DE",
    countryName: "Germany",
    version: "v0.36.0",
    badges: Object.freeze(["Cloudflare", "Anubis"]),
  }),
]);

globalThis.REDLIB_DEFAULT_HOST = "redlib.catsarch.com";
