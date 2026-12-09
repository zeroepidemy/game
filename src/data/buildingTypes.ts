/**
 * Building archetypes. Gameplay roles are flags read by simulation systems;
 * colors/heights are read by rendering only.
 */
export type BuildingType =
  | 'residential'
  | 'house'
  | 'office'
  | 'warehouse'
  | 'hospital'
  | 'police'
  | 'school'
  | 'supermarket'
  | 'mall'
  | 'industry'
  | 'metro'
  | 'bus'
  | 'military';

export interface BuildingTypeDef {
  type: BuildingType;
  label: string; // pt-BR, player-facing
  /** Base body color (rendering). */
  color: number;
  roofColor: number;
  /** Fraction of the city's jobs this type attracts, relative weight per tile of footprint. */
  jobWeight: number;
  /** Housing weight per footprint tile per floor (residential only). */
  housing: number;
  /** Treats infected / runs cure research. */
  medical: boolean;
  /** Becomes a barricaded shelter when quarantine starts. */
  shelter: boolean;
  /** Spawns police units. */
  police: boolean;
  /** Spawns military units. */
  military: boolean;
  /** Transport hub: increases movement through it (commute stop). */
  transit: boolean;
  /** Evening leisure destination. */
  leisure: boolean;
}

const base = {
  jobWeight: 1,
  housing: 0,
  medical: false,
  shelter: false,
  police: false,
  military: false,
  transit: false,
  leisure: false,
};

export const BUILDING_TYPES: Record<BuildingType, BuildingTypeDef> = {
  residential: { ...base, type: 'residential', label: 'Residencial', color: 0xb9a48a, roofColor: 0x8c6f57, jobWeight: 0, housing: 1 },
  house: { ...base, type: 'house', label: 'Casa', color: 0xe9d9a8, roofColor: 0xc4623a, jobWeight: 0, housing: 1 },
  office: { ...base, type: 'office', label: 'Escritórios', color: 0x7fa6bf, roofColor: 0x5d6b78, jobWeight: 1.4 },
  warehouse: { ...base, type: 'warehouse', label: 'Armazém', color: 0xa3a69a, roofColor: 0x7d8278, jobWeight: 0.9 },
  hospital: { ...base, type: 'hospital', label: 'Hospital', color: 0xe8eef2, roofColor: 0xc8d4dc, jobWeight: 1.6, medical: true },
  police: { ...base, type: 'police', label: 'Delegacia', color: 0x5a6f9a, roofColor: 0x3d4f75, jobWeight: 1.2, police: true, shelter: true },
  school: { ...base, type: 'school', label: 'Escola', color: 0xd9b45a, roofColor: 0xa8823a, jobWeight: 1.4, shelter: true },
  supermarket: { ...base, type: 'supermarket', label: 'Supermercado', color: 0x7fb07a, roofColor: 0x5b8a57, jobWeight: 1.1, leisure: true },
  mall: { ...base, type: 'mall', label: 'Shopping', color: 0xa58fc4, roofColor: 0x7d68a0, jobWeight: 1.3, shelter: true, leisure: true },
  industry: { ...base, type: 'industry', label: 'Indústria', color: 0x8a8f94, roofColor: 0x666b70, jobWeight: 1.5 },
  metro: { ...base, type: 'metro', label: 'Estação de metrô', color: 0x4fa3b5, roofColor: 0x2f7d8f, jobWeight: 0.6, transit: true },
  bus: { ...base, type: 'bus', label: 'Terminal de ônibus', color: 0xd98a4a, roofColor: 0xa9652e, jobWeight: 0.6, transit: true },
  military: { ...base, type: 'military', label: 'Base militar', color: 0x6b7348, roofColor: 0x4c5331, jobWeight: 0.5, military: true, shelter: true },
};
