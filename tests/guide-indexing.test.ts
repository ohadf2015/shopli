import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HeadManagerContext } from 'next/dist/shared/lib/head-manager-context.shared-runtime';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import { DeskRobotHub, DeskRobotKindPage } from '../components/DeskRobotView';
import PopcornHubView from '../components/PopcornHubView';
import PopcornIdeasView from '../components/PopcornIdeasView';
import GiftThemePage from '../pages/[region]/gifts/[theme]';
import { DESK_ROBOT_KINDS, DESK_ROBOT_REGIONS } from '../lib/desk-robots';
import { liveGiftThemes } from '../lib/gifts';
import { getRegion, REGIONS } from '../lib/regions';

/** The robots and googlebot tags and the structured data in a page's head. */
function head(el: any) {
  let tags: any[] = [];
  const manager = { mountedInstances: new Set(), updateHead: (state: any[]) => { tags = state; } };
  const router = { asPath: '/', pathname: '', query: {}, events: { on() {}, off() {} }, isReady: true } as any;
  renderToStaticMarkup(createElement(HeadManagerContext.Provider, { value: manager as any }, createElement(RouterContext.Provider, { value: router }, el)));
  const meta = (name: string) => tags.find((t) => t.type === 'meta' && t.props.name === name)?.props.content;
  return { robots: meta('robots'), googlebot: meta('googlebot'), lists: tags.filter((t) => /"ItemList"/.test(t.props.dangerouslySetInnerHTML?.__html ?? '')).length };
}
const none = (kind: string) => ({ kind, listings: [], topPickId: null, checkedAt: '2026-12-22T00:00:00.000Z' }) as any;

// Nobody can tell an empty answer from a lookup that failed, so neither may take a guide out of search.
test('a guide without products, for whatever reason, never tells search engines to drop it', () => {
  const pages: Array<[string, any]> = [];
  for (const region of DESK_ROBOT_REGIONS) {
    pages.push([region, createElement(DeskRobotHub, { region, kinds: DESK_ROBOT_KINDS.map(none), closest: [null, null, null] })]);
    for (const kind of DESK_ROBOT_KINDS) pages.push([region, createElement(DeskRobotKindPage, { region, data: none(kind), closest: null })]);
  }
  for (const region of Object.keys(REGIONS)) {
    pages.push([region, createElement(PopcornHubView, { region, pick: null, closest: null })]);
    pages.push([region, createElement(PopcornIdeasView, { region, pick: null, closest: null })]);
  }
  for (const { slug } of liveGiftThemes()) pages.push(['eu', createElement(GiftThemePage, { region: 'eu', config: getRegion('eu'), slug, sections: [], cap: null, top: null, openThemes: [] })]);
  assert.ok(pages.length > 30);
  for (const [region, el] of pages) {
    const h = head(el);
    assert.equal(h.robots, 'max-image-preview:large', region);
    assert.equal(h.googlebot, ['us', 'uk'].includes(region) ? 'noindex, follow' : undefined, 'the rule for the US and UK copies stays');
    assert.equal(h.lists, 0, 'no empty product list in the structured data');
  }
});
