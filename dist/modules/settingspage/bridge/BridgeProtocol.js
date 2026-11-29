const BRIDGE_PORT_NAME = "vivarcdi-settings";
const UNAVAILABLE = "unavailable";
const UNKNOWN_CALL = "unknown-call";
const FAILED = "failed";
function asBridgeRequest(message) {
  if (typeof message !== "object" || message === null) {
    return null;
  }
  const { vivarcdi, call } = message;
  return typeof vivarcdi === "string" && typeof call === "string" ? message : null;
}
export {
  BRIDGE_PORT_NAME,
  FAILED,
  UNAVAILABLE,
  UNKNOWN_CALL,
  asBridgeRequest
};
