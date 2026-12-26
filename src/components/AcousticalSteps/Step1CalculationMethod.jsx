import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import InputGroup from '../InputGroup/InputGroup'

function Step1CalculationMethod({ fluteType, onFluteTypeChange }) {
  const { t } = useTranslation()

  const recap = fluteType === 'transverse' 
    ? t('step1_transverse_hint')
    : t('step1_duct_hint')

  return (
    <div className="input-section">
      <h3>{t('step1_title')}</h3>
      <div className="input-grid">
        <InputGroup label={t('step1_method_label')}>
          <select 
            value={fluteType} 
            onChange={(e) => onFluteTypeChange(e.target.value)}
          >
            <option value="transverse">{t('step1_transverse')}</option>
            <option value="duct">{t('step1_duct')}</option>
          </select>
        </InputGroup>
      </div>
      
      <div style={{ marginTop: '20px', paddingTop: '10px', padding: '15px', background: '#e8dcc8', borderRadius: '8px' }}>
        {recap}
      </div>
    </div>
  )
}

export default Step1CalculationMethod
