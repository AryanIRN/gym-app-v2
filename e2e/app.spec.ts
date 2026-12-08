import { test, expect, received, nav } from './fixtures'

test.beforeEach(async ({ page, errors }) => {
  page.on('pageerror', (e) => errors.push(e.message))
})
test.afterEach(async ({ errors }) => {
  expect(errors, 'geen JavaScript-fouten in de pagina').toEqual([])
})

test('beginscherm laadt met de Vandaag-kaart', async ({ app }) => {
  await expect(app.getByRole('heading', { name: /Goede(morgen|middag|navond), Demo/ })).toBeVisible()
  await expect(app.locator('.today-stats')).toContainText('Sets')
})

test('terugknop gaat één scherm omhoog en sluit eerst pop-ups', async ({ app }) => {
  // menu open → terug sluit het menu, scherm blijft
  await app.locator('.avatar').click()
  await expect(app.locator('.menu-row').first()).toBeVisible()
  await app.goBack()
  await expect(app.locator('.menu-row')).toHaveCount(0)
  await expect(app.locator('.today-stats')).toBeVisible()

  // Profiel → Gewicht → terug → terug
  await nav(app, 'Profiel')
  await app.getByText('Gewicht', { exact: true }).first().click()
  await expect(app.getByRole('heading', { name: 'Gewicht' })).toBeVisible()
  await app.goBack()
  await expect(app.getByRole('heading', { name: 'Gewicht' })).toHaveCount(0)
  await expect(app.getByText('Atleet', { exact: false }).first()).toBeVisible()
  await app.goBack()
  await expect(app.locator('.today-stats')).toBeVisible()
})

test('zelf een set loggen slaat hem op', async ({ app }) => {
  await app.getByText('Zelf loggen', { exact: true }).click()
  await app.getByLabel('Oefening').fill('Dead')
  await app.getByRole('button', { name: /Deadlift/ }).first().click()
  const inputs = app.locator('.set-input')
  await inputs.nth(0).fill('140')
  await inputs.nth(1).fill('5')
  await app.getByRole('button', { name: 'Opslaan', exact: true }).click()

  await expect.poll(async () => (await received(app)).filter(r => r.table === 'logs').length).toBe(1)
  const [log] = (await received(app)).find(r => r.table === 'logs')!.rows
  expect(log.oefening_naam).toBe('Deadlift')
  expect(log.sets_data).toEqual([expect.objectContaining({ gewicht: 140, reps: 5 })])
})

test('geleide sessie: set invullen, afronden en tijd opslaan', async ({ app }) => {
  // nep-klok, zodat we de sessie langer dan de minimale minuut kunnen laten duren
  await app.clock.install()
  await app.reload()
  await expect(app.locator('.today-stats')).toBeVisible()

  await nav(app, 'Profiel')
  await app.getByText("Schema's", { exact: true }).first().click()
  await app.getByText('Push A', { exact: true }).first().click()
  await app.getByText('Start nu', { exact: true }).first().click()
  await expect(app.getByRole('heading', { name: 'Bench Press' })).toBeVisible()

  // terug klapt de sessie in, hervatten brengt hem terug
  await app.goBack()
  await app.getByLabel('Hervat sessie').click()
  await expect(app.getByRole('heading', { name: 'Bench Press' })).toBeVisible()

  const inputs = app.locator('.set-input')
  await inputs.nth(0).fill('100')
  await inputs.nth(1).fill('5')
  await app.clock.fastForward('02:00')
  await app.getByText('Klaar', { exact: true }).first().click()
  await app.getByText('Opslaan & afronden', { exact: true }).click()

  await expect(app.getByRole('heading', { name: 'Workout voltooid' })).toBeVisible()
  await expect(app.getByText('1 van 2 oefeningen gedaan')).toBeVisible()
  await expect.poll(async () => (await received(app)).some(r => r.table === 'workout_sessions')).toBe(true)
  const logs = (await received(app)).filter(r => r.table === 'logs').flatMap(r => r.rows)
  expect(logs.map(l => l.oefening_naam)).toContain('Bench Press')
})

test('offline-pagina van de app heeft een knop om opnieuw te proberen', async ({ page }) => {
  await page.goto('file://' + process.cwd() + '/native-shell/offline.html')
  await expect(page.getByRole('heading', { name: 'Geen verbinding' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Opnieuw proberen' })).toBeVisible()
})
