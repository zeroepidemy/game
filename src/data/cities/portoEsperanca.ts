import type { BuildingType } from '@/data/buildingTypes';
import type { BuildingDef, CityDef, DistrictDef, PropDef, SurfaceDef } from '@/world/types';
import { Random } from '@/utils/Random';

/**
 * Porto Esperança: the main city (v0.6+).
 *
 * 64x64 tiles. A road grid every 9 tiles makes 7x7 blocks of 8x8 tiles.
 * The outer ring of every block is sidewalk (walkable); buildings sit on the
 * inner 6x6 area. The east edge (x >= 59) is the sea.
 *
 * Blocks are filled from a hand-written zoning plan (which block is a school,
 * a park, a factory...) plus seeded variation (house colors, missing lots,
 * trees), so the city is deterministic for a given seed.
 */

const SIZE = 64;
const STEP = 9;
const SEA_X = 59;
const ROADS = [0, 9, 18, 27, 36, 45, 54, 63];

type Building = Omit<BuildingDef, 'id'>;

/** Street names (pt-BR) for addresses. Index = road line index. */
const STREETS_EW = [
  'Rua do Farol',
  'Rua das Acácias',
  'Av. Brasil',
  'Rua Sete de Setembro',
  'Av. Atlântica',
  'Rua dos Ipês',
  'Rua da Aurora',
  'Rua do Mar',
];
const STREETS_NS = [
  'Rua Projetada',
  'Rua das Flores',
  'Av. Central',
  'Rua XV de Novembro',
  'Av. Getúlio Vargas',
  'Rua do Porto',
  'Av. Beira-Mar',
  'Cais',
];

/** Zoning plan: block (bx, by) -> what goes there. Unlisted blocks use the district default. */
type BlockKind =
  | 'houses'
  | 'apartments'
  | 'towers'
  | 'offices'
  | 'condos'
  | 'factory'
  | 'warehouses'
  | 'park'
  | 'plaza'
  | 'special';

interface DistrictPlan extends Omit<DistrictDef, 'id' | 'x0' | 'y0' | 'x1' | 'y1'> {
  bx0: number;
  by0: number;
  bx1: number;
  by1: number;
  fill: BlockKind;
}

const DISTRICTS: DistrictPlan[] = [
  { name: 'Jardim Aurora', zone: 'residential', tint: 0x2f4a2c, bx0: 0, by0: 0, bx1: 1, by1: 6, fill: 'houses' },
  { name: 'Vila Operária', zone: 'residential', tint: 0x4a3f2c, bx0: 2, by0: 0, bx1: 4, by1: 1, fill: 'apartments' },
  { name: 'Centro', zone: 'commercial', tint: 0x2c3a4a, bx0: 2, by0: 2, bx1: 4, by1: 4, fill: 'towers' },
  { name: 'Bela Vista', zone: 'upscale', tint: 0x2c4a44, bx0: 2, by0: 5, bx1: 4, by1: 6, fill: 'condos' },
  { name: 'Distrito Industrial', zone: 'industrial', tint: 0x4a4436, bx0: 5, by0: 0, bx1: 6, by1: 3, fill: 'factory' },
  { name: 'Porto', zone: 'port', tint: 0x34404a, bx0: 5, by0: 4, bx1: 6, by1: 6, fill: 'warehouses' },
];

/** Hand-placed landmark blocks. Key = `${bx},${by}`. */
const SPECIAL: Record<string, BlockKind | ((ctx: BlockCtx) => void)> = {
  // Jardim Aurora
  '1,2': (c) => {
    c.add('Escola Municipal Aurora', 'school', 0, 0, 6, 3, 2);
    c.prop('court', 3, 4.5);
    c.trees([[0.5, 4.5], [5.5, 4.5], [0.5, 5.5], [5.5, 5.5]]);
  },
  '0,5': (c) => {
    c.add('Supermercado Bairro', 'supermarket', 0, 0, 4, 3, 1);
    c.houseRow(3);
  },
  '1,5': 'park',
  '0,1': (c) => {
    c.add('Mercadinho da Esquina', 'supermarket', 0, 0, 3, 2, 1);
    c.houseRow(3);
  },
  // Vila Operária
  '2,0': (c) => {
    c.add('Escola Estadual Operária', 'school', 0, 0, 4, 4, 2);
    c.add(c.address(), 'residential', 4, 0, 2, 3, 4);
    c.add(c.address(), 'residential', 4, 3, 2, 3, 3);
    c.prop('court', 1.5, 5);
  },
  '3,1': (c) => {
    c.add('7ª Delegacia', 'police', 0, 0, 4, 3, 3);
    c.add(c.address(), 'residential', 0, 3, 3, 3, 4);
    c.add(c.address(), 'residential', 3, 3, 3, 3, 5);
    c.add('Posto Policial', 'office', 4, 0, 2, 2, 2);
  },
  '4,0': (c) => {
    c.add('Mercado Popular', 'supermarket', 0, 0, 6, 3, 1);
    c.add(c.address(), 'residential', 0, 3, 3, 3, 4);
    c.add(c.address(), 'residential', 3, 3, 3, 3, 3);
  },
  // Centro
  '2,2': (c) => {
    c.add('Hospital Central', 'hospital', 0, 0, 6, 4, 6);
    c.add('Clínica Central', 'office', 0, 4, 3, 2, 3);
    c.add('Farmácia Popular', 'supermarket', 3, 4, 3, 2, 1);
  },
  '3,3': 'plaza',
  '4,2': (c) => {
    c.add('Shopping Centro', 'mall', 0, 0, 6, 5, 3);
  },
  '2,4': (c) => {
    c.add('Estação Praça', 'metro', 0, 0, 4, 3, 2);
    c.add('Edifício Comercial Sé', 'office', 0, 3, 3, 3, 12);
    c.add('Torre Atlântica', 'residential', 3, 3, 3, 3, 16);
    c.add('Banca Central', 'office', 4, 0, 2, 3, 4);
  },
  '4,4': (c) => {
    c.add('Prefeitura', 'office', 0, 0, 6, 3, 4);
    c.add('Edifício Aurora', 'residential', 0, 3, 3, 3, 14);
    c.add('Centro Empresarial', 'office', 3, 3, 3, 3, 18);
  },
  // Bela Vista
  '3,5': 'park',
  '3,6': 'park',
  '2,6': (c) => {
    c.add('Hospital Bela Vista', 'hospital', 0, 0, 6, 3, 4);
    c.add('Condomínio Ipê', 'residential', 0, 3, 3, 3, 9);
    c.add('Condomínio Jatobá', 'residential', 3, 3, 3, 3, 11);
  },
  '4,6': (c) => {
    c.add('Colégio Bela Vista', 'school', 0, 0, 6, 3, 3);
    c.add('Torres do Parque', 'residential', 0, 3, 3, 3, 13);
    c.prop('pool', 4, 4.5);
    c.trees([[3.5, 5.5], [5.5, 5.5]]);
  },
  // Industrial
  '5,2': (c) => {
    c.add('Delegacia do Porto', 'police', 0, 0, 3, 3, 2);
    c.add('Metalúrgica Forte', 'industry', 0, 3, 6, 3, 2);
    c.add('Oficina Mecânica', 'warehouse', 3, 0, 3, 3, 1);
  },
  // Port
  '5,4': (c) => {
    c.add('Terminal Rodoviário', 'bus', 0, 0, 6, 4, 2);
    c.add('Hotel do Porto', 'residential', 0, 4, 3, 2, 6);
    c.add('Pensão Maré', 'residential', 3, 4, 3, 2, 3);
  },
  '5,5': (c) => {
    c.add('Base Naval Sul', 'military', 0, 0, 6, 6, 2);
  },
  '5,6': (c) => {
    c.add('Vila dos Pescadores', 'residential', 0, 0, 3, 3, 3);
    c.add('Armazéns do Porto', 'warehouse', 0, 3, 6, 3, 2);
    c.add('Peixaria', 'supermarket', 3, 0, 3, 3, 1);
  },
};

interface BlockCtx {
  /** Add a building at inner-area offset (dx, dy). */
  add(name: string, type: BuildingType, dx: number, dy: number, w: number, h: number, floors: number): void;
  prop(kind: PropDef['kind'], dx: number, dy: number, variant?: number): void;
  trees(points: [number, number][]): void;
  /** Ring of houses on the remaining rows (from row `fromRow` of the inner area). */
  houseRow(fromRow: number): void;
  address(): string;
  rng: Random;
}

export function buildPortoEsperanca(seed = 'porto-esperanca-02'): CityDef {
  const rng = new Random(seed);
  const buildings: Building[] = [];
  const surfaces: SurfaceDef[] = [{ kind: 'water', x0: SEA_X, y0: 0, x1: SIZE - 1, y1: SIZE - 1 }];
  const props: PropDef[] = [];
  const districts: DistrictDef[] = DISTRICTS.map((d, id) => ({
    id,
    name: d.name,
    zone: d.zone ?? 'residential',
    tint: d.tint,
    x0: d.bx0 * STEP,
    y0: d.by0 * STEP,
    x1: Math.min(SIZE - 1, d.bx1 * STEP + STEP - 1),
    y1: Math.min(SIZE - 1, d.by1 * STEP + STEP - 1),
  }));
  // Last road row/column belongs to the last district.
  for (const d of districts) {
    if (d.x1 === 62) d.x1 = 63;
    if (d.y1 === 62) d.y1 = 63;
  }

  const houseNumbers = new Map<string, number>();
  const nextAddress = (street: string): string => {
    const n = (houseNumbers.get(street) ?? 0) + 1 + rng.int(0, 3);
    houseNumbers.set(street, n + 1);
    return `${street}, ${n * 10 + rng.int(0, 9)}`;
  };

  for (let by = 0; by < 7; by++) {
    for (let bx = 0; bx < 7; bx++) {
      const plan = DISTRICTS.find((d) => bx >= d.bx0 && bx <= d.bx1 && by >= d.by0 && by <= d.by1)!;
      const ox = bx * STEP + 1;
      const oy = by * STEP + 1;
      // Inner buildable area (inside the sidewalk ring).
      const ix = ox + 1;
      const iy = oy + 1;
      const quay = bx === 6;
      const streetX = STREETS_NS[bx];
      const streetY = STREETS_EW[by + 1];

      const ctx: BlockCtx = {
        rng,
        add: (name, type, dx, dy, w, h, floors) =>
          buildings.push({ name, type, x: ix + dx, y: iy + dy, w, h, floors, variant: rng.int(0, 7) }),
        prop: (kind, dx, dy, variant) => props.push({ kind, x: ix + dx, y: iy + dy, variant: variant ?? rng.int(0, 7) }),
        trees: (points) => {
          for (const [dx, dy] of points) props.push({ kind: 'tree', x: ix + dx, y: iy + dy, variant: rng.int(0, 7) });
        },
        houseRow: (fromRow) => {
          for (let dx = 0; dx < 6; dx += 2) {
            if (rng.chance(0.15)) {
              props.push({ kind: 'tree', x: ix + dx + 1, y: iy + fromRow + 1.2, variant: rng.int(0, 7) });
              continue;
            }
            buildings.push({
              name: nextAddress(streetY),
              type: 'house',
              x: ix + dx,
              y: iy + fromRow + 1,
              w: 2,
              h: 2,
              floors: rng.chance(0.3) ? 2 : 1,
              variant: rng.int(0, 7),
            });
          }
        },
        address: () => nextAddress(rng.chance(0.5) ? streetX : streetY),
      };

      if (quay) {
        fillQuay(ctx, ix, iy, by, plan.fill, props, rng);
        continue;
      }

      const special = SPECIAL[`${bx},${by}`];
      const kind: BlockKind = typeof special === 'string' ? special : special !== undefined ? 'special' : plan.fill;
      if (typeof special === 'function') special(ctx);

      switch (kind) {
        case 'houses':
          fillHouses(streetX, streetY, nextAddress, buildings, props, ix, iy, rng);
          break;
        case 'apartments':
          fillApartments(ctx, rng);
          break;
        case 'towers':
          fillTowers(ctx, rng);
          break;
        case 'condos':
          fillCondos(ctx, rng);
          break;
        case 'factory':
          fillFactory(ctx, rng);
          break;
        case 'warehouses':
          fillWarehouses(ctx, rng);
          break;
        case 'park':
          surfaces.push({ kind: 'park', x0: ox, y0: oy, x1: ox + 7, y1: oy + 7 });
          fillPark(props, ox, oy, rng, bx === 3 && by === 5);
          if (bx === 3 && by === 5) surfaces.push({ kind: 'water', x0: ox + 4, y0: oy + 3, x1: ox + 5, y1: oy + 5 });
          break;
        case 'plaza':
          surfaces.push({ kind: 'plaza', x0: ox, y0: oy, x1: ox + 7, y1: oy + 7 });
          props.push({ kind: 'fountain', x: ox + 4, y: oy + 4 });
          for (const [dx, dy] of [[1.5, 1.5], [6.5, 1.5], [1.5, 6.5], [6.5, 6.5], [4, 1.2], [1.2, 4], [6.8, 4], [4, 6.8]]) {
            props.push({ kind: rng.chance(0.5) ? 'palm' : 'tree', x: ox + dx, y: oy + dy, variant: rng.int(0, 7) });
          }
          for (const [dx, dy] of [[3, 2.6], [5, 2.6], [3, 5.4], [5, 5.4]]) props.push({ kind: 'bench', x: ox + dx, y: oy + dy });
          break;
        case 'special':
          break;
      }
    }
  }

  addStreetProps(props, districts, rng);

  return {
    name: 'Porto Esperança',
    seed,
    width: SIZE,
    height: SIZE,
    roadRows: ROADS,
    roadCols: ROADS,
    districts,
    buildings,
    surfaces,
    props,
  };
}

function fillHouses(
  streetX: string,
  streetY: string,
  nextAddress: (s: string) => string,
  buildings: Building[],
  props: PropDef[],
  ix: number,
  iy: number,
  rng: Random,
): void {
  // Eight 2x2 lots around a shared 2x2 backyard.
  const slots: [number, number, string][] = [
    [0, 0, streetY],
    [2, 0, streetY],
    [4, 0, streetY],
    [0, 2, streetX],
    [4, 2, streetX],
    [0, 4, streetY],
    [2, 4, streetY],
    [4, 4, streetY],
  ];
  for (const [dx, dy, street] of slots) {
    if (rng.chance(0.12)) {
      // Empty lot: garden with a tree or a pool.
      if (rng.chance(0.4)) props.push({ kind: 'pool', x: ix + dx + 1, y: iy + dy + 1, variant: rng.int(0, 7) });
      else props.push({ kind: 'tree', x: ix + dx + 1, y: iy + dy + 1, variant: rng.int(0, 7) });
      continue;
    }
    buildings.push({
      name: nextAddress(street),
      type: 'house',
      x: ix + dx,
      y: iy + dy,
      w: 2,
      h: 2,
      floors: rng.chance(0.3) ? 2 : 1,
      variant: rng.int(0, 7),
    });
  }
  // Backyard trees.
  props.push({ kind: 'tree', x: ix + 2.6, y: iy + 2.6, variant: rng.int(0, 7) });
  if (rng.chance(0.6)) props.push({ kind: 'bush', x: ix + 3.5, y: iy + 3.4, variant: rng.int(0, 7) });
}

function fillApartments(ctx: BlockCtx, rng: Random): void {
  // Four small apartment buildings (predinhos) or a mix with houses.
  for (const [dx, dy] of [[0, 0], [3, 0], [0, 3], [3, 3]] as const) {
    if (rng.chance(0.25)) {
      ctx.add(ctx.address(), 'house', dx, dy, 2, 2, 1);
      ctx.trees([[dx + 2.5, dy + 2.4]]);
    } else {
      ctx.add(ctx.address(), 'residential', dx, dy, 3, 3, rng.int(3, 5));
    }
  }
}

function fillTowers(ctx: BlockCtx, rng: Random): void {
  const office = rng.chance(0.5);
  ctx.add(office ? 'Edifício ' + pickName(rng) : 'Residencial ' + pickName(rng), office ? 'office' : 'residential', 0, 0, 3, 3, rng.int(9, 17));
  ctx.add('Torre ' + pickName(rng), 'residential', 3, 0, 3, 3, rng.int(8, 15));
  ctx.add('Edifício ' + pickName(rng), 'office', 0, 3, 3, 3, rng.int(6, 12));
  ctx.add('Residencial ' + pickName(rng), 'residential', 3, 3, 3, 3, rng.int(10, 18));
}

function fillCondos(ctx: BlockCtx, rng: Random): void {
  ctx.add('Condomínio ' + pickName(rng), 'residential', 0, 0, 3, 3, rng.int(8, 13));
  ctx.add('Condomínio ' + pickName(rng), 'residential', 3, 3, 3, 3, rng.int(8, 13));
  ctx.prop('pool', 4.5, 1.2);
  ctx.trees([[3.6, 0.6], [5.6, 2.4], [0.6, 3.6], [2.4, 5.6], [1, 5], [4.6, 2.6]]);
}

function fillFactory(ctx: BlockCtx, rng: Random): void {
  if (rng.chance(0.5)) {
    ctx.add(pickFactory(rng), 'industry', 0, 0, 6, 4, 2);
    ctx.add('Depósito ' + pickName(rng), 'warehouse', 0, 4, 4, 2, 1);
    ctx.prop('tank', 5, 5);
  } else {
    ctx.add(pickFactory(rng), 'industry', 0, 0, 4, 6, 2);
    ctx.add('Galpão ' + pickName(rng), 'warehouse', 4, 0, 2, 4, 1);
    ctx.prop('container', 5, 5, rng.int(0, 7));
  }
}

function fillWarehouses(ctx: BlockCtx, rng: Random): void {
  ctx.add('Armazém ' + pickName(rng), 'warehouse', 0, 0, 6, 3, 2);
  ctx.add('Galpão ' + pickName(rng), 'warehouse', 0, 3, 3, 3, 1);
  for (let k = 0; k < 4; k++) ctx.prop('container', 3.6 + (k % 2) * 1.2, 3.6 + (k >> 1) * 1.3, rng.int(0, 7));
}

function fillQuay(ctx: BlockCtx, ix: number, iy: number, by: number, fill: BlockKind, props: PropDef[], rng: Random): void {
  // Narrow strip between the last avenue and the sea: docks, tanks, cranes.
  if (fill === 'factory') {
    ctx.add('Tanques ' + pickName(rng), 'warehouse', 0, 0, 2, 3, 1);
    props.push({ kind: 'tank', x: ix + 1, y: iy + 4.5 });
  } else {
    ctx.add('Doca ' + (by - 3), 'warehouse', 0, 3, 2, 3, 1);
    props.push({ kind: 'crane', x: ix + 2.4, y: iy + 1.5 });
    for (let k = 0; k < 3; k++) props.push({ kind: 'container', x: ix + 0.6 + (k % 2) * 0.9, y: iy + 0.4 + k * 0.8, variant: rng.int(0, 7) });
    props.push({ kind: 'boat', x: ix + 4.6, y: iy + 3 + rng.range(-1, 1), variant: rng.int(0, 7) });
  }
}

function fillPark(props: PropDef[], ox: number, oy: number, rng: Random, pond: boolean): void {
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if (x === 0 || y === 0 || x === 7 || y === 7) continue; // sidewalk ring
      if (x === 3 || x === 4 || y === 3 || y === 4) continue; // paths
      if (pond && x >= 3 && x <= 5 && y >= 2 && y <= 5) continue;
      if (rng.chance(0.55)) props.push({ kind: rng.chance(0.15) ? 'palm' : 'tree', x: ox + x + rng.range(0.3, 0.7), y: oy + y + rng.range(0.3, 0.7), variant: rng.int(0, 7) });
      else if (rng.chance(0.3)) props.push({ kind: 'bush', x: ox + x + 0.5, y: oy + y + 0.5, variant: rng.int(0, 7) });
    }
  }
  props.push({ kind: 'bench', x: ox + 2.6, y: oy + 3.5 }, { kind: 'bench', x: ox + 5.4, y: oy + 4.5 });
  if (!pond) props.push({ kind: 'fountain', x: ox + 4, y: oy + 4 });
}

/** Street trees and lamps along sidewalks (rendering only). */
function addStreetProps(props: PropDef[], districts: DistrictDef[], rng: Random): void {
  const zoneAt = (x: number, y: number) => districts.find((d) => x >= d.x0 && x <= d.x1 && y >= d.y0 && y <= d.y1)?.zone;
  for (const r of ROADS) {
    for (let t = 2; t < SEA_X - 1; t += 3) {
      for (const [x, y] of [[t + 0.5, r + 1.15], [r + 1.15, t + 0.5]] as const) {
        if (x >= SEA_X - 0.5 || y >= SIZE - 1) continue;
        if (Math.floor(x) % STEP === 0 || Math.floor(y) % STEP === 0) continue;
        const zone = zoneAt(x, y);
        if (zone === 'industrial' || zone === 'port') {
          if (t % 6 === 2) props.push({ kind: 'lamp', x, y });
        } else if (t % 6 === 2) props.push({ kind: 'lamp', x, y });
        else if (zone !== 'commercial' || rng.chance(0.5)) props.push({ kind: 'tree', x, y, variant: rng.int(0, 7) });
      }
    }
  }
}

const NAMES = ['Aurora', 'Atlântico', 'Ipê', 'Jacarandá', 'Horizonte', 'Mirante', 'Solar', 'Boa Vista', 'Netuno', 'Esperança', 'Vitória', 'Paineira', 'Tupã', 'Maré Alta', 'Brisa', 'Cruzeiro', 'Imperial', 'Guarani'];
const FACTORIES = ['Metalúrgica Forte', 'Têxtil Santa Rita', 'Frigorífico Sul', 'Cerâmica Porto', 'Química Atlântica', 'Siderúrgica Aço Bom', 'Fábrica de Gelo', 'Indústria Naval'];

function pickName(rng: Random): string {
  return rng.pick(NAMES);
}

function pickFactory(rng: Random): string {
  return rng.pick(FACTORIES);
}

export const PORTO_ESPERANCA: CityDef = buildPortoEsperanca();
