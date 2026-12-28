import { expect, test } from '@playwright/test'
import { TUBE, blow, finished, inFrench, installMicrophone, play } from './virtualFlute.js'

let errors

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  // Les durées les plus courtes proposées par le site
  await page.addInitScript(() => {
    localStorage.setItem('flutecraft-tuner', JSON.stringify({ sensitivity: 'normal', holdSeconds: 2, pauseSeconds: 2, repeat: 1, volume: 'low' }))
  })
})

test.afterEach(async ({ page }) => {
  expect(errors).toEqual([])
  // Rien ne dépasse : une page qui défile de côté est pénible sur un téléphone
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})

async function measureTube(page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'C’est ma première flûte' }).click()
  await page.getByLabel(/^Longueur/).fill(inFrench(TUBE.length))
  await page.getByLabel(/^Diamètre intérieur/).fill(inFrench(TUBE.innerDiameter))
  await page.getByLabel(/^Paroi/).fill(inFrench(TUBE.wallThickness))
  await page.getByRole('button', { name: 'Jouer la première note' }).click()
}

async function typeBaseNote(page) {
  for (const number of [1, 2, 3]) await page.getByLabel(`Essai ${number}`, { exact: true }).fill(inFrench(play([])))
}

const readNumber = async (locator) => parseFloat((await locator.innerText()).replace(',', '.'))

test('du tube à la fiche, en écrivant les notes', async ({ page }) => {
  await measureTube(page)
  await typeBaseNote(page)
  await page.getByRole('button', { name: 'Choisir la gamme' }).click()
  await page.getByRole('button', { name: 'Percer le premier trou' }).click()

  const holes = []
  for (let number = 1; number <= 5; number += 1) {
    await expect(page.getByRole('heading', { name: `Trou ${number} sur 5` })).toBeInViewport()
    const hole = { position: await readNumber(page.locator('.g-big')), diameter: await readNumber(page.locator('.g-tool strong')) }
    holes.push(hole)
    await page.getByRole('button', { name: 'C’est percé' }).click()

    const verdict = page.locator('.g-verdict')
    const widen = page.getByRole('button', { name: 'C’est agrandi' })
    for (let i = 0; i < 6; i += 1) {
      await page.getByLabel('Note entendue').fill(inFrench(play(holes)))
      await page.getByRole('button', { name: 'Valider la note' }).click()
      await expect(verdict.or(widen)).toBeVisible()
      if (await verdict.isVisible()) break
      hole.diameter = await readNumber(page.locator('.g-big'))
      await widen.click()
    }
    await expect(verdict).toHaveText('Juste.')
    await page.getByRole('button', { name: number < 5 ? `Passer au trou ${number + 1}` : 'Vérifier la flûte finie' }).click()
  }

  // Flûte finie : les trous du haut, bouchés, changent un peu les notes du bas
  await expect(page.getByRole('heading', { name: 'Rejoue ta flûte finie' })).toBeVisible()
  const notes = page.locator('.g-check-notes input')
  await expect(notes).toHaveCount(6)
  for (let open = 0; open <= 5; open += 1) {
    await notes.nth(open).fill(inFrench(play(finished(holes, open))))
    await notes.nth(open).press('Enter')
  }
  await expect(page.getByText('Toutes les notes sont justes.')).toBeVisible()
  await page.getByRole('link', { name: 'Voir la fiche' }).click()
  await expect(page.getByRole('heading', { name: 'Ta flûte est juste.' })).toBeVisible()
  await page.reload()
  await expect(page.locator('.g-sheet tbody tr')).toHaveCount(5)

  // Le lien partagé doit rouvrir la même fiche chez quelqu'un d'autre
  await page.getByRole('button', { name: 'Copier le lien' }).click()
  const link = await page.locator('.g-share input').inputValue()
  await page.evaluate(() => localStorage.clear())
  await page.goto(link)
  await expect(page.locator('.g-sheet tbody tr')).toHaveCount(5)
})

test('écoute les notes au micro, sans retoucher l’écran entre les essais', async ({ page }) => {
  await installMicrophone(page)
  await measureTube(page)
  await page.getByRole('button', { name: 'Lancer les 3 essais' }).click()
  await blow(page, play([]), 3)
  await expect(page.getByText('Souffle régulier')).toBeVisible()
  const heard = parseFloat((await page.getByLabel('Essai 1', { exact: true }).inputValue()).replace(',', '.'))
  // 1 Hz ici fait environ 5 cents
  expect(Math.abs(heard - play([]))).toBeLessThan(1)

  // Une note claire donne tout de suite le conseil, sans la valider
  await page.getByRole('button', { name: 'Choisir la gamme' }).click()
  await page.getByRole('button', { name: 'Percer le premier trou' }).click()
  const hole = { position: await readNumber(page.locator('.g-big')), diameter: await readNumber(page.locator('.g-tool strong')) }
  await page.getByRole('button', { name: 'C’est percé' }).click()
  await page.getByRole('button', { name: 'Écouter ma note' }).click()
  await blow(page, play([hole]), 1)
  await expect(page.getByText('Agrandis à')).toBeVisible()
})

test('rejoue la flûte finie en un seul appui, puis un trou trop bas', async ({ page }) => {
  await installMicrophone(page)
  const holes = [355, 306, 248, 215, 160].map((position) => ({ position, diameter: 7 }))
  const base = play(finished(holes, 0))
  const semitones = [2, 4, 7, 9, 12]
  const flute = {
    id: 'finie', updatedAt: 1, type: 'transverse', mode: 'guide', scale: 'pentatonic',
    length: '450', innerDiameter: '20', wallThickness: '3', temperature: '20', tries: Array(3).fill(inFrench(base)),
    holes: holes.map((hole, i) => ({ ...hole, frequency: base * 2 ** (semitones[i] / 12) })),
  }
  await page.addInitScript((saved) => localStorage.setItem('flutecraft-flutes', JSON.stringify({ flutes: [saved], currentId: saved.id })), flute)
  await page.goto('./#/verifier')
  await page.getByRole('button', { name: 'Tout rejouer' }).click()
  await blow(page, base, 1)
  for (const [i, hole] of flute.holes.entries()) {
    await expect(page.locator('.g-live')).toContainText(i === 0 ? 'Trou 1 ouvert' : `Trous 1 à ${i + 1} ouverts`)
    // Le trou 4 sonne 40 cents trop bas
    await blow(page, hole.frequency * (i === 3 ? 2 ** (-40 / 1200) : 1), 1)
  }
  await expect(page.getByText('Le trou 4 est un peu bas')).toBeVisible()
  await page.getByRole('button', { name: 'C’est agrandi' }).click()
  await blow(page, flute.holes[3].frequency, 1)
  await blow(page, flute.holes[4].frequency, 1)
  await expect(page.getByText('Toutes les notes sont justes.')).toBeVisible()
})

test('explique quoi faire quand le micro est refusé', async ({ page }) => {
  await page.addInitScript(() => {
    const getUserMedia = () => Promise.reject(new DOMException('refusé', 'NotAllowedError'))
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true })
  })
  await measureTube(page)
  await page.getByRole('button', { name: 'Lancer les 3 essais' }).click()
  await expect(page.getByText('Le micro est bloqué')).toBeVisible()
  await typeBaseNote(page)
  await expect(page.getByRole('button', { name: 'Choisir la gamme' })).toBeEnabled()
})

test('fait entendre la note visée', async ({ page }) => {
  await measureTube(page)
  await typeBaseNote(page)
  await page.getByRole('button', { name: 'Choisir la gamme' }).click()
  await page.getByRole('button', { name: 'Percer le premier trou' }).click()
  await page.getByRole('button', { name: 'C’est percé' }).click()
  await page.getByRole('button', { name: 'Entendre la note visée' }).click()
  await expect(page.getByRole('button', { name: 'Couper le son' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Entendre la note visée' })).toBeVisible()
})

test('montre la flûte prévue et une seule remarque dépliée au choix de la gamme', async ({ page }) => {
  await measureTube(page)
  await page.getByRole('link', { name: 'Tube' }).click()
  await page.getByLabel(/^Longueur/).fill('720')
  await page.getByRole('button', { name: 'Jouer la première note' }).click()
  // Tout juste sous la fourchette affichée : rien à signaler
  for (const number of [1, 2, 3]) await page.getByLabel(`Essai ${number}`, { exact: true }).fill('175')
  await expect(page.getByText('plus grave que prévu')).toHaveCount(0)
  await page.getByRole('button', { name: 'Choisir la gamme' }).click()
  const holes = page.locator('.g-bar-hole')
  await expect(holes).toHaveCount(5)
  await page.getByRole('button', { name: /^Majeure/ }).click()
  await expect(holes).toHaveCount(6)
  await page.getByRole('textbox', { name: /^Taille finale/ }).fill('4')
  await page.getByRole('textbox', { name: /^Taille finale/ }).press('Enter')
  await expect(page.locator('.g-notices details')).toHaveCount(2)
  await expect(page.locator('.g-notices details[open]')).toContainText('Trous petits')
  await page.getByText('Des trous très écartés').click()
  await expect(page.locator('.g-notices details[open]')).toContainText('mm entre les trous 1 et 2')
})

test('ouvre les réglages du son sans rien déplacer dans la page', async ({ page }) => {
  await measureTube(page)
  const place = () => page.evaluate(() => {
    const sheet = document.querySelector('main')
    const { left, top, width, height } = sheet.getBoundingClientRect()
    return [left, top, width, height, getComputedStyle(sheet, '::before').height, document.documentElement.scrollHeight]
  })
  // Pas avant que la page du tube ait laissé la place
  await expect(page.getByRole('button', { name: 'Réglages du son' })).toBeVisible()
  const before = await place()
  // La feuille descend jusqu'en bas de l'écran
  expect(before[1] + before[3]).toBeGreaterThanOrEqual(page.viewportSize().height - 1)
  await page.getByRole('button', { name: 'Réglages du son' }).click()
  await page.getByRole('dialog').getByRole('button', { name: '5 s' }).click()
  expect(await place()).toEqual(before)
  await page.getByRole('dialog').getByRole('button', { name: 'Fermer' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
})

test('l’Atelier calcule les trous et annule une modification', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'J’en ai déjà fait' }).click()
  await page.getByLabel(/^Longueur/).fill(inFrench(TUBE.length))
  await page.getByLabel('Ø intérieur').fill(inFrench(TUBE.innerDiameter))
  await page.getByLabel(/^Paroi/).fill(inFrench(TUBE.wallThickness))
  await page.getByLabel(/^Note du tube nu/).fill(inFrench(play([])))
  const planned = page.locator('.g-holes .g-planned')
  await expect(planned).toHaveCount(5)
  const position = await readNumber(planned.first())
  const field = page.getByLabel('Note jouée (Hz), trou 1')
  await field.fill(inFrench(play([{ position, diameter: 4.5 }])))
  await field.press('Enter')
  await expect(page.getByText(/^Agrandir à/)).toBeVisible()
  await page.getByRole('button', { name: 'Annuler la dernière modification' }).click()
  await expect(field).toHaveValue('')
})
