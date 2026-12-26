/**
 * Le calcul est comparé à de vraies flûtes, dont les trous et les notes jouées ont
 * été mesurés et publiés par WWIDesigner : https://github.com/edwardkort/WWIDesigner
 */
import { describe, it, expect } from 'vitest';
import {
  calculateEffectiveLength,
  calculateEmbouchureCorrection,
  calculateNotePositions,
  calculateSpeedOfSound,
  solveHolePosition,
} from './acoustics.js';
import flutes from './__fixtures__/measuredFlutes.json';

const flute = { length: 450, innerDiameter: 20, wallThickness: 3, temperature: 20 };
const note = (frequency, holeDiameter = 8) => ({ frequency, holeDiameter, isMeasured: false, position: null });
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

describe('calculateNotePositions', () => {
  const targets = [393, 441, 467, 524, 588].map((f) => note(f));

  it('place les trous du bas vers l\'embouchure, tous dans le tube', () => {
    const positions = calculateNotePositions(targets, 350, flute).map((n) => n.position);
    expect(positions[0]).toBeGreaterThan(0);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(positions.at(-1)).toBeLessThan(flute.length);
  });

  it('recale les trous suivants quand la note jouée diffère de la note visée', () => {
    const before = calculateNotePositions(targets, 350, flute);
    const measure = (measuredFrequency) => calculateNotePositions(
      [{ ...before[0], isMeasured: true, measuredFrequency }, ...targets.slice(1)], 350, flute);

    // Note trop grave : les trous suivants se rapprochent de l'embouchure
    expect(measure(388)[1].position).toBeGreaterThan(before[1].position + 1);
    // Note trop aiguë : ils s'en éloignent
    expect(measure(398)[1].position).toBeLessThan(before[1].position - 1);
    // Note juste : rien ne bouge
    expect(measure(393)[1].position).toBeCloseTo(before[1].position, 1);
    // Le trou percé reste où il est, et la note visée est conservée
    expect(measure(388)[0]).toMatchObject({ position: before[0].position, frequency: 393 });
  });

  it('refuse une note de base impossible pour la longueur du tube', () => {
    // 450 mm et 392 Hz : l'ancien exemple par défaut
    expect(calculateNotePositions(targets, 392, flute).every((n) => n.position === null)).toBe(true);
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
