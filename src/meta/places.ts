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
