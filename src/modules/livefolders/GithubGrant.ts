export interface GithubGrant {
  /** The access token. */
  token: string;
  /** The token that renews the access token, when the app expires tokens. */
  refreshToken?: string;
  /** When the access token expires, in milliseconds since the epoch. */
  expiresAt?: number;
  /** When the refresh token expires, in milliseconds since the epoch. */
  refreshExpiresAt?: number;
}

type Fields = Record<string, unknown>;

const MS_PER_SECOND = 1000;

const textOf = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);

const timeOf = (value: unknown): number | undefined => (typeof value === 'number' && Number.isFinite(value) ? value : undefined);

const after = (seconds: unknown, now: number): number | undefined => {
  const lifetime = timeOf(seconds);
  return lifetime === undefined ? undefined : now + lifetime * MS_PER_SECOND;
};

const grantOf = (token: unknown, refreshToken: unknown, expiresAt: number | undefined, refreshExpiresAt: number | undefined): GithubGrant | null => {
  const access = textOf(token);
  if (access === undefined) {
    return null;
  }
  const refresh = textOf(refreshToken);
  return {
    token: access,
    ...(refresh === undefined ? {} : { refreshToken: refresh }),
    ...(expiresAt === undefined ? {} : { expiresAt }),
    ...(refreshExpiresAt === undefined ? {} : { refreshExpiresAt }),
  };
};

/**
 * Reads the answer of GitHub's token endpoint, turning the lifetimes in seconds into times.
 *
 * @param body The parsed answer.
 * @param now When the answer arrived, in milliseconds since the epoch.
 * @returns The grant, or null when the answer carries no access token.
 */
export const grantFromAnswer = (body: Fields, now: number): GithubGrant | null =>
  grantOf(body['access_token'], body['refresh_token'], after(body['expires_in'], now), after(body['refresh_token_expires_in'], now));

/**
 * Reads a grant as it was stored; a value without a refresh token or expiry times is a grant too.
 *
 * @param data The parsed stored object.
 * @returns The grant, without any other member of the object, or null when it holds no token.
 */
export const grantFromStored = (data: Fields): GithubGrant | null =>
  grantOf(data['token'], data['refreshToken'], timeOf(data['expiresAt']), timeOf(data['refreshExpiresAt']));
