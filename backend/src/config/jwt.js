export function getJwtConfig() {
  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN;

  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }

  if (!expiresIn) {
    throw new Error('JWT_EXPIRES_IN must be configured.');
  }

  return { secret, expiresIn };
}
