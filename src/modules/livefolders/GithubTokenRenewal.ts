import { TOKEN_URL } from './GithubDeviceFlow.js';
import type { DeviceFetch } from './GithubDeviceFlow.js';
import { grantFromAnswer } from './GithubGrant.js';
import type { GithubGrant } from './GithubGrant.js';
import { reasonOfStatus, UNREACHABLE_REASON } from './GithubPullRequests.js';

export type Renewal =
  | { outcome: 'renewed'; grant: GithubGrant }
  | { outcome: 'refused' }
  | { outcome: 'unavailable'; reason: string };

export interface TokenRenewalDependencies {
  /** The client id of the VivArcDi OAuth App; it is public. */
  clientId: string;
  send: DeviceFetch;
  /** The clock the expiry times of a grant are counted from. */
  now?: () => number;
}

export const NOT_RENEWED_REASON = 'GitHub did not renew the connection';

const BAD_REFRESH_TOKEN = 'bad_refresh_token';

export class GithubTokenRenewal {
  #deps: TokenRenewalDependencies;

  /**
   * Asks GitHub for a new pair of tokens in exchange for a refresh token. It sends the public
   * client id and the refresh token, never a secret, and only to `TOKEN_URL`.
   *
   * @param dependencies The client id, how to send a request and the clock.
   */
  constructor(dependencies: TokenRenewalDependencies) {
    this.#deps = dependencies;
  }

  /**
   * Sends one request; a refresh token can be used once.
   *
   * @param refreshToken The saved refresh token.
   * @returns `renewed` with the new grant, `refused` when GitHub no longer accepts the refresh
   * token, else `unavailable` with a reason that holds no token; never rejects.
   */
  public async renew(refreshToken: string): Promise<Renewal> {
    const { clientId, send, now = Date.now } = this.#deps;
    try {
      const response = await send(TOKEN_URL, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: clientId, grant_type: 'refresh_token', refresh_token: refreshToken }).toString(),
      });
      const body = ((await response.json().catch(() => null)) ?? {}) as Record<string, unknown>;
      if (body['error'] === BAD_REFRESH_TOKEN) {
        return { outcome: 'refused' };
      }
      const grant = response.ok ? grantFromAnswer(body, now()) : null;
      if (grant !== null) {
        return { outcome: 'renewed', grant };
      }
      return { outcome: 'unavailable', reason: response.ok ? NOT_RENEWED_REASON : reasonOfStatus(response.status) };
    } catch {
      return { outcome: 'unavailable', reason: UNREACHABLE_REASON };
    }
  }
}
