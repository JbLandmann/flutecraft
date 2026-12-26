import { useOutletContext } from 'react-router-dom'
import Explanation from '../../components/Site/Explanation'

// Explication d'une étape, masquable par ceux qui savent déjà
function Why({ topic }) {
  const { explain } = useOutletContext()
  return explain ? <Explanation topic={topic} /> : null
}

export default Why
