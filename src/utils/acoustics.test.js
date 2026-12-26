/**
 * Le calcul est comparé à de vraies flûtes, dont les trous et les notes jouées ont
 * été mesurés et publiés par WWIDesigner : https://github.com/edwardkort/WWIDesigner
 */
import { describe, it, expect } from 'vitest';
import {
  calculateEffectiveLength,
  calculateEmbouchureCorrection,
  calculateSpeedOfSound,
  solveHolePosition,
} from './acoustics.js';
import flutes from './__fixtures__/measuredFlutes.json';

const flute = { length: 450, innerDiameter: 20, wallThickness: 3, temperature: 20 };
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const share = (values, limit) => values.filter((v) => v <= limit).length / values.length;

// Écart en cents entre la note prédite et la note jouée
function centsError(playedFrequency, holes, tube, correction) {
  let low = playedFrequency * 0.85;
  let high = playedFrequency * 1.15;
  while (high - low > 0.001) {
    const f = (low + high) / 2;
    if (calculateEmbouchureCorrection(f, holes, tube) > correction) low = f;
    else high = f;
  }
  return 1200 * Math.log2(low / playedFrequency);
}

function errorsOnRealFlutes({ recalibrate }) {
  return flutes.flatMap((real) => {
    const fingering = (openCount) => real.holes.map((hole, i) => ({ ...hole, closed: i >= openCount }));
    let correction = calculateEmbouchureCorrection(real.baseFrequency, fingering(0), real);
    return real.holes.flatMap((hole, i) => {
      if (!hole.frequency) return [];
      const holes = fingering(i + 1);
      const error = Math.abs(centsError(hole.frequency, holes, real, correction));
      if (recalibrate) correction = calculateEmbouchureCorrection(hole.frequency, holes, real);
      return [error];
    });
  });
}

describe('vraies flûtes mesurées', () => {
  it('couvre 14 flûtes et 73 trous', () => {
    expect(flutes).toHaveLength(14);
    expect(errorsOnRealFlutes({ recalibrate: true })).toHaveLength(73);
  });

  it('prédit la note suivante après chaque trou mesuré', () => {
    const errors = errorsOnRealFlutes({ recalibrate: true });
    expect(median(errors)).toBeLessThan(10);
    expect(share(errors, 20)).toBeGreaterThan(0.85);
  });

  it('se trompe davantage sans le retour de mesure', () => {
    expect(median(errorsOnRealFlutes({ recalibrate: false })))
      .toBeGreaterThan(median(errorsOnRealFlutes({ recalibrate: true })));
  });

  it('trouve une correction d\'embouchure positive pour chaque flûte', () => {
    for (const real of flutes) {
      const closed = real.holes.map((hole) => ({ ...hole, closed: true }));
      expect(calculateEmbouchureCorrection(real.baseFrequency, closed, real), real.name).toBeGreaterThan(0);
    }
  });
});

describe('solveHolePosition', () => {
  const correction = 35;

  it('éloigne un gros trou de l\'embouchure', () => {
    const [small, medium, large] = [5, 8, 12].map((d) => solveHolePosition(440, d, [], correction, flute));
    expect(small).toBeLessThan(medium);
    expect(medium).toBeLessThan(large);
  });

  it('rapproche le trou de l\'embouchure quand la paroi est plus épaisse', () => {
    const thin = solveHolePosition(440, 8, [], correction, { ...flute, wallThickness: 2 });
    const thick = solveHolePosition(440, 8, [], correction, { ...flute, wallThickness: 5 });
    expect(thick).toBeLessThan(thin);
  });

  it('éloigne le trou de l\'embouchure quand un trou est ouvert plus bas', () => {
    const alone = solveHolePosition(494, 8, [], correction, flute);
    const withLower = solveHolePosition(494, 8, [{ position: 350, diameter: 8 }], correction, flute);
    expect(withLower).toBeGreaterThan(alone);
  });

  it('retrouve la note visée', () => {
    const position = solveHolePosition(440, 8, [], correction, flute);
    expect(calculateEmbouchureCorrection(440, [{ position, diameter: 8 }], flute)).toBeCloseTo(correction, 1);
  });

  it('renvoie null quand la note est impossible', () => {
    expect(solveHolePosition(300, 8, [], correction, flute)).toBeNull();
    expect(solveHolePosition(440, 0, [], correction, flute)).toBeNull();
    expect(solveHolePosition(445, 8, [{ position: 312, diameter: 8 }], correction, flute)).toBeNull();
  });
});

describe('formules de base', () => {
  it('vitesse du son à 20 °C', () => {
    expect(calculateSpeedOfSound(20)).toBeCloseTo(343420, 0);
  });

  it('longueur effective d\'un tube ouvert', () => {
    expect(calculateEffectiveLength(440, 20)).toBeCloseTo(390.25, 1);
  });
});
