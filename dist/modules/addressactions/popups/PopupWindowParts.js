const observeWithResizeObserver = (target, run) => {
  const observer = new ResizeObserver(run);
  observer.observe(target);
  return () => observer.disconnect();
};
export {
  observeWithResizeObserver
};
