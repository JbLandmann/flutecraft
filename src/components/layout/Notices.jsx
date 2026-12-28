import { useState } from 'react'

/**
 * Remarques qui n'empêchent pas de continuer : [{ key, title, text, action }]. Une ligne
 * chacune, une seule dépliée à la fois, la première d'abord : empilées, elles ne se lisent plus.
 */
function Notices({ items }) {
  // Remarque dépliée à la main ; null : toutes repliées. La liste change avec la flûte.
  const [chosen, setChosen] = useState()
  if (items.length === 0) return null
  const opened = chosen === null || items.some(({ key }) => key === chosen) ? chosen : items[0].key

  return (
    <div className="g-notices">
      {items.map(({ key, title, text, action }) => (
        <details key={key} open={key === opened}>
          <summary
            onClick={(event) => {
              event.preventDefault()
              setChosen(key === opened ? null : key)
            }}
          >
            {title}
          </summary>
          <p>{text}</p>
          {action && <button type="button" className="g-second" onClick={action.run}>{action.label}</button>}
        </details>
      ))}
    </div>
  )
}

export default Notices
