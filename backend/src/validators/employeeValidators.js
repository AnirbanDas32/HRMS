import { z } from 'zod';

export const employeeListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  department: z.string().trim().min(1).max(100).optional(),
  status: z.enum(['active', 'on_leave', 'terminated']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict();
