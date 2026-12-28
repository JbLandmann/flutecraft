import { useBaseNotices, usePlaceNotices } from '../../hooks/useNotices'
import Notices from '../layout/Notices'

/**
 * Note du tube nu étonnante, et trous qui ne trouveront pas leur place.
 * `only` : 'note' ou 'holes' pour ne montrer que l'un des deux, là où il se corrige.
 */
function BaseProblem({ flute, only, onChange }) {
  const baseNotices = useBaseNotices()
  const placeNotices = usePlaceNotices(onChange)
  const items = [
    ...(only === 'holes' ? [] : baseNotices(flute)),
    ...(only === 'note' ? [] : placeNotices(flute)),
  ]
  return <div role="status" className="g-status"><Notices items={items} /></div>
}

export default BaseProblem
