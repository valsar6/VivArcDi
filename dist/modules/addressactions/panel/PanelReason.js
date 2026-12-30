const REASON_ATTRIBUTE = "data-vivarcdi-reason";
let lines = 0;
function showPanelReason(control, reason, container) {
  const shown = Array.from(container.querySelectorAll(`[${REASON_ATTRIBUTE}]`));
  let line = shown.find((entry) => entry.textContent === reason);
  if (line === void 0) {
    line = container.ownerDocument.createElement("span");
    line.setAttribute(REASON_ATTRIBUTE, "");
    line.setAttribute("id", `vivarcdi-reason-${lines += 1}`);
    line.textContent = reason;
    container.append(line);
  }
  control.setAttribute("aria-describedby", line.getAttribute("id") ?? "");
}
export {
  showPanelReason
};
