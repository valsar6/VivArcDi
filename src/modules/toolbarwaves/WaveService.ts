import type { WaveChoice } from './WaveController.js';
import type { WaveData } from './WaveDataMapper.js';
import type { WaveId } from './WaveStrategy.js';

/** Where the module publishes its service, for the settings page and the live scenarios. */
export const WAVE_SERVICE_KEY = Symbol.for('vivarcdi.waves');

/** What the settings page may do with the waves. */
export interface WaveService {
  readonly waves: readonly WaveData[];
  current(): WaveId | null;
  needsConfirmation(id: WaveId): boolean;
  choose(id: WaveId, choice: WaveChoice): Promise<void>;
  onChange(listener: (current: WaveId | null) => void): () => void;
}
