import { test, expect, received, nav } from './fixtures'

test.beforeEach(async ({ page, errors }) => {
  page.on('pageerror', (e) => errors.push(e.message))
})
test.afterEach(async ({ errors }) => {
  expect(errors, 'geen JavaScript-fouten in de pagina').toEqual([])
})

const DAGEN = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag']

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

  // één lege rij, vorige keer in grijs; alleen reps typen neemt dat gewicht over
  await expect(app.locator('.last-time')).toContainText('100×5')
  await expect(app.locator('.set-row')).toHaveCount(1)
  await expect(app.getByLabel('Gewicht set 1')).toHaveAttribute('placeholder', '100')
  await app.getByLabel('Reps set 1').fill('5')
  await expect(app.getByLabel('Gewicht set 1')).toHaveValue('100')
  // een lege rij die je niet gebruikt telt niet mee
  await app.getByRole('button', { name: 'Set toevoegen' }).click()
  await app.clock.fastForward('02:00')
  await app.getByText('Klaar', { exact: true }).first().click()
  await app.getByText('Opslaan & afronden', { exact: true }).click()

  await expect(app.getByRole('heading', { name: 'Workout voltooid' })).toBeVisible()
  await expect(app.getByText('1 van 2 oefeningen gedaan')).toBeVisible()
  await expect.poll(async () => (await received(app)).some(r => r.table === 'workout_sessions')).toBe(true)
  const logs = (await received(app)).filter(r => r.table === 'logs').flatMap(r => r.rows)
  expect(logs).toHaveLength(1)
  expect(logs[0].oefening_naam).toBe('Bench Press')
  expect(logs[0].sets_data).toEqual([expect.objectContaining({ gewicht: 100, reps: 5 })])
})

test('gepland schema wisselen; na afronden komt het niet terug', async ({ app }) => {
  await app.getByRole('button', { name: 'Inplannen' }).click()
  await app.locator('.plan-list button', { hasText: 'Push A' }).click()
  await expect(app.locator('.plan-card h2')).toHaveText('Push A')
  await app.getByRole('button', { name: 'Ander schema kiezen' }).click()
  await app.locator('.plan-list button', { hasText: 'Benen' }).click()
  await expect(app.locator('.plan-card h2')).toHaveText('Benen')
  // wisselen past de planning aan, hij zet er geen tweede bij
  expect((await received(app)).filter(r => r.table === 'workout_schedule')).toHaveLength(1)

  await app.getByRole('button', { name: 'Start training' }).click()
  await app.getByLabel('Gewicht set 1').fill('130')
  await app.getByLabel('Reps set 1').fill('5')
  await app.getByText('Klaar', { exact: true }).first().click()
  await app.getByText('Opslaan & afronden', { exact: true }).click()
  await expect(app.getByRole('heading', { name: 'Workout voltooid' })).toBeVisible()
  await app.reload()
  await expect(app.getByText('Niets gepland')).toBeVisible()
})

test('sets loggen: tip van vandaag, opwarmhulp, set erbij en eruit', async ({ app }) => {
  await app.getByRole('button', { name: 'Inplannen' }).click()
  await app.locator('.plan-list button', { hasText: 'Push A' }).click()
  await app.getByRole('button', { name: 'Start training' }).click()
  await expect(app.locator('.last-tip')).toContainText('102,5 kg × 5')
  await app.getByRole('button', { name: 'Opwarmen', exact: true }).click()
  await expect(app.locator('.wu-steps')).toContainText('60')
  await expect(app.locator('.set-row')).toHaveCount(1) // de opwarmhulp zet niets in je sets

  await app.getByLabel('Gewicht set 1').fill('102,5')
  await app.getByLabel('Reps set 1').fill('5')
  const erbij = app.getByRole('button', { name: 'Set toevoegen' })
  await erbij.click()
  await app.getByLabel('Gewicht set 2').fill('90')
  await app.getByLabel('Reps set 2').fill('9')
  await erbij.click()
  await app.getByLabel('Gewicht set 3').fill('50')
  await app.getByRole('button', { name: 'Verwijder set 3' }).click()
  await app.getByRole('button', { name: /^Volgende:/ }).click()

  await expect.poll(async () => (await received(app)).filter(r => r.table === 'logs').length).toBe(1)
  const [log] = (await received(app)).find(r => r.table === 'logs')!.rows
  expect(log.sets_data).toEqual([{ gewicht: 102.5, reps: 5, type: 'work' }, { gewicht: 90, reps: 9, type: 'work' }])
})

test('een log dichttikken terwijl je hem aanpast bewaart je wijziging', async ({ app }) => {
  await app.getByText('Zelf loggen', { exact: true }).click()
  await app.getByLabel('Oefening').fill('Dead')
  await app.getByRole('button', { name: /Deadlift/ }).first().click()
  await app.locator('.set-input').nth(0).fill('140')
  await app.locator('.set-input').nth(1).fill('5')
  await app.getByRole('button', { name: 'Opslaan', exact: true }).click()

  const card = app.locator('.card', { hasText: 'Deadlift' }).filter({ hasText: 'top' }).last()
  await expect(card).toContainText('top 140 kg')
  await card.getByText('Deadlift').first().click()
  await card.locator('.set-input').first().fill('150')
  await card.getByText('Deadlift').first().click()
  await expect(card).toContainText('top 150 kg')
  await expect(app.locator('.today-stats')).toContainText('750')
  await app.getByRole('button', { name: 'Ongedaan' }).last().click()
  await expect(card).toContainText('top 140 kg')
})

test('geleide sessie: app herstart en terugbladeren kosten je geen sets', async ({ app }) => {
  await nav(app, 'Profiel')
  await app.getByText("Schema's", { exact: true }).first().click()
  await app.getByText('Push A', { exact: true }).first().click()
  await app.getByText('Start nu', { exact: true }).first().click()

  // oefening 2 invullen, terug naar 1 en dan sluit de telefoon de app
  await app.getByRole('button', { name: 'Oefening 1 van 2' }).click()
  await app.locator('.gs-list .list-row').nth(1).click()
  await expect(app.getByRole('heading', { name: 'Triceps Pushdown' })).toBeVisible()
  await app.getByLabel('Gewicht set 1').fill('32,5')
  await app.getByLabel('Reps set 1').fill('12')
  await app.getByRole('button', { name: 'Vorige oefening' }).click()
  await expect(app.getByRole('heading', { name: 'Bench Press' })).toBeVisible()
  await app.reload()

  await expect(app.getByRole('heading', { name: 'Bench Press' })).toBeVisible()
  await app.locator('.gs-top').getByRole('button', { name: 'Klaar' }).click()
  await app.getByRole('button', { name: 'Opslaan & afronden' }).click()
  await expect(app.getByRole('heading', { name: 'Workout voltooid' })).toBeVisible()
  const logs = (await received(app)).filter(r => r.table === 'logs').flatMap(r => r.rows)
  expect(logs).toHaveLength(1)
  expect(logs[0].oefening_naam).toBe('Triceps Pushdown')
  expect(logs[0].sets_data).toEqual([expect.objectContaining({ gewicht: 32.5, reps: 12 })])
})

test('zelf loggen: wat je invulde staat er nog na een ander tabblad', async ({ app }) => {
  await app.getByText('Zelf loggen', { exact: true }).click()
  await app.getByLabel('Oefening').fill('Dead')
  await app.getByRole('button', { name: /Deadlift/ }).first().click()
  await app.getByLabel('Gewicht set 1').fill('140')
  await nav(app, 'Coach')
  await expect(app.locator('.today-stats')).toHaveCount(0)
  await app.goBack()
  await expect(app.getByLabel('Oefening', { exact: true })).toHaveValue('Deadlift')
  await expect(app.getByLabel('Gewicht set 1')).toHaveValue('140')
})

test('coach: vraag, opzoeken, antwoord met opmaak, en opnieuw proberen na een storing', async ({ app }) => {
  const asked: Record<string, unknown>[] = []
  await app.route('**/api/chat', async route => {
    asked.push(route.request().postDataJSON())
    const lines = asked.length === 1
      ? [{ t: 'error', v: 'De coach is nu te druk.' }]
      : [{ t: 'status', v: 'Zoekt in je logs' }, { t: 'model', tier: 'free', model: 'test' }, { t: 'text', v: 'Pak **100 kg' }, { t: 'text', v: ' × 5**.\n\n1. Bench\n2. Fly' }]
    await route.fulfill({ contentType: 'application/x-ndjson', body: lines.map(l => JSON.stringify(l) + '\n').join('') })
  })
  await nav(app, 'Coach')
  await expect(app.getByRole('button', { name: 'Analyseer mijn week' })).toBeVisible()
  await app.getByLabel('Bericht aan je coach').last().fill('Wat pak ik vandaag?')
  await app.getByRole('button', { name: 'Versturen' }).click()
  await expect(app.getByText('De coach is nu te druk.')).toBeVisible()
  await app.getByRole('button', { name: 'Opnieuw proberen' }).click()
  await expect(app.locator('.chat-text strong')).toHaveText('100 kg × 5')
  await expect(app.locator('.chat-text ol li')).toHaveText(['Bench', 'Fly'])
  await expect(app.getByText('De coach is nu te druk.')).toHaveCount(0)
  expect(asked[1]).toMatchObject({ v: 2, message: 'Wat pak ik vandaag?', history: [] })
  // vraag en antwoord elk één keer bewaard, de storing niet
  const saved = (await received(app)).filter(r => r.table === 'chat_messages').flatMap(r => r.rows)
  expect(saved.map(m => m.role)).toEqual(['user', 'titan'])
})

test('coach maakt je week: vragenlijstje, in je app zetten en trainen', async ({ app }) => {
  let vraag = ''
  await app.route('**/api/chat', async route => {
    vraag = route.request().postDataJSON().message
    const week = DAGEN.map(d => `${d}: Coachdag\n- Bench Press | 4x6-8\n- Squat | 3x10`).join('\n')
    await route.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'text', v: `Zo dan.\n\n\`\`\`week\n${week}\n\`\`\`` }) + '\n' })
  })
  await nav(app, 'Coach')
  await app.getByRole('button', { name: /^Maak mijn week/ }).click()
  const form = app.getByRole('dialog', { name: 'Weekschema maken' })
  for (const d of DAGEN) {
    const knop = form.getByRole('button', { name: d.toLowerCase(), exact: true })
    if (await knop.getAttribute('aria-pressed') === 'false') await knop.click()
  }
  await form.getByRole('radio', { name: 'Meer spier' }).click()
  await form.getByRole('radio', { name: '45' }).click()
  await form.getByRole('button', { name: 'Maak mijn week' }).click()

  await app.getByRole('button', { name: 'Zet in mijn week' }).click()
  await expect(app.getByText('Dit is je week')).toBeVisible()
  expect(vraag).toBe('Maak een weekschema voor me op maandag, dinsdag, woensdag, donderdag, vrijdag, zaterdag en zondag. Doel: meer spiermassa. Hooguit 45 minuten per training.')
  const rows = async (t: string) => (await received(app)).filter(r => r.table === t).flatMap(r => r.rows)
  // zeven keer dezelfde training is één schema
  expect(await rows('templates')).toHaveLength(1)
  expect((await rows('template_oefeningen')).map(r => [r.oefening_naam, r.doel])).toEqual([['Bench Press', '4 × 6-8'], ['Squat', '3 × 10']])
  expect((await rows('recurring_schedule')).map(r => r.day_of_week)).toEqual([1, 2, 3, 4, 5, 6, 7])

  // meteen op het startscherm, met de sets en reps in de training
  await app.locator('nav button').nth(1).click()
  await app.getByRole('button', { name: 'Start training' }).click()
  await expect(app.getByRole('heading', { name: 'Coachdag' })).toBeVisible()
  await expect(app.getByText('Doel: 4 × 6-8')).toBeVisible()
  await expect(app.getByLabel(/^Gewicht set/)).toHaveCount(1)
})

test('coachweek ongedaan maken zet je oude week terug', async ({ app }) => {
  await app.route('**/api/chat', route => route.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'text', v: '```week\nMaandag: Coachdag\n- Squat | 3x10\n```' }) + '\n' }))
  await nav(app, 'Coach')
  await app.getByLabel('Bericht aan je coach').last().fill('Maak een week')
  await app.getByRole('button', { name: 'Versturen' }).click()
  await app.getByRole('button', { name: 'Zet in mijn week' }).click()
  await app.getByRole('button', { name: 'Maak ongedaan' }).click()
  await expect(app.getByText('Je oude week staat er weer')).toBeVisible()
  await expect(app.getByRole('button', { name: 'Zet in mijn week' })).toBeEnabled()
})

test('wachtwoord vergeten: herstelmail aanvragen', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('E-mailadres').fill('demo@example.com')
  await page.getByRole('button', { name: 'Wachtwoord vergeten?' }).click()
  await page.getByRole('button', { name: 'Stuur link' }).click()
  await expect(page.getByText(/krijg je een mail met een link/)).toBeVisible()
})

test('Wrapped: verhaal loopt vanzelf door, deelkaart en terugknop', async ({ app }) => {
  await nav(app, 'Profiel')
  await app.getByText(/^Wrapped \d{4}$/).click()
  const story = app.getByRole('dialog', { name: /TITAN Wrapped/ })
  await expect(story).toBeVisible()
  await expect(story.getByText('Tik om te beginnen')).toBeVisible()

  // het intro gaat vanzelf door naar de eerste dia (of naar "nog niks gelogd"
  // als de testdata net buiten het Wrapped-jaar valt, begin januari)
  const first = story.getByText(/^(Trainingsdagen|Nog niks gelogd dit jaar)$/)
  await expect(first).toBeVisible({ timeout: 8000 })

  if (await story.getByText('Trainingsdagen', { exact: true }).count()) {
    await expect(story.locator('.wr-lead').first()).toContainText('dagen stond je in de gym')
    // tik rechts = verder, tik links = terug
    const box = (await story.boundingBox())!
    await app.mouse.click(box.width * 0.8, box.height * 0.6)
    await expect(story.getByText('Trainingsdagen', { exact: true })).toHaveCount(0)
    await app.mouse.click(box.width * 0.1, box.height * 0.6)
    await expect(story.getByText('Trainingsdagen', { exact: true })).toBeVisible()
    for (let i = 0; i < 12 && !(await story.locator('.wr-share').count()); i++) {
      await app.keyboard.press('ArrowRight')
      await app.waitForTimeout(150)
    }
    await expect(story.getByRole('img', { name: /Jouw TITAN Wrapped/ })).toBeVisible()
    await expect(story.getByRole('button', { name: 'Delen' })).toBeEnabled()
    await story.getByRole('button', { name: 'Opnieuw bekijken' }).tap()
    await expect(story.getByText('Trainingsdagen', { exact: true })).toBeVisible()
  }

  // terug sluit het verhaal, het profiel blijft staan
  await app.goBack()
  await expect(story).toHaveCount(0)
  await expect(app.getByText(/^Wrapped \d{4}$/)).toBeVisible()

  // in het seizoen blijft Wrapped op home staan om opnieuw te bekijken
  const m = new Date().getMonth()
  if (m === 11 || m === 0) {
    await app.goBack() // profiel → home
    await app.getByRole('button', { name: /opnieuw$/ }).click()
    await expect(story).toBeVisible()
  }
})

test('spierkaart: kaart op profiel, spier aantikken, terug', async ({ app }) => {
  await nav(app, 'Profiel')
  const card = app.getByRole('button', { name: 'Open je spierkaart' })
  await expect(card).toContainText('Spieren')
  await card.click()
  await expect(app.getByRole('heading', { name: 'Spierkaart' })).toBeVisible()

  // borst via de lijst: detail toont de bench press van 2 dagen geleden
  await app.locator('.mm-li', { hasText: 'Borst' }).click()
  const detail = app.getByRole('status').filter({ hasText: 'Borst' })
  await expect(detail).toContainText('Bench Press')
  await detail.getByRole('button', { name: 'Sluiten' }).click()
  await expect(detail).toHaveCount(0)

  await app.goBack()
  await expect(app.getByRole('heading', { name: 'Spierkaart' })).toHaveCount(0)
  await expect(card).toBeVisible()
})

test('afstelling per machine: opslaan, terugzien en aanpassen', async ({ app }) => {
  await app.getByText('Zelf loggen', { exact: true }).click()
  await app.getByLabel('Oefening').fill('Leg Ext')
  await app.getByRole('button', { name: /Leg Extension \(Machine\)/ }).click()

  // nog niks opgeslagen: knop met de plekken van deze machine
  await app.getByRole('button', { name: /Afstelling opslaan/ }).click()
  const sheet = app.getByRole('dialog', { name: /Afstelling Leg Extension/ })
  await expect(sheet.getByRole('textbox', { name: 'Plek', exact: true })).toHaveCount(3) // rugleuning, pad, bereik
  for (let i = 0; i < 4; i++) await sheet.getByRole('button', { name: 'Rugleuning hoger' }).click()
  await sheet.getByRole('textbox', { name: 'Pad stand' }).fill('6')
  await sheet.getByRole('button', { name: 'Opslaan' }).click()
  await expect(sheet).toHaveCount(0)

  await expect.poll(async () => (await received(app)).filter(r => r.table === 'machine_settings').length).toBe(1)
  const [row] = (await received(app)).find(r => r.table === 'machine_settings')!.rows
  expect(row.oefening_naam).toBe('Leg Extension (Machine)')
  expect(row.settings).toEqual([{ label: 'Rugleuning', value: '4' }, { label: 'Pad', value: '6' }]) // lege "bereik" valt weg

  // strook toont de stand; tikken opent hem weer, terugknop sluit
  const strip = app.getByRole('button', { name: /Afstelling: Rugleuning 4 · Pad 6/ })
  await expect(strip).toBeVisible()
  await strip.click()
  await expect(sheet.getByRole('textbox', { name: 'Rugleuning stand' })).toHaveValue('4')
  await app.goBack()
  await expect(sheet).toHaveCount(0)
  await expect(strip).toBeVisible()

  // vrije gewichten krijgen geen afstelling
  await app.getByLabel('Oefening', { exact: true }).fill('Dead')
  await app.getByRole('button', { name: /Deadlift/ }).first().click()
  await expect(app.getByRole('button', { name: /Afstelling/ })).toHaveCount(0)
})

test('cardio per apparaat: twee sessies op één dag', async ({ app }) => {
  const card = app.locator('.card', { has: app.locator('.row-title', { hasText: /^Cardio$/ }) })
  await card.scrollIntoViewIfNeeded()
  await card.getByRole('button', { name: 'Stairmaster toevoegen' }).click()
  const sheet = app.getByRole('dialog', { name: /^Cardio: / })
  await expect(sheet.getByRole('textbox')).toHaveCount(2) // minuten + niveau
  await sheet.getByRole('button', { name: '15 min' }).click()
  await sheet.getByRole('textbox', { name: 'Niveau' }).fill('8')
  await sheet.getByRole('button', { name: 'Stairmaster opslaan' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(card.getByText('Stairmaster · 15 min')).toBeVisible()

  // tweede sessie, ander apparaat: andere velden
  await card.getByRole('button', { name: /Sessie/ }).click()
  await sheet.getByRole('radio', { name: 'Loopband' }).click()
  await expect(sheet.getByRole('textbox')).toHaveCount(3) // minuten, km/u, helling
  await sheet.getByRole('textbox', { name: 'Minuten' }).fill('20')
  await sheet.getByRole('textbox', { name: 'Km/u' }).fill('5,5')
  await expect(sheet.getByText('≈ 1,8 km')).toBeVisible()
  await sheet.getByRole('button', { name: 'Loopband opslaan' }).click()
  await expect(card.getByText('2 sessies · 35 min')).toBeVisible()

  const rows = (await received(app)).filter(r => r.table === 'cardio_logs').flatMap(r => r.rows)
  expect(rows).toEqual([
    expect.objectContaining({ soort: 'stairmaster', duur_min: 15, niveau: 8, snelheid: null }),
    expect.objectContaining({ soort: 'loopband', duur_min: 20, snelheid: 5.5, niveau: null }),
  ])
})

/** Een War Room-programma met één gewone fase die vandaag loopt. */
const warRoomConfig = () => {
  const day = (off: number) => { const x = new Date(); x.setDate(x.getDate() + off); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
  return [{
    id: 1, username: 'Demo',
    config: {
      exercise: 'Bench Press', category: 'Borst', goal: 130, baseWeight: 100, targetDate: day(30),
      phases: [
        { name: 'Opbouw', kind: 'normal', startDate: day(-5), endDate: day(29), topSingle: 110, workWeight: 100, workSets: 3, workReps: '5-8', focus: '', accessory: 'Triceps Pushdown', accSets: '2 sets x 12 reps', accDesc: '' },
        { name: 'Boss', kind: 'boss', startDate: day(30), endDate: day(30), topSingle: 130, workWeight: 0, workSets: 0, workReps: '0', focus: '', accessory: '', accSets: '', accDesc: '' },
      ],
    },
  }]
}

test('War Room: elke set met de juiste reps, extra oefening apart', async ({ app }) => {
  await app.route('**/rest/v1/war_room_config*', r => {
    const one = (r.request().headers().accept || '').includes('vnd.pgrst.object')
    const rows = warRoomConfig()
    return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(one ? rows[0] : rows) })
  })
  await nav(app, 'Profiel')
  await app.getByText('War Room', { exact: true }).first().click()
  await expect(app.getByRole('heading', { name: 'Opbouw' })).toBeVisible()
  const done = app.getByRole('button', { name: 'Stap voltooid' })
  for (let i = 0; i < 5; i++) await done.click()

  // volume: eerste set liep beter dan gepland
  await app.getByLabel('Reps set 1').fill('8')
  await done.click()
  await done.click()
  await app.getByRole('button', { name: 'Training opslaan' }).click()

  await expect.poll(async () => (await received(app)).filter(r => r.table === 'logs').length).toBe(2)
  const logs = (await received(app)).filter(r => r.table === 'logs').flatMap(r => r.rows)
  const kort = (l: Record<string, unknown>) => (l.sets_data as { gewicht: number; reps: number }[]).map(s => `${s.gewicht}x${s.reps}`)
  expect(logs.map(l => l.oefening_naam)).toEqual(['Bench Press', 'Triceps Pushdown'])
  expect(kort(logs[0])).toEqual(['20x20', '50x8', '75x3', '95x1', '110x1', '100x8', '100x5', '100x5'])
  expect(kort(logs[1])).toHaveLength(2)
})

test('geleide sessie: oefening wisselen en het schema blijft gelijk', async ({ app }) => {
  await nav(app, 'Profiel')
  await app.getByText("Schema's", { exact: true }).first().click()
  await app.getByText('Push A', { exact: true }).first().click()
  await app.getByText('Start nu', { exact: true }).first().click()
  await expect(app.getByRole('heading', { name: 'Bench Press' })).toBeVisible()

  await app.getByRole('button', { name: /wisselen voor een andere/ }).click()
  await app.getByLabel('Zoek oefening').fill('dead')
  await app.locator('.xp-list .list-row').first().click()
  await expect(app.getByRole('heading', { name: 'Deadlift' })).toBeVisible()
  await app.getByLabel('Gewicht set 1').fill('140')
  await app.getByLabel('Reps set 1').fill('5')
  await app.locator('.gs-top').getByRole('button', { name: 'Klaar' }).click()
  await app.getByRole('button', { name: 'Opslaan & afronden' }).click()
  await expect(app.getByRole('heading', { name: 'Workout voltooid' })).toBeVisible()

  const got = await received(app)
  expect(got.filter(r => r.table === 'logs').flatMap(r => r.rows).map(l => l.oefening_naam)).toEqual(['Deadlift'])
  expect(got.filter(r => r.table === 'template_oefeningen')).toHaveLength(0)
})

test('schema bewerken: mislukt opslaan laat het oude schema staan', async ({ app }) => {
  const deleted: string[] = []
  await app.route('**/rest/v1/template_oefeningen*', r => {
    if (r.request().method() === 'DELETE') deleted.push(r.request().url())
    return r.request().method() === 'POST'
      ? r.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{"message":"boom"}' })
      : r.fallback()
  })
  await nav(app, 'Profiel')
  await app.getByText("Schema's", { exact: true }).first().click()
  await app.getByText('Push A', { exact: true }).first().click()
  await app.getByRole('button', { name: 'Bewerk' }).click()
  await app.getByRole('button', { name: /Schema opslaan/ }).click()
  await expect(app.getByText('Opslaan mislukt. Je oude schema staat er nog')).toBeVisible()
  expect(deleted).toEqual([])
})

test('uitloggen zonder internet waarschuwt voor sets die nog niet verstuurd zijn', async ({ app, context }) => {
  await app.getByText('Zelf loggen', { exact: true }).click()
  await app.getByLabel('Oefening').fill('Dead')
  await app.getByRole('button', { name: /Deadlift/ }).first().click()
  await app.getByLabel('Gewicht set 1').fill('140')
  await app.getByLabel('Reps set 1').fill('5')
  await context.setOffline(true)
  await app.getByRole('button', { name: 'Opslaan', exact: true }).click()
  await expect(app.getByText('Deadlift opgeslagen')).toBeVisible()

  await app.locator('.avatar').click()
  await app.locator('.menu-row', { hasText: 'Uitloggen' }).click()
  await expect(app.getByText('Nog niet alles verstuurd')).toBeVisible()
  await app.getByRole('button', { name: 'Blijf ingelogd' }).click()
  await context.setOffline(false)
  await expect.poll(async () => (await received(app)).filter(r => r.table === 'logs').length).toBe(1)
})

test('offline-pagina van de app heeft een knop om opnieuw te proberen', async ({ page }) => {
  await page.goto('file://' + process.cwd() + '/native-shell/offline.html')
  await expect(page.getByRole('heading', { name: 'Geen verbinding' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Opnieuw proberen' })).toBeVisible()
})

test.describe('met service worker', () => {
  test.use({ serviceWorkers: 'allow' })

  test('schermen die je nog niet opende werken ook zonder internet', async ({ app, context }) => {
    // eerst haalt de app alle schermen op de achtergrond op
    await expect.poll(() => app.evaluate(async () => {
      let n = 0
      for (const k of await caches.keys()) if (k.includes('static')) n += (await (await caches.open(k)).keys()).length
      return n
    }), { timeout: 20_000 }).toBeGreaterThan(20)
    await context.setOffline(true)
    await nav(app, 'Profiel')
    await app.getByRole('button', { name: /^Kalender/ }).click()
    await expect(app.getByRole('heading', { name: 'Kalender' })).toBeVisible()
    await context.setOffline(false)
  })
})
