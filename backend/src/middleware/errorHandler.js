import { environment } from '../config/environment.js';

export function notFoundHandler(request, response, next) {
  const error = new Error(`Route ${request.originalUrl} not found`);
  error.statusCode = 404;
  next(error);
}

export function errorHandler(error, _request, response, _next) {
  const requestedStatus = error.statusCode ?? error.status;
  const statusCode = Number.isInteger(requestedStatus) && requestedStatus >= 400 && requestedStatus < 600
    ? requestedStatus
    : 500;

  if (statusCode >= 500) {
    console.error(error);
  }

  response.status(statusCode).json({
    success: false,
    message: statusCode >= 500 && environment.nodeEnv === 'production'
      ? 'Internal server error'
      : error.message,
  });
}
