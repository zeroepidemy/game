import type { DistrictState } from '@/systems/TerritorySystem';

/** Events emitted by the headless simulation (consumed by UI/notifications). */
export interface SimEvents {
  [key: string]: unknown;
  'infection:seeded': { building: number; count: number };
  'infection:firstSymptoms': { agent: number };
  'infection:firstZombie': { agent: number };
  'building:barricadeBroken': { building: number };
  'resistance:stage': { stage: number; name: string };
  'resistance:deployed': { type: 'police' | 'military'; count: number };
  'resistance:unitLost': { type: 'police' | 'military' };
  'resistance:kill': { type: 'police' | 'military' };
  'territory:changed': { district: number; from: DistrictState; to: DistrictState; worse: boolean; firstTime: boolean };
  'evolution:acquired': { id: string };
  'ability:used': { ability: string; target: number };
  'game:over': { victory: boolean; reason: string };
  'cure:milestone': { percent: number; name: string; text: string };
  'bubble:spawned': { id: number };
  'objective:completed': { index: number; title: string; reward: number };
}
