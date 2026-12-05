import { expect, test } from '@playwright/test';

test('sin sesión muestra el login', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('GeOperaciones').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeVisible();
});
