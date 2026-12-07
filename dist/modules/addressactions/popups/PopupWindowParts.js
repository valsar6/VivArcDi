import { watchSubtree } from "../../../core/dom/KeptElement.js";
const observeWithResizeObserver = (target, run) => {
  const observer = new ResizeObserver(run);
  observer.observe(target);
  return () => observer.disconnect();
};
function followPlacement(engaged, anchor, request, dependencies) {
  const { document, observeResize = observeWithResizeObserver, watchAttributes = watchSubtree(["class", "style"]) } = dependencies;
  const view = document.defaultView;
  const scrolling = { capture: true, passive: true };
  view?.addEventListener("resize", request);
  document.addEventListener("scroll", request, scrolling);
  engaged.stops.push(
    () => view?.removeEventListener("resize", request),
    () => document.removeEventListener("scroll", request, scrolling),
    observeResize(engaged.node, request),
    observeResize(anchor, request),
    watchAttributes(engaged.node, request)
  );
}
export {
  followPlacement
};
