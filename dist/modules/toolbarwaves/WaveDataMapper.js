class WaveDataMapper {
  /**
   * @param wave - The wave.
   * @returns Its id, names, icon and preview, and whether the user's lists are kept.
   */
  toData(wave) {
    const { id, name, italianName, icon, preview, replacesUserLists } = wave;
    return { id, name, italianName, icon, keepsCopy: replacesUserLists, preview };
  }
}
export {
  WaveDataMapper
};
