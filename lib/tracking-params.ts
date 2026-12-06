const TRACKING = /^(utm_\w+|gclid|gbraid|wbraid|gad_source|fbclid|msclkid|srsltid|mc_cid|mc_eid)$/;

/** Removes ad and campaign tags from the URL in place; true when something was removed. */
export function stripTrackingParams(url: URL): boolean {
  const tagged = [...url.searchParams.keys()].filter((k) => TRACKING.test(k));
  for (const k of tagged) url.searchParams.delete(k);
  return tagged.length > 0;
}
