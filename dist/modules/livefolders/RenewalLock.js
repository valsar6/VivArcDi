const queue = () => {
  let last = Promise.resolve();
  return (_name, run) => {
    const next = last.then(run);
    last = next.catch(() => void 0);
    return next;
  };
};
const lockFor = (locks) => locks === void 0 ? queue() : (name, run) => locks.request(name, run);
export {
  lockFor
};
