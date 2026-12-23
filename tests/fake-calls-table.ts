export interface Row { day: string; method: string; source: string; bot: boolean; calls: number; refused: number }
/** The one call shape the counter uses of the driver's NeonQueryFunction. */
type Sql = (strings: TemplateStringsArray, ...values: any[]) => Promise<any[]>;

/** The ali_api_calls table behind the driver's own tagged-template call: rows keyed by day and all three labels. */
export function fakeCallsTable(rows: Row[] = []) {
  const statements: string[] = [];
  const sql: Sql = async (strings, ...v) => {
    const text = strings.join('?');
    statements.push(text);
    if (text.includes('DO $$')) return [];
    const total = (day: string) => rows.filter((r) => r.day === day).reduce((sum, r) => sum + r.calls, 0);
    if (!text.includes('INSERT INTO ali_api_calls')) return [{ calls: String(total(v[0])) }];
    const [day, methods, sources, bots, calls, refused, added] = v;
    const before = total(day);
    methods.forEach((method: string, i: number) => {
      const held = rows.find((r) => r.day === day && r.method === method && r.source === sources[i] && r.bot === bots[i]);
      if (held) {
        held.calls += calls[i];
        held.refused += refused[i];
      } else rows.push({ day, method, source: sources[i], bot: bots[i], calls: calls[i], refused: refused[i] });
    });
    return [{ calls: String(before + added) }];
  };
  return { sql, rows, statements };
}
