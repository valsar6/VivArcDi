import { TOKEN_URL } from "./GithubDeviceFlow.js";
import { grantFromAnswer } from "./GithubGrant.js";
import { reasonOfStatus, UNREACHABLE_REASON } from "./GithubPullRequests.js";
const NOT_RENEWED_REASON = "GitHub did not renew the connection";
const BAD_REFRESH_TOKEN = "bad_refresh_token";
class GithubTokenRenewal {
  #deps;
  /**
   * Asks GitHub for a new pair of tokens in exchange for a refresh token. It sends the public
   * client id and the refresh token, never a secret, and only to `TOKEN_URL`.
   *
   * @param dependencies The client id, how to send a request and the clock.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
  }
  /**
   * Sends one request; a refresh token can be used once.
   *
   * @param refreshToken The saved refresh token.
   * @returns `renewed` with the new grant, `refused` when GitHub no longer accepts the refresh
   * token, else `unavailable` with a reason that holds no token; never rejects.
   */
  async renew(refreshToken) {
    const { clientId, send, now = Date.now } = this.#deps;
    try {
      const response = await send(TOKEN_URL, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: clientId, grant_type: "refresh_token", refresh_token: refreshToken }).toString()
      });
      const body = await response.json().catch(() => null) ?? {};
      if (body["error"] === BAD_REFRESH_TOKEN) {
        return { outcome: "refused" };
      }
      const grant = response.ok ? grantFromAnswer(body, now()) : null;
      if (grant !== null) {
        return { outcome: "renewed", grant };
      }
      return { outcome: "unavailable", reason: response.ok ? NOT_RENEWED_REASON : reasonOfStatus(response.status) };
    } catch {
      return { outcome: "unavailable", reason: UNREACHABLE_REASON };
    }
  }
}
export {
  GithubTokenRenewal,
  NOT_RENEWED_REASON
};
