import { pingDatabase } from '../config/db.js';

export function getHealth(_request, response) {
  response.status(200).json({
    status: 'ok',
    message: 'Backend is running',
  });
}

export async function getDatabaseHealth(_request, response) {
  try {
    const connected = await pingDatabase();

    if (!connected) {
      return response.status(503).json({
        status: 'error',
        database: 'disconnected',
      });
    }

    return response.status(200).json({
      status: 'ok',
      database: 'connected',
    });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`MongoDB health check failed (${errorName}).`);

    return response.status(503).json({
      status: 'error',
      database: 'unavailable',
    });
  }
}
