/** Events emitted by the headless simulation (consumed by UI/notifications). */
export interface SimEvents {
  [key: string]: unknown;
  'infection:seeded': { building: number; count: number };
  'infection:firstSymptoms': { agent: number };
  'infection:firstZombie': { agent: number };
  'building:barricadeBroken': { building: number };
}
