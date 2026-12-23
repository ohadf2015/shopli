// EEA, UK and Switzerland: Google tags get no storage there until a visitor agrees, and nothing asks yet.
export const CONSENT_REGIONS = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU',
  'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH',
  // EU territory that geolocation reports under its own code.
  'AX', 'GF', 'GP', 'MF', 'MQ', 'RE', 'YT',
];

export const CONSENT_DEFAULT_SCRIPT = `gtag('consent', 'default', ${JSON.stringify({
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  analytics_storage: 'denied',
  region: CONSENT_REGIONS,
})});`;

/** Told to the browser by the middleware, so pages stay cached and no flag cookie is needed. */
export function consentTiming(country: string | null): string {
  return `consent;desc="${CONSENT_REGIONS.includes(country ?? '') ? 1 : 0}"`;
}

// Runs before the trackers. Sets window.__shopliNoStore and drops ids stored by earlier visits.
// The time zone stands in where a browser does not expose Server-Timing.
export const NO_STORE_SCRIPT = `(function(){try{
var n=performance.getEntriesByType('navigation')[0];
var t=n&&n.serverTiming&&n.serverTiming.filter(function(e){return e.name==='consent'})[0];
if(!(window.__shopliNoStore=t?t.description==='1':/^(Europe\\/|Atlantic\\/(Azores|Canary|Madeira|Reykjavik)|Asia\\/(Nicosia|Famagusta)|Africa\\/Ceuta|America\\/(Cayenne|Guadeloupe|Marigot|Martinique)|Indian\\/(Mayotte|Reunion)|Arctic\\/)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone)))return;
document.cookie.split('; ').forEach(function(c){var k=c.split('=')[0];if(!/^(ph_|gr_)/.test(k))return;
['','; Domain='+location.hostname.replace(/^www\\./,'')].forEach(function(d){document.cookie=k+'=; Max-Age=0; Path=/'+d;});});
Object.keys(localStorage).forEach(function(k){if(/^(ph_|__ph_|gr_)/.test(k))localStorage.removeItem(k);});
}catch(e){}})();`;
