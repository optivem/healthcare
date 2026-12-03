// Acceptance tests of the example ultrasound images on the record: REQ-CW-9.
//
// TEST ID CONTRACT
// Patient record, /patients/:id, inside each scan-row:
//   scan-image              the scan's visual: the image block (figure) when the scan has images, otherwise the drawing (svg)
//   scan-thumb              one button per image (44px or more), opens the full-screen viewer
//   scan-credit             credit line: scan-example ("Example image"), author and licence, one scan-credit-link per image (source page)
// Full-screen viewer (dialog):
//   scan-viewer             the dialog; scan-viewer-img (data-zoom = current zoom, "1.00" when not zoomed), scan-stage (pinch / pan / wheel area)
//   scan-zoom-in, scan-zoom-out, scan-zoom-reset, scan-viewer-close   44px buttons
import { expect, test } from '@playwright/test';
import { addScan, openRecord, seed } from './helpers';

const noHorizontalScroll = async (page: import('@playwright/test').Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test('[REQ-CW-9] a scan shows its example images with the author, licence and source', async ({ page }) => {
  const scan = seed.scans.find((s) => s.patientId === 'p3')!;
  await openRecord(page, 'p3');
  const row = page.getByTestId('scan-row');
  await expect(row.getByTestId('scan-thumb')).toHaveCount(scan.images!.length);
  for (const img of await row.getByTestId('scan-thumb').locator('img').all()) {
    await expect(img).toHaveJSProperty('complete', true);
    expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  }
  const credit = row.getByTestId('scan-credit');
  await expect(credit.getByTestId('scan-example')).toHaveText('Example image');
  await expect(credit).toContainText(scan.images![0].author);
  await expect(credit).toContainText(scan.images![0].licence);
  const links = credit.getByTestId('scan-credit-link');
  await expect(links).toHaveCount(scan.images!.length);
  for (const [i, img] of scan.images!.entries()) {
    await expect(links.nth(i)).toHaveAttribute('href', img.source);
    expect(img.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  }
  await expect(row.getByTestId('scan-findings')).toContainText('14');
});

test('[REQ-CW-9] tapping an image opens it full screen; it zooms in, out and back, and Esc closes it', async ({ page }) => {
  await openRecord(page, 'p3');
  const thumb = page.getByTestId('scan-thumb').first();
  const box = await thumb.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
  await thumb.click();
  const viewer = page.getByTestId('scan-viewer');
  await expect(viewer).toBeVisible();
  const vb = await viewer.boundingBox();
  const vp = page.viewportSize()!;
  expect(vb!.width).toBeGreaterThanOrEqual(vp.width - 1);
  expect(vb!.height).toBeGreaterThanOrEqual(vp.height - 1);
  const img = viewer.getByTestId('scan-viewer-img');
  await expect(img).toHaveAttribute('data-zoom', '1.00');
  await expect(viewer.getByTestId('scan-zoom-out')).toBeDisabled();
  await viewer.getByTestId('scan-zoom-in').click();
  await expect(img).toHaveAttribute('data-zoom', '1.50');
  await viewer.getByTestId('scan-stage').hover();
  await page.mouse.wheel(0, -100);
  await expect(img).toHaveAttribute('data-zoom', '1.80');
  await viewer.getByTestId('scan-zoom-out').click();
  await expect(img).toHaveAttribute('data-zoom', '1.20');
  await viewer.getByTestId('scan-zoom-reset').click();
  await expect(img).toHaveAttribute('data-zoom', '1.00');
  for (const id of ['scan-zoom-in', 'scan-zoom-out', 'scan-zoom-reset', 'scan-viewer-close']) {
    const b = await viewer.getByTestId(id).boundingBox();
    expect(b!.width).toBeGreaterThanOrEqual(44);
    expect(b!.height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();
  await expect(thumb).toBeFocused();
});

test('[REQ-CW-9] two fingers pinch to zoom in the viewer', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openRecord(page, 'p3');
  await page.getByTestId('scan-thumb').first().click();
  const stage = page.getByTestId('scan-stage');
  await expect(stage).toBeVisible();
  await stage.evaluate((el) => {
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const fire = (type: string, pointerId: number, x: number) =>
      el.dispatchEvent(new PointerEvent(type, { pointerId, pointerType: 'touch', clientX: x, clientY: cy, bubbles: true, isPrimary: pointerId === 1 }));
    fire('pointerdown', 1, cx - 40); fire('pointerdown', 2, cx + 40);
    fire('pointermove', 1, cx - 80); fire('pointermove', 2, cx + 80);
    fire('pointerup', 1, cx - 80); fire('pointerup', 2, cx + 80);
  });
  await expect(page.getByTestId('scan-viewer-img')).toHaveAttribute('data-zoom', '2.00');
});

test('[REQ-CW-9] a scan without an image shows the drawing', async ({ page }) => {
  await openRecord(page, 'p1');
  await addScan(page);
  const row = page.getByTestId('scan-row').first();
  await expect(row.getByTestId('scan-image')).toBeVisible();
  expect(await row.getByTestId('scan-image').evaluate((el) => el.tagName.toLowerCase())).toBe('svg');
  await expect(row.getByTestId('scan-thumb')).toHaveCount(0);
});

test('[REQ-CW-9] the images and the viewer work at 360px with no horizontal scroll, in Serbian too', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/patients/p3?role=clinician&lang=sr&theme=dark');
  const row = page.getByTestId('scan-row');
  await expect(row.getByTestId('scan-example')).toHaveText('Пример слике');
  await row.scrollIntoViewIfNeeded();
  await noHorizontalScroll(page);
  await row.getByTestId('scan-thumb').first().click();
  await expect(page.getByTestId('scan-viewer')).toBeVisible();
  await expect(page.getByTestId('scan-zoom-in')).toHaveAccessibleName('Увећај');
  await noHorizontalScroll(page);
  await page.getByTestId('scan-viewer-close').click();
  await expect(page.getByTestId('scan-viewer')).toBeHidden();
});
