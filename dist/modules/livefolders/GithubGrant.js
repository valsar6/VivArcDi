const MS_PER_SECOND = 1e3;
const textOf = (value) => typeof value === "string" && value !== "" ? value : void 0;
const timeOf = (value) => typeof value === "number" && Number.isFinite(value) ? value : void 0;
const after = (seconds, now) => {
  const lifetime = timeOf(seconds);
  return lifetime === void 0 ? void 0 : now + lifetime * MS_PER_SECOND;
};
const grantOf = (token, refreshToken, expiresAt, refreshExpiresAt) => {
  const access = textOf(token);
  if (access === void 0) {
    return null;
  }
  const refresh = textOf(refreshToken);
  return {
    token: access,
    ...refresh === void 0 ? {} : { refreshToken: refresh },
    ...expiresAt === void 0 ? {} : { expiresAt },
    ...refreshExpiresAt === void 0 ? {} : { refreshExpiresAt }
  };
};
const grantFromAnswer = (body, now) => grantOf(body["access_token"], body["refresh_token"], after(body["expires_in"], now), after(body["refresh_token_expires_in"], now));
const grantFromStored = (data) => grantOf(data["token"], data["refreshToken"], timeOf(data["expiresAt"]), timeOf(data["refreshExpiresAt"]));
export {
  grantFromAnswer,
  grantFromStored
};
