export function notFoundHandler(_request, response) {
  response.status(404).json({
    status: 'error',
    message: 'Route not found.',
  });
}

export function errorHandler(error, _request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  const statusCode = Number.isInteger(error.status)
    && error.status >= 400
    && error.status < 500
    ? error.status
    : 500;

  if (statusCode >= 500) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    console.error(`Request failed (${errorName}).`);
  }

  const message = statusCode === 413
    ? 'Request body is too large.'
    : statusCode === 400
      ? 'Invalid request body.'
      : 'Request failed.';

  return response.status(statusCode).json({
    status: 'error',
    message,
  });
}
