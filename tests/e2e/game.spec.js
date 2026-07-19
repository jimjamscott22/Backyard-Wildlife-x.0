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
