import type { Logger } from '../../core/support/Logger.js';
import type { SavingStorage } from '../../core/browser/SavingStorage.js';
import { StoredFormat } from '../../core/browser/StoredFormat.js';
import type { Readout, StoredReader } from '../../core/browser/StoredFormat.js';
import { grantFromStored } from './GithubGrant.js';
import type { GithubGrant } from './GithubGrant.js';
import type { GithubFetch } from './GithubPullRequests.js';
import type { GithubTokenRenewal, Renewal } from './GithubTokenRenewal.js';
import type { Lock } from './RenewalLock.js';

export const CONNECTION_STORAGE_KEY = 'vivarcdi.liveFolders.github';
export const USER_URL = 'https://api.github.com/user';

export type ConnectionListener = () => void;

export interface ConnectionDependencies {
  storage: StoredReader & Pick<SavingStorage, 'save' | 'reload'>;
  logger: Logger;
  send: GithubFetch;
  renewal: Pick<GithubTokenRenewal, 'renew'>;
  /** The lock that all windows of the profile share. */
  lock: Lock;
  now?: () => number;
}

/** What the connection offers for a request: `refused` means that this call discarded it. */
export type Access =
  | { answer: 'token'; token: string }
  | { answer: 'none' }
  | { answer: 'refused' }
  | { answer: 'unavailable'; reason: string };

const RENEWAL_MARGIN_MS = 3_600_000;
const NONE: Access = { answer: 'none' };

const using = (token: string): Access => ({ answer: 'token', token });

interface Stored extends GithubGrant {
  login: string;
}

const FORMAT = new StoredFormat<Stored | null>({
  empty: null,
  read: (data): Readout<Stored | null> | null => {
    if (typeof data !== 'object' || data === null || Array.isArray(data)) {
      return null;
    }
    const stored = data as Record<string, unknown>;
    const grant = grantFromStored(stored);
    const value = grant === null ? null : { ...grant, login: typeof stored['login'] === 'string' ? stored['login'] : '' };
    return { value, skipped: false };
  },
});

export class GithubConnection {
  #deps: ConnectionDependencies;
  #listeners = new Set<ConnectionListener>();

  /**
   * The connection of the browser profile to GitHub: the grant that the device flow returned and
   * the login of its owner, kept in the interface's storage under its own key, apart from the live
   * folders. It is read from the storage each time, so that a connection made in another window
   * is seen too. The access token goes only into the `Authorization` header of a `GET` to
   * `api.github.com`; neither it nor the refresh token is ever logged. It alone decides which
   * access token a request uses, renewing it under a lock that all windows share, so that one
   * refresh token is used for one renewal only.
   *
   * @param dependencies The storage, the logger, how to send a request, the renewal, the lock and the clock.
   */
  constructor(dependencies: ConnectionDependencies) {
    this.#deps = dependencies;
  }

  /**
   * @returns The token, or null when GitHub is not connected.
   */
  public get token(): string | null {
    return this.#read()?.token ?? null;
  }

  /**
   * @returns The login of the connected user, an empty text when it could not be read, or null when GitHub is not connected.
   */
  public get login(): string | null {
    return this.#read()?.login ?? null;
  }

  /**
   * @returns Whether a token is stored.
   */
  public get connected(): boolean {
    return this.token !== null;
  }

  /**
   * The access token to send now. It is renewed first when it expires within one hour; when that
   * renewal gets no answer and the token is still valid, it is used. A connection whose refresh
   * token has expired is discarded without sending it. A renewal tells no listener.
   *
   * @returns The token, or why there is none.
   */
  public async access(): Promise<Access> {
    const seen = this.#read();
    if (seen === null) {
      return NONE;
    }
    if (this.#passed(seen.refreshExpiresAt)) {
      return this.#discard(seen);
    }
    const { refreshToken, expiresAt } = seen;
    if (refreshToken === undefined || expiresAt === undefined || expiresAt - this.#now() > RENEWAL_MARGIN_MS) {
      return using(seen.token);
    }
    const access = await this.#renew(seen, refreshToken);
    return access.answer === 'unavailable' && !this.#passed(expiresAt) ? using(seen.token) : access;
  }

  /**
   * What to do after GitHub answered 401: use the token saved meanwhile, else renew once, else,
   * without a usable refresh token, discard the connection.
   *
   * @param token The access token that was refused.
   * @returns The token to repeat the request with, or why there is none.
   */
  public async afterRefusal(token: string): Promise<Access> {
    const seen = this.#read();
    if (seen === null) {
      return NONE;
    }
    if (seen.token !== token) {
      return using(seen.token);
    }
    const { refreshToken } = seen;
    return refreshToken === undefined || this.#passed(seen.refreshExpiresAt) ? this.#discard(seen) : this.#renew(seen, refreshToken);
  }

  /**
   * Stores a grant, reads the login of its owner from GitHub and tells the listeners. When the
   * login cannot be read the grant is kept all the same.
   *
   * @param grant What GitHub returned at the sign-in.
   * @returns The login of the user, or an empty text when it could not be read.
   */
  public async save(grant: GithubGrant): Promise<string> {
    const login = await this.#loginOf(grant.token);
    void this.#write({ ...grant, login });
    this.#notify();
    return login;
  }

  /**
   * Forgets the token and tells the listeners.
   */
  public forget(): void {
    void this.#write(null);
    this.#notify();
  }

  /**
   * Forgets the token only when it is the one stored now, in one synchronous step, so that a
   * token saved meanwhile in another window is not erased. When it differs, or none is stored,
   * nothing is written and nobody is told.
   *
   * @param token The token that was used and refused.
   * @returns Whether it was forgotten; false when the stored token differs or there is none.
   */
  public forgetIf(token: string): boolean {
    if (this.token !== token) {
      return false;
    }
    this.forget();
    return true;
  }

  /**
   * @param listener Called after a token was saved or forgotten here.
   * @returns A function that removes the listener.
   */
  public onChange(listener: ConnectionListener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  async #loginOf(token: string): Promise<string> {
    try {
      const response = await this.#deps.send(USER_URL, {
        method: 'GET',
        headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' },
      });
      const body = (await response.json()) as { login?: unknown };
      return response.ok && typeof body.login === 'string' ? body.login : '';
    } catch {
      this.#deps.logger.warn('could not read the GitHub login of the connection');
      return '';
    }
  }

  #read(): Stored | null {
    return this.#deps.storage.read(CONNECTION_STORAGE_KEY, FORMAT).value;
  }

  async #write(stored: Stored | null): Promise<void> {
    const outcome = await this.#deps.storage.save(CONNECTION_STORAGE_KEY, JSON.stringify(stored ?? {}));
    if (outcome === 'failed') {
      this.#deps.logger.warn('the GitHub connection could not be stored');
    }
  }

  #now(): number {
    return (this.#deps.now ?? Date.now)();
  }

  #passed(time: number | undefined): boolean {
    return time !== undefined && time <= this.#now();
  }

  #discard(seen: Stored): Promise<Access> {
    return this.#deps.lock(CONNECTION_STORAGE_KEY, () => this.#whileSaved(seen, () => this.#refuse()));
  }

  #renew(seen: Stored, refreshToken: string): Promise<Access> {
    return this.#deps.lock(CONNECTION_STORAGE_KEY, () =>
      this.#whileSaved(seen, async () => {
        const renewal = await this.#deps.renewal.renew(refreshToken);
        return this.#whileSaved(seen, () => this.#apply(renewal, seen.login));
      }),
    );
  }

  async #whileSaved(seen: Stored, act: () => Promise<Access>): Promise<Access> {
    await this.#deps.storage.reload(CONNECTION_STORAGE_KEY);
    const saved = this.#read();
    if (saved === null) {
      return NONE;
    }
    return saved.token === seen.token && saved.refreshToken === seen.refreshToken ? act() : using(saved.token);
  }

  async #apply(renewal: Renewal, login: string): Promise<Access> {
    if (renewal.outcome === 'refused') {
      return this.#refuse();
    }
    if (renewal.outcome === 'unavailable') {
      this.#deps.logger.warn('could not renew the GitHub token', renewal.reason);
      return { answer: 'unavailable', reason: renewal.reason };
    }
    await this.#write({ ...renewal.grant, login });
    return using(renewal.grant.token);
  }

  async #refuse(): Promise<Access> {
    const written = this.#write(null);
    this.#notify();
    await written;
    return { answer: 'refused' };
  }

  #notify(): void {
    [...this.#listeners].forEach((listener) => listener());
  }
}
