class WaveDataMapper {
  /**
   * @param wave - The wave.
   * @returns Its id, names, icon and preview.
   */
  toData(wave) {
    const { id, name, italianName, icon, preview } = wave;
    return { id, name, italianName, icon, preview };
  }
}
export {
  WaveDataMapper
};
