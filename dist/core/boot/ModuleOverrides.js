const NO_OVERRIDES = {
  apply: (_storage, _privateWindow, modules) => Promise.resolve({ ...modules })
};
export {
  NO_OVERRIDES
};
