export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function getPasswordStrength(password) {
  if (!password) {
    return { level: 0, label: 'Not entered' };
  }

  const checks = [
    password.length >= 8,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
  ];
  const level = Math.max(1, checks.filter(Boolean).length);
  const label = password.length < 8 || level <= 1
    ? 'Weak'
    : level === 2
      ? 'Fair'
      : level === 3
        ? 'Good'
        : 'Strong';

  return { level, label };
}
