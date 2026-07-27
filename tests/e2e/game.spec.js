import { expect, test } from '@playwright/test';

test('loads the complete sanctuary without console or asset errors', async ({ page }) => {
  const consoleErrors = [];
  const failedRequests = [];
  const foreignAssetRequests = [];
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('requestfailed', (request) => failedRequests.push(request.url()));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.origin !== 'http://127.0.0.1:4173') foreignAssetRequests.push(url.href);
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Backyard Wildlife Sanctuary' })).toBeVisible();
  await expect(page.getByTestId('acorn-balance')).toHaveText('100');
  await expect(page.locator('canvas')).toBeVisible();
  expect(consoleErrors).toEqual([]);
  expect(failedRequests).toEqual([]);
  expect(foreignAssetRequests).toEqual([]);
});

test('places all three attractors for exactly 100 Acorns', async ({ page }) => {
  await page.goto('/');
  const place = async (buttonName, tileKey) => {
    await page.getByRole('button', { name: new RegExp(buttonName) }).click();
    const point = await page.evaluate((key) => window.__BACKYARD_DEBUG__.getTileScreenPosition(key), tileKey);
    await page.mouse.click(point.x, point.y);
  };
  await place('Bird Feeder', '1:1');
  await place('Berry Bush', '3:3');
  await place('Peanut Platform', '5:5');
  await expect(page.getByTestId('acorn-balance')).toHaveText('0');
  await expect(page.getByRole('button', { name: /Birdbath/ })).toBeDisabled();
  const snapshot = await page.evaluate(() => window.__BACKYARD_DEBUG__.getSnapshot());
  expect(snapshot.placements).toEqual(['1:1', '3:3', '5:5']);
});

test('earns Acorns by collecting a token from a visiting animal', async ({ page }) => {
  await page.goto('/');

  // Headless browsers throttle requestAnimationFrame to roughly 1fps, so the spawn and Acorn-tick
  // timers are stepped through the debug hook rather than waited on in real time.
  const spawned = await page.evaluate(() => {
    const debug = window.__BACKYARD_DEBUG__;
    const canvas = document.querySelector('canvas');
    const place = (itemId, tileKey) => {
      document.querySelector(`button[data-item-id="${itemId}"]`).click();
      const point = debug.getTileScreenPosition(tileKey);
      canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: point.x, clientY: point.y, bubbles: true }));
    };
    place('birdFeeder', '2:2');
    place('berryBush', '5:2');
    place('peanutPlatform', '3:5');

    let tokens = [];
    for (let elapsed = 0; tokens.length === 0 && elapsed < 300; elapsed += 2) {
      debug.advance(2);
      tokens = debug.getTokenScreenPositions();
    }
    return { tokenCount: tokens.length, balance: debug.getSnapshot().balance };
  });

  expect(spawned.tokenCount).toBeGreaterThan(0);
  expect(spawned.balance).toBe(0);

  // Click and inspect in one step: the popup removes itself after 800ms of real time.
  const collected = await page.evaluate(() => {
    const debug = window.__BACKYARD_DEBUG__;
    const canvas = document.querySelector('canvas');
    const tokens = debug.getTokenScreenPositions();
    const [token] = tokens;
    canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: token.x, clientY: token.y, bubbles: true }));
    const popup = document.querySelector('.floating-text');
    return {
      balance: debug.getSnapshot().balance,
      popupText: popup?.textContent ?? null,
      before: tokens.length,
      remaining: debug.getTokenScreenPositions().length,
    };
  });

  expect(collected.balance).toBeGreaterThan(0);
  expect(collected.popupText).toBe(`+${collected.balance}`);
  // The collected token stops being collectable immediately, so it cannot be credited twice.
  expect(collected.remaining).toBe(collected.before - 1);
  await expect(page.getByTestId('acorn-balance')).toHaveText(String(collected.balance));
});

async function spawnSeededVisitorAndCollect(page, { seed, itemId = 'birdFeeder', credit = 0 }) {
  await page.goto(`/?seed=${seed}`);

  return page.evaluate(({ itemId, credit }) => {
    const debug = window.__BACKYARD_DEBUG__;
    const canvas = document.querySelector('canvas');
    if (credit > 0) debug.creditAcorns(credit);
    document.querySelector(`button[data-item-id="${itemId}"]`).click();
    const point = debug.getTileScreenPosition('3:3');
    canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: point.x, clientY: point.y, bubbles: true }));

    debug.advance(10);
    const [animal] = debug.getAnimals();
    const [token] = debug.getTokenScreenPositions();
    canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: token.x, clientY: token.y, bubbles: true }));
    return { animal, balance: debug.getSnapshot().balance };
  }, { itemId, credit });
}

const spawnSeededBirdAndCollect = (page, seed) => spawnSeededVisitorAndCollect(page, { seed });

test('spawns a robin visitor whose Acorn pays out 2', async ({ page }) => {
  const result = await spawnSeededBirdAndCollect(page, 0);

  expect(result.animal).toMatchObject({ speciesId: 'bird', variantId: 'robin', tokenValue: 2 });
  expect(result.balance).toBe(77);
  await expect(page.getByTestId('acorn-balance')).toHaveText('77');
});

test('spawns a smaller cardinal visitor whose Acorn pays out 5', async ({ page }) => {
  const result = await spawnSeededBirdAndCollect(page, 9);

  expect(result.animal).toMatchObject({ speciesId: 'bird', variantId: 'cardinal', tokenValue: 5 });
  expect(result.balance).toBe(80);
  await expect(page.getByTestId('acorn-balance')).toHaveText('80');
});

test('spawns a mourning dove that walks in at ground level and pays out 3', async ({ page }) => {
  const result = await spawnSeededBirdAndCollect(page, 7);

  expect(result.animal).toMatchObject({ speciesId: 'bird', variantId: 'mourningDove', tokenValue: 3 });
  // Never leaves the ground: the walk in is flat and feeding only bobs it by 0.04, where a flying
  // variant cruises at 3 units up. Exact ground height during the approach is covered by unit tests.
  expect(Math.abs(result.animal.position[1])).toBeLessThan(0.05);
  expect(result.balance).toBe(78);
  await expect(page.getByTestId('acorn-balance')).toHaveText('78');
});

test('spawns a rare blue jay whose Acorn pays out 6', async ({ page }) => {
  const result = await spawnSeededBirdAndCollect(page, 35);

  expect(result.animal).toMatchObject({ speciesId: 'bird', variantId: 'blueJay', tokenValue: 6 });
  expect(result.balance).toBe(81);
  await expect(page.getByTestId('acorn-balance')).toHaveText('81');
});

test('a Nyjer Sock draws a goldfinch the Bird Feeder never could', async ({ page }) => {
  const result = await spawnSeededVisitorAndCollect(page, { seed: 0, itemId: 'nyjerSock' });

  // The same seed on a Bird Feeder produces a robin, so the feeder is what decides the variant.
  expect(result.animal).toMatchObject({ speciesId: 'bird', variantId: 'goldfinch', tokenValue: 4 });
  expect(result.balance).toBe(39);
});

test('a Suet Cage draws a downy woodpecker worth 9', async ({ page }) => {
  const result = await spawnSeededVisitorAndCollect(page, { seed: 9, itemId: 'suetCage' });

  expect(result.animal).toMatchObject({ speciesId: 'bird', variantId: 'downyWoodpecker', tokenValue: 9 });
  expect(result.balance).toBe(29);
});

test('a Nectar Feeder draws a hummingbird that hovers to feed', async ({ page }) => {
  // Costs 120 against a starting balance of 100, so it cannot be bought without earning first.
  const result = await spawnSeededVisitorAndCollect(page, { seed: 0, itemId: 'nectarFeeder', credit: 50 });

  expect(result.animal).toMatchObject({ speciesId: 'bird', variantId: 'hummingbird', tokenValue: 15 });
  // Holding station in the air rather than perched on the grass like every other feeding bird.
  expect(result.animal.position[1]).toBeGreaterThan(0.5);
  expect(result.balance).toBe(45);
});

test('cannot afford the Nectar Feeder on the starting balance', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('button[data-item-id="nectarFeeder"]');
  await expect(button).toBeDisabled();
  await expect(page.locator('button[data-item-id="birdFeeder"]')).toBeEnabled();
});

test('reveals only the bird variant that visited in the field guide', async ({ page }) => {
  await page.goto('/?seed=9');
  const guide = page.getByTestId('guide-title');
  await expect(guide).toHaveText('Field guide · 0/11');

  await page.evaluate(() => {
    const debug = window.__BACKYARD_DEBUG__;
    document.querySelector('button[data-item-id="birdFeeder"]').click();
    const point = debug.getTileScreenPosition('3:3');
    document.querySelector('canvas').dispatchEvent(
      new PointerEvent('pointerup', { clientX: point.x, clientY: point.y, bubbles: true }),
    );
    debug.advance(10);
  });

  await expect(guide).toHaveText('Field guide · 1/11');
  await expect(page.locator('li[data-entry-id="cardinal"]')).toContainText('Cardinal');
  // The robin shares the feeder but has not been seen, so it stays anonymous.
  await expect(page.locator('li[data-entry-id="robin"]')).toContainText('???');
});

test('toggles top-down view and restores isometric position', async ({ page }) => {
  await page.goto('/');
  const initial = await page.evaluate(() => window.__BACKYARD_DEBUG__.getCameraPosition());
  await page.getByRole('button', { name: 'Top-down view' }).click();
  const topDown = await page.evaluate(() => window.__BACKYARD_DEBUG__.getCameraPosition());
  expect(topDown[1]).toBeCloseTo(18, 3);
  await page.getByRole('button', { name: 'Return to isometric view' }).click();
  const restored = await page.evaluate(() => window.__BACKYARD_DEBUG__.getCameraPosition());
  expect(restored).toEqual(initial);
});
