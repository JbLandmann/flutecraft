/**
 * Modèle acoustique d'une flûte ouverte aux deux bouts (traversière ou à conduit).
 *
 * L'air du tube est parcouru du bas vers l'embouchure. Chaque trou modifie la
 * longueur acoustique selon son diamètre, l'épaisseur de la paroi et les trous
 * voisins. Il reste une inconnue, la correction d'embouchure : elle ne se devine
 * pas, elle se déduit d'une note réellement jouée.
 *
 * Conventions : longueurs en mm, fréquences en Hz, températures en °C.
 * `position` est toujours la distance depuis l'embouchure dans ce fichier.
 *
 * flute = { length, innerDiameter, wallThickness, temperature }
 * hole  = { position, diameter, closed?, wallThickness? }
 */

// Prolongement de l'onde au-delà du bas du tube, en rayons (extrémité ouverte)
const FOOT_CORRECTION = 0.65;
// Prolongement de l'onde au-delà de la surface d'un trou ouvert, en rayons du trou
const HOLE_OUTER_CORRECTION = 0.7;
// Aucun trou n'est cherché plus près de l'embouchure que cette part de la longueur
const MIN_POSITION_RATIO = 0.1;
const SEARCH_STEP = 1;

// Vitesse du son en mm/s : v = 331,3 + 0,606 × T (m/s)
export function calculateSpeedOfSound(temperature) {
  return (331.3 + 0.606 * temperature) * 1000;
}

// Longueur acoustique totale d'un tube ouvert aux deux bouts : c / (2f)
export function calculateEffectiveLength(frequency, temperature) {
  return calculateSpeedOfSound(temperature) / (2 * frequency);
}

// Hauteur acoustique d'un trou ouvert : paroi + corrections intérieure et extérieure
function openHoleLength(diameter, innerDiameter, wallThickness) {
  const radius = diameter / 2;
  const ratio = Math.min(1, diameter / innerDiameter);
  const inner = (ratio / 8 + 0.822 - 0.47 * Math.pow(ratio, 0.8)) * radius;
  return wallThickness + inner + HOLE_OUTER_CORRECTION * radius;
}

/**
 * Correction d'embouchure (mm) qui ferait sonner la flûte à `frequency` avec ces trous.
 * C'est la mesure de calage : on joue une note, on en déduit la correction.
 */
export function calculateEmbouchureCorrection(frequency, holes, flute) {
  const { length, innerDiameter, wallThickness, temperature } = flute;
  const k = (2 * Math.PI * frequency) / calculateSpeedOfSound(temperature);

  let phase = k * FOOT_CORRECTION * (innerDiameter / 2);
  let from = length;

  for (const hole of [...holes].sort((a, b) => b.position - a.position)) {
    phase += k * (from - hole.position);
    from = hole.position;

    const wall = hole.wallThickness ?? wallThickness;
    const areaRatio = Math.pow(hole.diameter / innerDiameter, 2);
    // Un trou ouvert raccourcit la colonne d'air, un trou bouché ajoute un petit volume
    const shunt = hole.closed
      ? -areaRatio * Math.tan(k * wall)
      : areaRatio / Math.tan(k * openHoleLength(hole.diameter, innerDiameter, wall));

    const turns = Math.floor(phase / Math.PI) * Math.PI;
    const cotangent = 1 / Math.tan(phase) + shunt;
    phase = turns + Math.atan2(1, cotangent);
  }

  phase += k * from;
  return (Math.PI - phase) / k;
}

/**
 * Position (depuis l'embouchure) d'un nouveau trou pour jouer `targetFrequency`.
 * `lowerHoles` : trous ouverts déjà placés plus bas, et trous bouchés plus haut s'il y en a.
 * Renvoie null si aucune position ne donne cette note sans chevaucher un autre trou.
 */
export function solveHolePosition(targetFrequency, diameter, lowerHoles, embouchureCorrection, flute) {
  if (!(targetFrequency > 0) || !(diameter > 0) || !Number.isFinite(embouchureCorrection)) return null;

  // Positif : la note est trop haute, le trou doit descendre vers le bas du tube
  const excess = (position) =>
    calculateEmbouchureCorrection(targetFrequency, [...lowerHoles, { position, diameter }], flute) -
    embouchureCorrection;

  const lowest = lowerHoles.filter((hole) => !hole.closed).reduce(
    (limit, hole) => Math.min(limit, hole.position - (hole.diameter + diameter) / 2),
    flute.length - diameter / 2
  );
  if (!(excess(lowest) < 0)) return null;

  // Remonter depuis le bas : plus haut, une demi-onde entière peut tenir sous le trou
  // et donner une seconde solution, qui n'est pas la note fondamentale
  let high = lowest;
  let low = high - SEARCH_STEP;
  while (excess(low) <= 0) {
    high = low;
    low -= SEARCH_STEP;
    if (low < flute.length * MIN_POSITION_RATIO) return null;
  }

  while (high - low > 0.01) {
    const middle = (low + high) / 2;
    if (excess(middle) > 0) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/**
 * Place toutes les notes, du trou le plus bas au plus haut.
 * La correction d'embouchure est calée sur la note de base, puis recalée après
 * chaque trou mesuré. Un trou mesuré garde la position où il a été percé.
 *
 * Dans `notes`, `position` est la distance depuis le BAS du tube, comme à l'écran.
 */
export function calculateNotePositions(notes, baseFrequency, flute) {
  const holes = [];
  let correction = calculateEmbouchureCorrection(baseFrequency, [], flute);
  // Une correction négative voudrait dire que le tube sonne plus court que sa longueur réelle
  let solvable = correction > 0;

  return notes.map((note) => {
    if (note.isMeasured && note.position) {
      holes.push({ position: flute.length - note.position, diameter: note.holeDiameter });
      correction = calculateEmbouchureCorrection(note.measuredFrequency, holes, flute);
      return note;
    }

    const position = solvable
      ? solveHolePosition(note.frequency, note.holeDiameter, holes, correction, flute)
      : null;
    if (position === null) {
      // Les trous suivants dépendent de celui-ci
      solvable = false;
      return { ...note, position: null };
    }
    holes.push({ position, diameter: note.holeDiameter });
    return { ...note, position: flute.length - position };
  });
}
