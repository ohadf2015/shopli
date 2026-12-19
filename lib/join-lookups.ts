/** Ids one productdetail.get call takes; the answers match asking for each product alone. */
export const OFFERS_PER_CALL = 20;
const JOIN_MS = 15;

type Params = Record<string, string>;
type Call = (params: Params) => Promise<any>;

/** The part of a shared answer that one product's own call would have returned. */
export function answerFor(body: any, id: string): any {
  const [name, response] = Object.entries<any>(body ?? {}).find(([k]) => k.endsWith('_productdetail_get_response')) ?? [];
  const result = response?.resp_result?.result;
  if (!name || !result) return body;
  const product = [result.products?.product ?? result.ae_item_list ?? []].flat().filter((p: any) => String(p?.product_id) === id);
  return {
    ...body,
    [name]: { ...response, resp_result: { ...response.resp_result, result: { current_record_count: product.length, products: product.length ? { product } : {} } } },
  };
}

/**
 * AliExpress limits how often we call, not how many products a call names, so lookups for single
 * products that start within a few milliseconds of each other share one call.
 */
export function joinLookups(call: Call): Call {
  const open = new Map<string, { ids: Set<string>; send: () => void; body: Promise<any> }>();

  return async (params) => {
    const { product_ids: id, ...shared } = params;
    const key = JSON.stringify(Object.entries(shared).sort());
    let group = open.get(key);
    if (!group) {
      const ids = new Set<string>();
      let send = () => {};
      const body = new Promise<void>((resolve) => {
        const timer = setTimeout(() => send(), JOIN_MS);
        send = () => {
          clearTimeout(timer);
          open.delete(key);
          resolve();
        };
      }).then(() => call({ ...shared, product_ids: [...ids].join(',') }));
      group = { ids, send, body };
      open.set(key, group);
    }
    const { ids, send, body } = group;
    ids.add(id);
    if (ids.size >= OFFERS_PER_CALL) send();
    const answer = await body;
    return ids.size > 1 ? answerFor(answer, id) : answer;
  };
}
