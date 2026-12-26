import { useTranslation } from 'react-i18next'

// Explique une mesure impossible et propose la correction quand elle se devine
function TubeProblem({ problem, onFix }) {
  const { t } = useTranslation()
  return (
    <div className="g-problem" role="status">
      <p className="g-warning">{t(`guide.problem.${problem.kind}`, problem.fix)}</p>
      {problem.fix && (
        <button type="button" className="g-second" onClick={() => onFix(problem.fix)}>{t(problem.kind === 'thin' ? 'guide.problem.fix_thin' : 'guide.problem.fix', problem.fix)}</button>
      )}
    </div>
  )
}

export default TubeProblem
