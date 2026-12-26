import { createContext, useContext } from 'react'

export const FlutesContext = createContext(null)

/**
 * Flûtes gardées dans le navigateur.
 * `current` est la flûte ouverte ; elle n'entre dans la liste qu'à la première saisie.
 */
export const useFlutes = () => useContext(FlutesContext)
