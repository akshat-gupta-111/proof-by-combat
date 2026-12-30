import type { FighterId } from '../sim/types';

/** A fight location is named after the scientist whose home ground it is; the scenery is in `render/venues.ts`. */
export type PlaceId = FighterId;
/** Name and year, known before the arena itself is built. The picture on the location screen is `public/places/<id>.webp`. */
export const PLACES: Record<PlaceId, [name: string, year: string]> = {
  gupta: ['The Throne Room, localhost', 'today'],
  newton: ['The Orchard, Woolsthorpe', '1666'], einstein: ['Relativity Terminus, Bern', '1905'], galileo: ['Field of Miracles, Pisa', '1589'], raman: ['SS Narkunda, Mediterranean Sea', '1921'],
  archimedes: ['Harbour of Syracuse', '213 BC'], curie: ['The Shed, Paris', '1898'], tesla: ['The Lightning House, Colorado Springs', '1899'], noether: ['Hall of Symmetry, Göttingen', '1918'],
  aryabhata: ['Terrace of Kusumapura, Pataliputra', '499'], bhaskara: ['Court of Ujjain', '1150'], sushruta: ['The River School, Varanasi', 'by tradition c. 600 BC'], patanjali: ['The Hermitage, Himalaya', 'by tradition'], hawking: ['The Time Travellers’ Party, Cambridge', '2009'], ramanujan: ['Sarangapani Temple Street, Kumbakonam', '1903'], ravan: ['Golden Lanka, rebuilt by an AI', 'legend, version 10'],
};

/** What the place does for whoever lives there; the rules are in `sim/home.ts`. `call` is shouted as it begins, `how` is on the location screen. */
export const HELPS: Record<PlaceId, { call: string; sub: string; how: string }> = {
  newton: { call: 'Ripe apples!', sub: 'Get out from under them', how: 'Apples drop on Newton’s rival.' },
  galileo: { call: 'Look up!', sub: 'Two balls from the tower', how: 'Two balls of different weight fall on Galileo’s rival, together.' },
  tesla: { call: 'High voltage!', sub: 'Get off the mark', how: 'The great coil strikes at Tesla’s rival.' },
  archimedes: { call: 'The mirrors turn!', sub: 'Get out of the light', how: 'The harbour mirrors burn Archimedes’ rival. A legend, but a good one.' },
  raman: { call: 'Man overboard?', sub: 'A wave comes over the rail', how: 'Blue waves wash over the rail onto Raman’s rival.' },
  hawking: { call: 'A late guest!', sub: 'A time traveller is landing', how: 'A guest for the time travellers’ party lands on Hawking’s rival.' },
  gupta: { call: 'Fresh coffee', sub: 'Get there first', how: 'Coffee gives Gupta energy.' },
  curie: { call: 'Glowing radium', sub: 'Get there first', how: 'A flask of glowing radium gives Curie energy.' },
  ravan: { call: 'The fire is lit', sub: 'Get there first', how: 'The altar fire gives Ravan energy.' },
  noether: { call: 'Conservation', sub: 'Get there first', how: 'The balance gives Noether back some health.' },
  sushruta: { call: 'Healing herbs', sub: 'Get there first', how: 'Fresh herbs give Sushruta back some health.' },
  aryabhata: { call: 'The sky is clear', sub: 'Get there first', how: 'The armillary sphere charges Aryabhata’s ultimate.' },
  patanjali: { call: 'A quiet flame', sub: 'Get there first', how: 'A steady flame charges Patanjali’s ultimate.' },
  ramanujan: { call: 'A clean slate', sub: 'Get there first', how: 'His slate charges Ramanujan’s ultimate.' },
  einstein: { call: 'The station clock', sub: 'Get there first', how: 'The station clock slows Einstein’s rival down.' },
  bhaskara: { call: 'Lilavati’s water clock', sub: 'Get there first', how: 'The water clock slows Bhaskara’s rival down.' },
};
