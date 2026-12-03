import { httpError } from '../utils/httpError.js';

export function validateBody(schema) {
  return function validateRequestBody(request, _response, next) {
    const result = schema.safeParse(request.body);
    if (!result.success) {
      next(httpError(400, 'Request body is invalid'));
      return;
    }

    request.validatedBody = result.data;
    next();
  };
}
