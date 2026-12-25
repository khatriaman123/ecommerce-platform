export function validateApiBaseUrl(value) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('VITE_API_BASE_URL must be set for production builds.');
  }

  let apiUrl;
  try {
    apiUrl = new URL(value.trim());
  } catch {
    throw new Error('VITE_API_BASE_URL must be a valid HTTPS backend URL.');
  }

  const hostname = apiUrl.hostname.toLowerCase();
  const localHosts = ['localhost', '127.0.0.1', '[::1]'];
  if (
    apiUrl.protocol !== 'https:'
    || apiUrl.username
    || apiUrl.password
    || apiUrl.search
    || apiUrl.hash
    || localHosts.includes(hostname)
    || hostname.endsWith('.localhost')
  ) {
    throw new Error(
      'VITE_API_BASE_URL must be a public HTTPS backend URL without credentials.',
    );
  }
}
