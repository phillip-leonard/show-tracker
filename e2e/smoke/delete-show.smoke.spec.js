// @ts-check
/**
 * Deleting two shows in a row from My Shows (5.60.46).
 *
 * The list keeps DeleteShowModal mounted between deletes. Until 5.60.46 the
 * modal's "deleting" state was cleared only when a delete failed, so after
 * one successful delete the next show's dialog opened on a disabled
 * "Deleting…" button, with Cancel disabled too, until the page reloaded.
 *
 * Runs in guest mode (shows kept on the device, seeded the way
 * mobile-nav.smoke.spec.js seeds guest mode), so it needs no account and
 * writes nothing to Firestore. The guest delete goes through the same
 * dialog and the same success path as a signed-in one.
 */
const { test, expect } = require('@playwright/test');

const SHOWS = [
  { id: 'e2e-delete-1', artist: 'e2e Delete Band One', venue: 'e2e Hall', city: 'Testville', date: '2025-05-01', setlist: [] },
  { id: 'e2e-delete-2', artist: 'e2e Delete Band Two', venue: 'e2e Hall', city: 'Testville', date: '2025-05-02', setlist: [] },
];

test.describe('Delete show', () => {
  test('two deletes in a row: the second dialog opens ready, not stuck on Deleting', async ({ page }) => {
    await page.addInitScript((shows) => {
      // Seed once per tab, so nothing re-adds the shows if the page reloads.
      if (sessionStorage.getItem('e2e-delete-seeded')) return;
      sessionStorage.setItem('e2e-delete-seeded', '1');
      localStorage.setItem('guest-session-id', 'e2e-delete-show');
      localStorage.setItem('guest-shows', JSON.stringify(shows));
    }, SHOWS);

    await page.goto('/shows/', { waitUntil: 'load' });
    await expect(page.locator('body')).not.toContainText('Application error');
    await page.waitForFunction(
      () => !document.body.innerText.trim().startsWith('Loading')
        && !document.documentElement.hasAttribute('data-auth-hint'),
      null,
      { timeout: 20000 },
    );

    const rowDelete = page.getByRole('button', { name: 'Delete show', exact: true });
    const confirm = page.getByRole('button', { name: 'Delete Show', exact: true });
    const cancel = page.getByRole('button', { name: 'Cancel', exact: true });
    await expect(rowDelete).toHaveCount(2);

    // First delete.
    await rowDelete.first().click();
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(confirm).toHaveCount(0);
    await expect(rowDelete).toHaveCount(1);

    // Second delete, same page: the dialog must open ready to confirm.
    await rowDelete.first().click();
    await expect(page.getByText('Deleting…')).toHaveCount(0);
    await expect(cancel).toBeEnabled();
    await expect(confirm).toBeEnabled();
    await confirm.click();
    await expect(confirm).toHaveCount(0);
    await expect(rowDelete).toHaveCount(0);
  });
});
