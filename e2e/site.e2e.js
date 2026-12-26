import { expect, test } from '@playwright/test'
import { TUBE, blow, inFrench, installMicrophone, play } from './virtualFlute.js'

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
  await page.getByRole('button', { name: 'Percer le premier trou' }).click()

  const holes = []
  for (let number = 1; number <= 5; number += 1) {
    await expect(page.getByRole('heading', { name: `Trou ${number} sur 5` })).toBeInViewport()
    const hole = { position: await readNumber(page.locator('.g-big')), diameter: await readNumber(page.locator('.g-tool strong')) }
    holes.push(hole)
    await page.getByRole('button', { name: 'C’est percé' }).click()

    const finished = page.locator('.g-verdict')
    const widen = page.getByRole('button', { name: 'C’est agrandi' })
    for (let i = 0; i < 6; i += 1) {
      await page.getByLabel('Note entendue').fill(inFrench(play(holes)))
      await page.getByRole('button', { name: 'Valider la note' }).click()
      await expect(finished.or(widen)).toBeVisible()
      if (await finished.isVisible()) break
      hole.diameter = await readNumber(page.locator('.g-big'))
      await widen.click()
    }
    await expect(finished).toHaveText('Juste.')
    await page.getByRole('button', { name: number < 5 ? `Passer au trou ${number + 1}` : 'Voir la fiche' }).click()
  }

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
  await expect(page.getByRole('button', { name: 'Percer le premier trou' })).toBeEnabled()
})

test('fait entendre la note visée', async ({ page }) => {
  await measureTube(page)
  await typeBaseNote(page)
  await page.getByRole('button', { name: 'Percer le premier trou' }).click()
  await page.getByRole('button', { name: 'C’est percé' }).click()
  await page.getByRole('button', { name: 'Entendre la note visée' }).click()
  await expect(page.getByRole('button', { name: 'Couper le son' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Entendre la note visée' })).toBeVisible()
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
