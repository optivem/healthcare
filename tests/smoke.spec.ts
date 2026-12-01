import { expect, test, type Page } from '@playwright/test';

// The shell and every route load at phone and desktop width, in English and Serbian, light and dark, without console errors
// and without horizontal scroll. One entry per route: "/", every slug in src/registry/modules.ts (the slug is the URL) and the patient record /patients/:id.

const routes: { path: string; en: string; sr: string; h1?: { en: string; sr: string } }[] = [
  { path: '/', en: 'Home', sr: 'Почетна' },
  { path: '/patients', en: 'Patients', sr: 'Пацијенти' },
  { path: '/patients/p1', en: 'Patients', sr: 'Пацијенти', h1: { en: 'Ana Petrović', sr: 'Ана Петровић' } }, // the record's heading is the patient's name
  { path: '/rules', en: 'Rules', sr: 'Правила' },
  { path: '/audit', en: 'Audit trail', sr: 'Евиденција промена' },
  { path: '/my-pathway', en: 'My pathway', sr: 'Мој ток лечења' },
  { path: '/requirements', en: 'Requirements', sr: 'Захтеви' },
];

const widths = [360, 1280] as const;
const themes = ['light', 'dark'] as const;
const langs = ['en', 'sr'] as const;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
}

for (const width of widths) {
  for (const theme of themes) {
    for (const lang of langs) {
      for (const route of routes) {
        test(`${route.path} @${width}px ${theme} ${lang}`, async ({ page }) => {
          const errors = collectErrors(page);
          await page.setViewportSize({ width, height: 800 });
          await page.goto(`${route.path}?lang=${lang}&theme=${theme}`);

          await expect(page.locator('h1')).toHaveText(route.h1?.[lang] ?? route[lang]);
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
          await expect(page).toHaveTitle(new RegExp(route[lang]));

          if (width < 900) {
            await expect(page.getByTestId('menu-button')).toBeVisible();
            await expect(page.locator('.sidebar')).toBeHidden();
          } else {
            await expect(page.locator('.sidebar')).toBeVisible();
            await expect(page.getByTestId('menu-button')).toBeHidden();
          }

          await expectNoHorizontalScroll(page);
          expect(errors, 'console errors').toEqual([]);
        });
      }
    }
  }
}

test('phone drawer opens, navigates and closes', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?lang=sr&theme=light');
  await page.getByTestId('menu-button').click();
  const drawer = page.getByRole('dialog');
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText('Клиника', { exact: true })).toBeVisible();
  await expect(drawer.getByText('О апликацији')).toBeVisible();
  // The clinician sees the clinic area and the requirements, each link with a decorative line icon.
  await expect(drawer.locator('.nav-link')).toHaveCount(5);
  await expect(drawer.locator('.nav-link svg[aria-hidden="true"]')).toHaveCount(5);
  await expectNoHorizontalScroll(page);
  await drawer.getByRole('link', { name: 'Правила' }).click();
  await expect(page).toHaveURL(/\/rules$/);
  await expect(drawer).toBeHidden();
  await expect(page.locator('h1')).toHaveText('Правила');
  expect(errors).toEqual([]);
});

test('a patient sees the patient area, not the clinic area', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?role=patient&patient=p3&lang=en&theme=light');
  const nav = page.locator('.sidebar .nav');
  await expect(nav.getByRole('link', { name: 'My pathway' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Patients' })).toHaveCount(0);
  await expect(page.getByTestId('deskbar').getByTestId('patient-select-side')).toHaveValue('p3');
});

test('language and theme toggles persist across reloads', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/rules?lang=en&theme=light');
  const bar = page.getByTestId('deskbar');
  await bar.getByTestId('lang-sr').click();
  await expect(page.locator('h1')).toHaveText('Правила');
  await bar.getByTestId('theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.goto('/rules');
  await expect(page.locator('h1')).toHaveText('Правила');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('English by default; the switcher shows EN, SR in that order', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/rules');
  await expect(page.locator('h1')).toHaveText('Rules');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('[data-testid="deskbar"] .segmented button')).toHaveText(['EN', 'SR']);
});

test('?language= is an alias of ?lang=, and German is not offered', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/rules?language=sr&theme=light');
  await expect(page.locator('h1')).toHaveText('Правила');
  await page.goto('/rules?language=de');
  await expect(page.locator('h1')).toHaveText('Правила'); // an unknown language is ignored; the saved one stays
  await page.goto('/rules?language=en');
  await expect(page.locator('h1')).toHaveText('Rules');
});

test('interactive elements are at least 44px tall on phones', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?lang=sr&theme=light');
  await page.getByTestId('menu-button').click();
  const sizes = await page
    .locator('.topbar button, .drawer a, .drawer button')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(sizes.length).toBeGreaterThan(0);
  for (const h of sizes) expect(h).toBeGreaterThanOrEqual(44);
});

test('light theme by default, even when the OS prefers dark', async ({ browser }) => {
  const context = await browser.newContext({ colorScheme: 'dark' });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await context.close();
});

test('home tiles follow the role and carry decorative icons', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?lang=en&theme=light&role=clinician');
  await expect(page.locator('[data-module]')).toHaveCount(4);
  await expect(page.locator('[data-module] .hm-ico svg[aria-hidden="true"]')).toHaveCount(4);
  await page.goto('/?role=patient&patient=p1');
  await expect(page.locator('[data-module]')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('the phone patient picker shows the whole first name at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const [lang, id, name] of [['en', 'p3', 'Jovana'], ['sr', 'p6', 'Драгана'], ['en', 'p5', 'Ivana']] as const) {
    await page.goto(`/my-pathway?role=patient&patient=${id}&lang=${lang}&theme=light`);
    const select = page.locator('.topbar').getByTestId('patient-select-top');
    await expect(select.locator('option:checked')).toHaveText(name);
    // the select is at least as wide as its text plus padding and arrow: nothing is cut off
    const fits = await select.evaluate((el: HTMLSelectElement) => {
      const cs = getComputedStyle(el);
      const ctx = document.createElement('canvas').getContext('2d')!;
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 16 >= ctx.measureText(el.selectedOptions[0].text).width;
    });
    expect(fits, `${name} fits`).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const h = await select.evaluate((el) => el.getBoundingClientRect().height);
    expect(h).toBeGreaterThanOrEqual(44);
  }
});
