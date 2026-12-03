import { httpError } from '../utils/httpError.js';

export function validateQuery(schema) {
  return function validateRequestQuery(request, _response, next) {
    const result = schema.safeParse(request.query);
    if (!result.success) {
      next(httpError(400, 'Request query is invalid'));
      return;
    }

    request.validatedQuery = result.data;
    next();
  };
}
