export function getJwtConfig(environment = process.env) {
  const secret = environment.JWT_SECRET?.trim();
  const expiresIn = environment.JWT_EXPIRES_IN?.trim();

  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }

  if (!expiresIn) {
    throw new Error('JWT_EXPIRES_IN must be configured.');
  }

  return { secret, expiresIn };
}
