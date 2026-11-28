import type { PreviewShape, WaveId, WaveStrategy } from './WaveStrategy.js';

/** What the service serves about a wave: plain JSON, with no function and no DOM node. */
export interface WaveData {
  readonly id: WaveId;
  readonly name: string;
  readonly italianName: string;
  readonly icon: string;
  readonly preview: PreviewShape;
}

/** Maps a wave strategy to its served data. */
export class WaveDataMapper {
  /**
   * @param wave - The wave.
   * @returns Its id, names, icon and preview.
   */
  public toData(wave: WaveStrategy): WaveData {
    const { id, name, italianName, icon, preview } = wave;
    return { id, name, italianName, icon, preview };
  }
}
