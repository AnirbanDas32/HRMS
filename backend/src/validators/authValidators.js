import { z } from 'zod';

const emailSchema = z.string().trim().email().max(254).transform((email) => email.toLowerCase());
const passwordSchema = z.string()
  .min(12)
  .max(72)
  .refine((password) => Buffer.byteLength(password, 'utf8') <= 72);

export const loginSchema = z.object({
  organizationSlug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
  email: emailSchema,
  password: z.string()
    .min(1)
    .max(72)
    .refine((password) => Buffer.byteLength(password, 'utf8') <= 72),
}).strict();

export const acceptInvitationSchema = z.object({
  token: z.string().min(43).max(128),
  displayName: z.string().trim().min(2).max(160),
  password: passwordSchema,
}).strict();

export const createInvitationSchema = z.object({
  email: emailSchema,
  roleKey: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9:_-]*$/).max(80).default('employee'),
}).strict();
