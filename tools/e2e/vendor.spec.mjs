// The vendored three.js resolves through the page's import map.
import { test, expect } from '@playwright/test';

test('import map resolves three to the vendored r186 build', async ({ page }) => {
  const requested = [];
  page.on('request', (req) => requested.push(new URL(req.url()).pathname));
  await page.goto('./');
  const revision = await page.evaluate(async () => (await import('three')).REVISION);
  expect(revision).toBe('186');
  expect(requested).toContain('/assets/vendor/three/three.module.min.js');
  expect(requested).toContain('/assets/vendor/three/three.core.min.js');
});
