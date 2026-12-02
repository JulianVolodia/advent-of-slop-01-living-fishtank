import { expect, test } from '@playwright/test';

// Set UPDATE_PREVIEW=1 to also write the 1200 by 630 picture that is shared with the link (public/preview.png).
const previewPath = new URL('../public/preview.png', import.meta.url).pathname;

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.locator('#app canvas').waitFor();
});

test('serves the entry with its title, badge and shared picture metadata', async ({ page }) => {
  await expect(page).toHaveTitle('Living fishtank');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Living fishtank');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /preview\.png$/,
  );
  const badgeLink = page.locator('advent-badge').locator('a');
  await expect(badgeLink).toHaveText('Advent of AI Slop');
  await expect(badgeLink).toHaveAttribute('href', 'https://advent-of-slop.quesma.com/day/1/');
});

test('draws a WebGL canvas that fills the window', async ({ page }) => {
  const canvas = page.locator('#app canvas');
  const box = await canvas.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(box?.width).toBeCloseTo(viewport?.width ?? 0, 0);
  expect(box?.height).toBeCloseTo(viewport?.height ?? 0, 0);

  const hasWebGL = await page.evaluate(() => {
    const probe = document.createElement('canvas');
    return probe.getContext('webgl2') !== null;
  });
  expect(hasWebGL).toBe(true);
});

test('animates: two screenshots a moment apart differ', async ({ page }) => {
  const first = await page.screenshot();
  await page.waitForTimeout(700);
  const second = await page.screenshot();
  expect(Buffer.compare(first, second)).not.toBe(0);
});

test('paints more than one colour (the shader really runs)', async ({ page }) => {
  const image = await page.screenshot();
  const colours = await page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(
      new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'image/png' }),
    );
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d');
    if (context === null) return 0;
    context.drawImage(bitmap, 0, 0);
    const data = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < data.length; i += 4 * 97) {
      seen.add(((data[i] ?? 0) >> 4) * 256 + ((data[i + 1] ?? 0) >> 4) * 16 + ((data[i + 2] ?? 0) >> 4));
    }
    return seen.size;
  }, image.toString('base64'));
  expect(colours).toBeGreaterThan(50);
});

test('clicking drops food and pointer movement does not break the page', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.mouse.move(600, 300);
  await page.mouse.down();
  await page.mouse.up();
  await page.mouse.move(100, 100, { steps: 10 });
  await page.mouse.move(1100, 500, { steps: 10 });
  await page.waitForTimeout(300);

  expect(errors).toEqual([]);
});

test('shift + click drops a pebble, a plain click drops food', async ({ page }) => {
  const app = page.locator('#app');
  await expect(app).not.toHaveAttribute('data-pebbles', /.+/);
  await expect(app).not.toHaveAttribute('data-food', /.+/);

  await page.mouse.click(300, 560);
  await expect(app).toHaveAttribute('data-food', '1');
  await expect(app).not.toHaveAttribute('data-pebbles', /.+/);

  await page.keyboard.down('Shift');
  await page.mouse.click(700, 540);
  await page.keyboard.up('Shift');
  await expect(app).toHaveAttribute('data-pebbles', '1');
  await expect(app).toHaveAttribute('data-food', '1');
});

test('shift + click keeps the page free of errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.keyboard.down('Shift');
  for (let i = 0; i < 40; i++) await page.mouse.click(20 + i * 28, 580);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);

  expect(errors).toEqual([]);
});

test('the help panel is visible on the right and lists the controls', async ({ page }) => {
  const panel = page.locator('#help');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Shift + click');
  await expect(panel).toContainText('Click');
  await expect(panel).toContainText('Move');

  const help = await panel.boundingBox();
  const viewport = page.viewportSize();
  expect(help).not.toBeNull();
  expect((help?.x ?? 0) + (help?.width ?? 0)).toBeGreaterThan((viewport?.width ?? 0) - 40);
  expect(help?.x ?? 0).toBeGreaterThan((viewport?.width ?? 0) / 2);
});

test('has no errors on load', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.reload();
  await page.locator('#app canvas').waitFor();
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('writes the shared picture when asked to', async ({ page }) => {
  test.skip(process.env.UPDATE_PREVIEW !== '1', 'set UPDATE_PREVIEW=1 to rewrite public/preview.png');
  // A few pebbles of different sizes on the sand, so the picture shows them.
  await page.keyboard.down('Shift');
  for (const x of [180, 420, 760, 980]) await page.mouse.click(x, 585);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: previewPath, clip: { x: 0, y: 0, width: 1200, height: 630 } });
});
