const ALIEXPRESS_HOST = /(^|\.)(alicdn\.com|aliexpress-media\.com|aliexpress\.com|aliexpress\.us)$/i;

function hosts(raw) {
  const url = new URL(raw);
  const nested = [...url.searchParams.values()].filter((v) => /^(https?:)?\/\//i.test(v)).flatMap((v) => hosts(v.startsWith('//') ? `https:${v}` : v));
  return [url.hostname, ...nested];
}

/** Throws unless `raw` is a web address of an image that does not come from AliExpress. */
export function assertAiImageAllowed(raw) {
  let found;
  try {
    found = hosts(String(raw).startsWith('//') ? `https:${raw}` : raw);
  } catch {
    throw new Error(`AI image refused: "${raw}" is not a web address, so its source is unknown`);
  }
  const ali = found.find((h) => ALIEXPRESS_HOST.test(h));
  if (ali) throw new Error(`AI image refused: ${ali} is an AliExpress product photo. Use it unmodified in a slideshow or card, never as input to a video or image model`);
}
