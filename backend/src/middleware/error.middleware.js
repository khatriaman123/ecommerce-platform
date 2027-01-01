import mongoose from 'mongoose';

export function notFoundHandler(_request, response) {
  response.status(404).json({
    status: 'error',
    message: 'Route not found.',
  });
}

function safeValidatorMessage(kind) {
  switch (kind) {
    case 'required':
      return 'This field is required.';
    case 'enum':
      return 'This field has an unsupported value.';
    case 'regexp':
      return 'This field format is invalid.';
    case 'min':
    case 'max':
      return 'This field is outside the allowed range.';
    case 'minlength':
      return 'This field is too short.';
    case 'maxlength':
      return 'This field is too long.';
    case 'validate':
      return 'This field failed validation.';
    default:
      return 'This field is invalid.';
  }
}

function safeValidationKind(kind) {
  switch (kind) {
    case 'required':
    case 'enum':
    case 'regexp':
    case 'min':
    case 'max':
    case 'minlength':
    case 'maxlength':
    case 'validate':
      return kind;
    default:
      return 'unknown';
  }
}

export function getMongooseValidationDiagnostic(error) {
  if (!(error instanceof mongoose.Error.ValidationError)) {
    return null;
  }

  const fields = [];
  for (const subError of Object.values(error.errors || {})) {
    const candidatePath = typeof subError?.path === 'string'
      ? subError.path
      : typeof subError?.properties?.path === 'string'
        ? subError.properties.path
        : null;
    const path = typeof candidatePath === 'string'
      && candidatePath.length <= 200
      && !/[\u0000-\u001f\u007f]/.test(candidatePath)
      ? candidatePath
      : null;
    const candidateKind = typeof subError?.kind === 'string'
      ? subError.kind
      : typeof subError?.properties?.kind === 'string'
        ? subError.properties.kind
        : 'unknown';
    const kind = safeValidationKind(candidateKind);
    if (path) {
      fields.push({
        path,
        kind,
        message: safeValidatorMessage(kind),
      });
    }
  }

  const modelName = error.modelName === 'Cart' || error.modelName === 'Order'
    ? error.modelName
    : 'Unknown';
  const operation = error.validationOperation === 'save'
    ? 'save'
    : 'unknown';

  return {
    modelName,
    operation,
    validationFields: fields,
  };
}

export function errorHandler(error, _request, response, _next) {
  if (response.headersSent) {
    console.error('Request failed after response headers were sent.');
    if (typeof response.end === 'function') {
      return response.end();
    }
    return undefined;
  }

  const statusCode = Number.isInteger(error.status)
    && error.status >= 400
    && error.status < 500
    ? error.status
    : 500;

  if (statusCode >= 500) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    const validationDiagnostic = getMongooseValidationDiagnostic(error);
    if (validationDiagnostic) {
      console.error(
        'Request failed with Mongoose validation details.',
        validationDiagnostic,
      );
    } else {
      console.error(`Request failed (${errorName}).`);
    }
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
