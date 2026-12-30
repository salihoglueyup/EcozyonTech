// Country outlines for the globes. `borders.json` stores each ring as integers
// (degrees × `scale`), every [lon, lat] pair after the first as the difference
// from the previous point — small repeating numbers compress far better than
// absolute decimals. This turns them back into flat [lon,lat,lon,lat,…] rings.
import data from './borders.json';

export function decodeRings({ scale, rings }) {
  return rings.map((ring) => {
    const units = [];
    for (let i = 0; i < ring.length; i++) units.push(ring[i] + (i < 2 ? 0 : units[i - 2]));
    return units.map((v) => v / scale);
  });
}

export const BORDER_RINGS = decodeRings(data);
