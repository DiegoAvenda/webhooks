import { expect, test } from '@playwright/test'

test.describe('Webhook Inspector Console E2E', () => {
  test('1. URL filter persistence and Inspector Drawer deep-link', async ({ page }) => {
    // Hydrate filters directly from URL
    await page.goto('/events?status=500&minLatency=800')

    // Wait for MSW to initialize and return matching 500 events
    const firstRow = page.locator('[role="row"][data-event-id]').first()
    await expect(firstRow).toBeVisible({ timeout: 15_000 })

    // Verify filter chips hydrated from URL
    await expect(page.getByText('latency ≥ 800ms')).toBeVisible()
    await expect(page.getByLabel('Remove status 500 filter')).toBeVisible()

    // Grab the first matching eventId and deep-link with it in the URL
    const targetEventId = await firstRow.getAttribute('data-event-id')
    expect(targetEventId).toBeTruthy()

    // Reload browser with full deep-link URL
    await page.goto(`/events?status=500&minLatency=800&eventId=${targetEventId}`)

    // Assert filters + drawer are hydrated immediately on reload
    await expect(page.getByText('latency ≥ 800ms')).toBeVisible({ timeout: 15_000 })
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText(targetEventId!)

    // Escape key closes the drawer and removes eventId from URL
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    expect(page.url()).not.toContain('eventId=')
  })

  test('2. Optimistic webhook replay & rollback under error', async ({ page }) => {
    await page.goto('/events?status=502')

    const firstRow = page.locator('[role="row"][data-event-id]').first()
    await expect(firstRow).toBeVisible({ timeout: 15_000 })
    const eventId = await firstRow.getAttribute('data-event-id')
    expect(eventId).toBeTruthy()

    // Open the Inspector Drawer for this 502 event
    await firstRow.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    // Deterministically simulate the 502 replay failure with a 350ms delay
    // via window.fetch (MSW intercepts network before page.route).
    await page.evaluate((targetId) => {
      const origFetch = window.fetch.bind(window)
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
        if (url.includes('/replay')) {
          await new Promise((r) => setTimeout(r, 350))
          return new Response(
            JSON.stringify({
              error: 'upstream_timeout',
              message: 'Connection timeout: upstream server did not respond within 30s',
              eventId: targetId,
              attempt: {
                id: 'atm_e2e_fail_1',
                timestamp: new Date().toISOString(),
                status: 502,
                latency: 1500,
                error: 'Connection timeout: upstream server did not respond within 30s',
              },
            }),
            { status: 502, headers: { 'Content-Type': 'application/json' } },
          )
        }
        return origFetch(input, init)
      }
    }, eventId)

    const attemptsTab = dialog.getByRole('tab', { name: /Attempts/i })
    const beforeAttemptsText = await attemptsTab.textContent()
    const beforeCount = Number(beforeAttemptsText?.match(/\d+/)?.[0] ?? '0')

    // Click Replay Webhook
    await dialog.getByRole('button', { name: /Replay Webhook/i }).click()

    // 1. Optimistic update immediately shows RETRYING
    await expect(dialog.getByText('RETRYING')).toBeVisible()

    // 2. After 502 failure, rolls back cleanly to 502 and shows error toast
    await expect(dialog.getByText('502').first()).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText(`Replay failed for ${eventId}`)).toBeVisible()

    // 3. Failed attempt is recorded in Attempt History
    await expect(attemptsTab).toContainText(`Attempts (${beforeCount + 1})`)
    await attemptsTab.click()
    await expect(dialog.getByText(/Connection timeout: upstream server/)).toBeVisible()
  })
})
