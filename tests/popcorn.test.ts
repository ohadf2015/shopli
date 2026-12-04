import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPopcornPen } from '../lib/popcorn';

test('keeps popcorn pen sets and drops other pens and body paint', () => {
  assert.ok(isPopcornPen('עטי פופקורן תלת-ממדיים, 6 צבעים'));
  assert.ok(isPopcornPen('12 צבעים טושים לאפקט פופקורן'));
  assert.ok(!isPopcornPen('24 צבעים עטי נצנצים עם קצה כפול'));
  assert.ok(!isPopcornPen('12 טושים לצביעת גוף, אפקט נפוח'));
  assert.ok(!isPopcornPen('מכונת פופקורן ביתית'));
});
