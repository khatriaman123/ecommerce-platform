import { validateApiBaseUrl } from './validateApiBaseUrl.js';

const configuredApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
const defaultApiBaseUrl = import.meta.env.DEV
  ? 'http://localhost:5000/api'
  : '';

if (import.meta.env.PROD) {
  validateApiBaseUrl(configuredApiBaseUrl);
}

export const API_BASE_URL = (
  configuredApiBaseUrl || defaultApiBaseUrl
).replace(/\/+$/, '');
