import type { CityDef } from '@/world/types';

/**
 * Handcrafted test city for the MVP vertical slice.
 * 41x41 tiles, road grid every 10 tiles -> 16 blocks of 9x9 tiles.
 * Four districts (2x2 blocks each), 22 buildings.
 * Coordinates: x grows to the screen's lower-right, y to the lower-left.
 */
export const TEST_CITY: CityDef = {
  name: 'Porto Esperança',
  seed: 'porto-esperanca-01',
  width: 41,
  height: 41,
  roadRows: [0, 10, 20, 30, 40],
  roadCols: [0, 10, 20, 30, 40],
  districts: [
    { id: 0, name: 'Centro', x0: 0, y0: 0, x1: 20, y1: 20, tint: 0x2a3340 },
    { id: 1, name: 'Vila Operária', x0: 21, y0: 0, x1: 40, y1: 20, tint: 0x33302a },
    { id: 2, name: 'Jardim Aurora', x0: 0, y0: 21, x1: 20, y1: 40, tint: 0x28352c },
    { id: 3, name: 'Distrito Portuário', x0: 21, y0: 21, x1: 40, y1: 40, tint: 0x2b2f38 },
  ],
  buildings: [
    // Centro
    { name: 'Hospital Central', type: 'hospital', x: 2, y: 2, w: 5, h: 4, floors: 5 },
    { name: 'Torre Atlântica', type: 'residential', x: 12, y: 2, w: 3, h: 3, floors: 9 },
    { name: 'Edifício Aurora', type: 'residential', x: 16, y: 5, w: 3, h: 3, floors: 7 },
    { name: 'Estação Praça', type: 'metro', x: 3, y: 12, w: 4, h: 3, floors: 2 },
    { name: 'Shopping Centro', type: 'mall', x: 12, y: 12, w: 6, h: 5, floors: 3 },
    { name: 'Residencial Sé', type: 'residential', x: 3, y: 16, w: 3, h: 3, floors: 8 },
    // Vila Operária
    { name: 'Metalúrgica Forte', type: 'industry', x: 22, y: 2, w: 6, h: 5, floors: 2 },
    { name: 'Conjunto Operário', type: 'residential', x: 32, y: 2, w: 4, h: 3, floors: 5 },
    { name: 'Vila Nova', type: 'residential', x: 33, y: 6, w: 3, h: 3, floors: 4 },
    { name: '7ª Delegacia', type: 'police', x: 23, y: 13, w: 4, h: 3, floors: 3 },
    { name: 'Mercado Popular', type: 'supermarket', x: 32, y: 12, w: 5, h: 3, floors: 1 },
    { name: 'Residencial Fábrica', type: 'residential', x: 33, y: 16, w: 3, h: 3, floors: 6 },
    // Jardim Aurora
    { name: 'Escola Estadual Aurora', type: 'school', x: 2, y: 23, w: 5, h: 4, floors: 2 },
    { name: 'Condomínio Jardins', type: 'residential', x: 12, y: 22, w: 4, h: 3, floors: 6 },
    { name: 'Residencial Ipê', type: 'residential', x: 15, y: 26, w: 3, h: 3, floors: 5 },
    { name: 'Supermercado Bairro', type: 'supermarket', x: 2, y: 33, w: 4, h: 3, floors: 1 },
    { name: 'Torres do Parque', type: 'residential', x: 12, y: 32, w: 4, h: 4, floors: 10 },
    // Distrito Portuário
    { name: 'Terminal Rodoviário', type: 'bus', x: 22, y: 22, w: 6, h: 4, floors: 2 },
    { name: 'Armazéns do Porto', type: 'industry', x: 32, y: 22, w: 6, h: 5, floors: 2 },
    { name: 'Residencial Cais', type: 'residential', x: 23, y: 32, w: 3, h: 3, floors: 6 },
    { name: 'Base Naval Sul', type: 'military', x: 32, y: 32, w: 6, h: 6, floors: 2 },
    { name: 'Hospital do Porto', type: 'hospital', x: 23, y: 36, w: 4, h: 3, floors: 3 },
  ],
};
