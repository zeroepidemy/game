import type { Simulation } from '@/simulation/Simulation';
import type { Unit, ResistanceState } from '@/simulation/HumanResistance';
import type { Resources } from './ResourceSystem';
import type { DistrictState } from './TerritorySystem';
import type { Outcome } from './OutcomeSystem';
import type { InfectionTotals } from '@/simulation/Infection';
import type { AbilityId } from '@/data/evolutions/types';
import type { Bubble } from './BubbleSystem';

export const SAVE_KEY = 'marco-zero:save:v2';
const SAVE_VERSION = 2;

type TypedArray = Uint8Array | Int16Array | Uint16Array | Int32Array | Float32Array;

const POP_FIELDS = ['health', 'home', 'work', 'location', 'dest', 'x', 'y', 'next', 'timer', 'panic', 'hp', 'target', 'scheduleOffset', 'leisure'] as const;

export interface SaveData {
  version: number;
  savedAt: number;
  seed: string;
  populationCount: number;
  tick: number;
  rngState: number;
  pop: Record<(typeof POP_FIELDS)[number], string>;
  barricade: string;
  infection: { started: boolean; totals: InfectionTotals };
  evolutions: string[];
  resources: Resources;
  abilities: { cooldownUntil: Partial<Record<AbilityId, number>>; frenzyUntil: number; rallyTarget: number; rallyUntil: number; rallied: string };
  bubbles: { list: Bubble[]; nextId: number; collected: number; sabotaged: number; missed: number; touched: string };
  objectives: { index: number; stats: { rallies: number; barricadesBroken: number } };
  resistance: { state: ResistanceState; units: Unit[]; quarantined: boolean[]; evacuationTarget: number[] };
  territory: { states: DistrictState[]; control: number[]; infection: number[]; peak: number[] };
  outcome: Outcome | null;
}

/** Serialize the whole simulation into plain JSON (typed arrays as base64). */
export function serialize(sim: Simulation, seed: string): SaveData {
  const pop = {} as SaveData['pop'];
  for (const f of POP_FIELDS) pop[f] = toBase64(sim.pop[f]);
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    seed,
    populationCount: sim.pop.count,
    tick: sim.tick,
    rngState: sim.rng.getState(),
    pop,
    barricade: toBase64(sim.barricade),
    infection: { started: sim.infection.started, totals: { ...sim.infection.totals } },
    evolutions: [...sim.evolutions.owned],
    resources: { ...sim.resources.r },
    abilities: {
      cooldownUntil: { ...sim.abilities.cooldownUntil },
      frenzyUntil: sim.abilities.frenzyUntil,
      rallyTarget: sim.abilities.rallyTarget,
      rallyUntil: sim.abilities.rallyUntil,
      rallied: toBase64(sim.abilities.rallied),
    },
    bubbles: {
      list: sim.bubbles.bubbles.map((b) => ({ ...b })),
      nextId: sim.bubbles.nextId,
      collected: sim.bubbles.collected,
      sabotaged: sim.bubbles.sabotaged,
      missed: sim.bubbles.missed,
      touched: toBase64(sim.bubbles.touched),
    },
    objectives: { index: sim.objectives.index, stats: { ...sim.objectives.stats } },
    resistance: {
      state: structuredClone(sim.resistance.state),
      units: sim.resistance.units.map((u) => ({ ...u })),
      quarantined: [...sim.resistance.quarantined],
      evacuationTarget: [...sim.resistance.evacuationTarget],
    },
    territory: { states: [...sim.territory.states], control: [...sim.territory.control], infection: [...sim.territory.infection], peak: [...sim.territory.peak] },
    outcome: sim.outcome ? { ...sim.outcome } : null,
  };
}

/** Restore a save into a simulation built with the same seed and population size. */
export function restore(sim: Simulation, data: SaveData): void {
  if (data.version !== SAVE_VERSION) throw new Error(`Unsupported save version ${data.version}`);
  if (data.populationCount !== sim.pop.count) throw new Error('Population size mismatch');
  sim.tick = data.tick;
  sim.rng.setState(data.rngState);
  for (const f of POP_FIELDS) fromBase64(data.pop[f], sim.pop[f]);
  fromBase64(data.barricade, sim.barricade);
  sim.infection.started = data.infection.started;
  Object.assign(sim.infection.totals, data.infection.totals);
  sim.evolutions.owned = [...data.evolutions];
  sim.evolutions.recompute();
  Object.assign(sim.resources.r, data.resources);
  sim.resources.syncCounters(sim);
  sim.abilities.cooldownUntil = { ...data.abilities.cooldownUntil };
  sim.abilities.frenzyUntil = data.abilities.frenzyUntil;
  sim.abilities.rallyTarget = data.abilities.rallyTarget;
  sim.abilities.rallyUntil = data.abilities.rallyUntil;
  sim.abilities.rallied = new Uint8Array(atob(data.abilities.rallied).length);
  fromBase64(data.abilities.rallied, sim.abilities.rallied);
  sim.bubbles.bubbles = data.bubbles.list.map((b) => ({ ...b }));
  sim.bubbles.nextId = data.bubbles.nextId;
  sim.bubbles.collected = data.bubbles.collected;
  sim.bubbles.sabotaged = data.bubbles.sabotaged;
  sim.bubbles.missed = data.bubbles.missed;
  fromBase64(data.bubbles.touched, sim.bubbles.touched);
  sim.objectives.index = data.objectives.index;
  Object.assign(sim.objectives.stats, data.objectives.stats);
  Object.assign(sim.resistance.state, data.resistance.state);
  sim.resistance.units = data.resistance.units.map((u) => ({ ...u }));
  sim.resistance.quarantined = [...data.resistance.quarantined];
  sim.resistance.evacuationTarget = [...data.resistance.evacuationTarget];
  sim.resistance.syncCounters(sim);
  sim.territory.states = [...data.territory.states];
  sim.territory.control = [...data.territory.control];
  sim.territory.infection = [...data.territory.infection];
  sim.territory.peak = [...data.territory.peak];
  sim.outcome = data.outcome ? { ...data.outcome } : null;
  sim.computeAggregates();
  sim.rebuildGrids();
}

export function saveToStorage(storage: Storage, data: SaveData): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false; // quota or private mode: the game keeps running without saves
  }
}

export function loadFromStorage(storage: Storage): SaveData | null {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    return data.version === SAVE_VERSION ? data : null;
  } catch {
    return null;
  }
}

export function clearStorage(storage: Storage): void {
  try {
    storage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

function toBase64(arr: TypedArray): string {
  const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(bin);
}

function fromBase64(b64: string, target: TypedArray): void {
  const bin = atob(b64);
  const bytes = new Uint8Array(target.buffer, target.byteOffset, target.byteLength);
  if (bin.length !== bytes.length) throw new Error('Corrupted save data');
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
}
