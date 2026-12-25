#!/usr/bin/env bun
/** The game as an app on the home screen (ARCHITECTURE §2), on a real build: Chrome reads the manifest without a fault and would install it, and every icon is there in the size it says. */
import assert from 'node:assert/strict';
import { launch } from './lib/harness.mjs';
import { serveSite } from './lib/site.mjs';

const site = serveSite();
let h;
try {
  h = await launch({ url: site.url });
  const cdp = await h.page.context().newCDPSession(h.page);
  const { url, errors, data } = await cdp.send('Page.getAppManifest');
  assert.match(url, /\/manifest\.json$/);
  assert.deepEqual(errors, []);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  // (A window of a check is private: Chrome installs nothing from there.)
  assert.deepEqual(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito'), []);
  console.log('ok  Chrome reads the manifest and would install the game');

  const { icons } = JSON.parse(data);
  const wanted = [
    ...icons.map(({ src, sizes }) => [src, sizes]),
    ...(await h.page.evaluate(() => [...document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]')].map((l) => [l.getAttribute('href'), l.getAttribute('sizes')]))),
  ];
  const got = await h.page.evaluate(
    (list) => Promise.all(list.map(async ([src]) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return [src, `${image.naturalWidth}x${image.naturalHeight}`];
    })),
    wanted,
  );
  assert.deepEqual(got, wanted);
  assert.equal(wanted.length, 7);
  assert.deepEqual(h.errors, []);
  console.log('ok  every icon is there, in the size it says');
} finally {
  site.close();
  await h?.close();
}
