import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseKindListings,
  dedupeListings,
  DESK_ROBOT_KINDS,
  deskRobotPath,
  hasSalesRecord,
  isDeskRobotKind,
  isDeskRobotRegion,
  matchesKind,
  priceRange,
  REPORTED_PRIVACY,
} from '../lib/desk-robots';
import { deskRobotCopy, DESK_ROBOT_SOURCES, KIND_EXTRA_SOURCES } from '../lib/desk-robot-copy';

// Titles as the affiliate API returned them on 2026-12-09.
const T = {
  stackchan: 'M5Stack Official StackChan AI Desktop Companion Robot CoreS3 ESP32-S3 Touchscreen Camera Dual Servo Voice NFC 550mAh Battery',
  stackchanBody: 'M5Stack Official StackChan Body',
  stackchanCore: 'M5Stack Official StackChan Core (ESP32-S3)',
  eilik: 'Eilik – A Cute Robot Pets for Kids and Adults, Your Perfect Interactive Companion',
  eiliko: 'ENERGIZE LAB Eiliko Aquamarine Your Tiny AI Charm Robot That Matches Every Style',
  xiaozhi: 'Upgraded XiaoZhi AI Voice Chat Robot DeepSeek ESP32-S3 N16R8 Development Board WiFi BT BLE5 1.28" LCD Display ESP Home Assistant',
  mechDog: 'AI Voice Chat Robot ESP32-Hi Mechanical Dog Development Board Supports for Deepseek',
  bareBoard: 'ESP32-S3 Development Board with 2.8 Inch IPS Touch Display for Arduino LVGL',
  // A bare board that names the robot only at the end of its title.
  stuffedBoard: 'ESP32-S3 Development Board with 2.8 Inch IPS Touch Display for Arduino LVGL XiaoZhi AI Voice Chat Robot',
  roundBox: 'DeepSeek AI Voice Chat Robot BOX ESP32-S3 Development Board 1.28 inch Round LCD',
  tuyaPlush: 'Tuya Smart AI Plush Robot W/LED Eyes & Voice Control, Interactive Smart Toy USB Rechargeable Companion for Kids Gifts/Smart Home',
  rcDog: 'ZWN X1 RC AI Smart RC Robot Dog Toys Voice Command Programmable',
  walkingDog: 'Electric Walking Robot Dog Toy with Music and Lights Interactive Electronic Pet',
  duck: 'Baby Duck Toy Musical Interactive Toy Electric with Lights and Sounds Dancing',
  emoAccessory: 'FOR Emo Desktop Pet Robot Accessories',
};

test('companions match desk pets and leave out parts, toys and accessories', () => {
  for (const t of [T.stackchan, T.eilik, T.eiliko]) assert.equal(matchesKind('companions', t), true, t);
  for (const t of [T.stackchanBody, T.stackchanCore, T.tuyaPlush, T.walkingDog, T.duck, T.emoAccessory, T.bareBoard]) assert.equal(matchesKind('companions', t), false, t);
});

test('voice chat robots need a robot and a chat engine, not just a board', () => {
  for (const t of [T.xiaozhi, T.mechDog]) assert.equal(matchesKind('voice-chat', t), true, t);
  assert.equal(matchesKind('voice-chat', T.roundBox), true);
  for (const t of [T.bareBoard, T.stuffedBoard, T.tuyaPlush, T.eilik]) assert.equal(matchesKind('voice-chat', t), false, t);
});

test('kids toys are smart robot toys, not developer boards', () => {
  for (const t of [T.tuyaPlush, T.rcDog]) assert.equal(matchesKind('kids', t), true, t);
  for (const t of [T.xiaozhi, T.mechDog, T.walkingDog, T.duck]) assert.equal(matchesKind('kids', t), false, t);
});

test('a listing needs a sales record to be shown', () => {
  assert.equal(hasSalesRecord({ rating: 98, volume: 211 }), true);
  assert.equal(hasSalesRecord({ rating: 0, volume: 0 }), false);
  assert.equal(hasSalesRecord({ rating: 89, volume: 5000 }), false);
  assert.equal(hasSalesRecord({ rating: 99, volume: 99 }), false);
});

test('the same listing posted twice is shown once, best selling copy kept', () => {
  const out = dedupeListings([
    { id: 'a', title: T.eiliko, volume: 525 },
    { id: 'b', title: T.eiliko, volume: 654 },
    { id: 'b', title: T.eiliko, volume: 654 },
    { id: 'c', title: T.eilik, volume: 211 },
  ]);
  assert.deepEqual(out.map((p) => p.id), ['b', 'c']);
});

test('chooseKindListings filters, dedupes, orders by orders and caps', () => {
  const found = [
    { id: '1', title: T.eilik, volume: 211, rating: 98 },
    { id: '2', title: T.stackchan, volume: 654, rating: 92 },
    { id: '3', title: T.emoAccessory, volume: 0, rating: 0 },
    { id: '4', title: 'Emo intelligent desktop AI emotional pet robot', volume: 0, rating: 0 },
    { id: '5', title: T.eiliko, volume: 654, rating: 98 },
  ];
  assert.deepEqual(chooseKindListings('companions', found).map((p) => p.id), ['2', '5', '1']);
  assert.equal(chooseKindListings('companions', found, 1).length, 1);
});

test('price range and paths', () => {
  assert.deepEqual(priceRange([{ price: 28.79 }, { price: 215.69 }, { price: 0 }]), { min: 28.79, max: 215.69 });
  assert.equal(priceRange([]), null);
  assert.equal(deskRobotPath('il'), '/il/ai-desk-robots');
  assert.equal(deskRobotPath('us', 'voice-chat'), '/us/ai-desk-robots/voice-chat');
  assert.equal(isDeskRobotRegion('il'), true);
  assert.equal(isDeskRobotRegion('de'), false);
  assert.equal(isDeskRobotKind('kids'), true);
  assert.equal(isDeskRobotKind('emo'), false);
  assert.equal(REPORTED_PRIVACY.test(T.eiliko), true);
  assert.equal(REPORTED_PRIVACY.test(T.eilik), false);
});

test('copy: every kind is written in both languages, with sources that exist', () => {
  for (const lang of ['en', 'he']) {
    const t = deskRobotCopy(lang);
    assert.ok(t.hub.faq('$20 to $200').length >= 4);
    for (const kind of DESK_ROBOT_KINDS) {
      const k = t.kinds[kind];
      assert.ok(k.facts.length >= 3 && k.checks.length >= 3 && k.faq.length >= 1, `${lang} ${kind}`);
      assert.ok(k.title.length <= 75, `${lang} ${kind} title is ${k.title.length} characters`);
      assert.ok(k.description.length <= 170, `${lang} ${kind} description is ${k.description.length} characters`);
      for (const f of k.facts) assert.ok(DESK_ROBOT_SOURCES[f.source], f.source);
      for (const s of KIND_EXTRA_SOURCES[kind]) assert.ok(DESK_ROBOT_SOURCES[s], s);
    }
  }
  assert.ok(deskRobotCopy('he').vatFaq);
  assert.equal(deskRobotCopy('en').vatFaq, undefined);
  assert.equal(deskRobotCopy('de'), deskRobotCopy('en'));
});
