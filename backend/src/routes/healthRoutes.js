import { Router } from 'express';

const healthRoutes = Router();

healthRoutes.get('/', (request, response) => {
  response.status(200).json({
    success: true,
    message: 'RMCS Backend is running',
    data: {
      status: 'healthy',
    },
  });
});

export default healthRoutes;
