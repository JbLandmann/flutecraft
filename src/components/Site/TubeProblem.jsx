import { useTranslation } from 'react-i18next'

const FIXES = { unit: 'fix', thin: 'fix_thin', fahrenheit: 'fix_fahrenheit', swap_length: 'fix_swap', swap_wall: 'fix_swap' }

// Explique une mesure impossible et propose la correction quand elle se devine
function TubeProblem({ problem, onFix }) {
  const { t } = useTranslation()
  return (
    <div className="g-problem" role="status">
      <p className="g-warning">{t(`guide.problem.${problem.kind}`, problem.fix)}</p>
      {problem.fix && (
        <button type="button" className="g-second" onClick={() => onFix(problem.fix)}>{t(`guide.problem.${FIXES[problem.kind]}`, problem.fix)}</button>
      )}
    </div>
  )
}

export default TubeProblem
