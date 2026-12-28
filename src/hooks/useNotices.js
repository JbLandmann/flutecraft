import { useTranslation } from 'react-i18next'
import { setRemainingDiameters } from '../flute/edit'
import { readBaseNote, readTube } from '../flute/flute'
import { planHoles } from '../flute/plan'
import { findMisheardHole, findSizeProblems, findWideGaps, smallestFittingDiameter } from '../flute/planProblems'
import { expectedBaseRange, judgeBaseNote } from '../flute/tube'

// Note du tube nu étonnante pour sa longueur
export function useBaseNotices() {
  const { t } = useTranslation()
  return (flute) => {
    const surprise = judgeBaseNote(flute)
    if (!surprise) return []
    const { low, high } = expectedBaseRange(flute)
    const values = {
      frequency: Math.round(readBaseNote(flute).frequency), low: Math.round(low), high: Math.round(high), length: readTube(flute).length,
    }
    return [{ key: surprise, title: t(`guide.problem.${surprise}_title`, values), text: t(`guide.problem.${surprise}`, values) }]
  }
}

// Trous qui ne trouveront pas leur place : le dire avant de percer
export function usePlaceNotices(onChange) {
  const { t } = useTranslation()
  return (flute) => {
    const holes = planHoles(flute)
    const values = { fitting: holes.filter((hole) => hole.position !== null).length, total: holes.length }
    if (values.fitting === values.total) return []
    const title = t('guide.problem.place_title', values)
    const misheard = findMisheardHole(flute)
    if (misheard) return [{ key: 'place', title, text: t('guide.problem.misheard', { ...values, number: misheard.number }) }]
    const diameter = smallestFittingDiameter(flute)
    if (!diameter) return [{ key: 'place', title, text: t('guide.problem.no_room', values) }]
    return [{
      key: 'place',
      title,
      text: t('guide.problem.holes_small', { ...values, diameter }),
      action: { label: t('guide.problem.fix_small', { diameter }), run: () => onChange(setRemainingDiameters(flute, diameter)) },
    }]
  }
}

// Tailles et écarts à vérifier : une remarque par sorte, avec tous les trous concernés
export function useSizeNotices() {
  const { t, i18n } = useTranslation()
  return (flute) => {
    const list = new Intl.ListFormat(i18n.language)
    const problems = findSizeProblems(flute)
    const sized = problems.filter(({ kind }) => kind !== 'close').map(({ kind, numbers, diameter }) => ({
      key: kind,
      title: t(`size.problem.${kind}_title`, { count: numbers.length, numbers: list.format(numbers.map(String)), diameter }),
      text: t(`size.problem.${kind}`, { count: numbers.length }),
    }))
    const pair = (number, next) => t('size.problem.pair', { number, next })
    const close = problems.filter(({ kind }) => kind === 'close')
    if (close.length > 0) {
      sized.push({
        key: 'close',
        title: t('size.problem.close_title'),
        text: t('size.problem.close', { pairs: list.format(close.map(({ numbers }) => pair(...numbers))) }),
      })
    }
    const gaps = findWideGaps(flute)
    if (gaps.length > 0) {
      sized.push({
        key: 'gap',
        title: t('size.problem.gap_title'),
        text: t('size.problem.gap', { gaps: list.format(gaps.map(({ gap, number }) => `${gap} mm ${pair(number, number + 1)}`)) }),
      })
    }
    return sized
  }
}
