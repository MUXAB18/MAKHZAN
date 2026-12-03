import { BusinessStatus, DocumentStatus, UserStatus } from '@makhzan/shared';
import { z } from 'zod';
import { listQuerySchema } from './pagination';

const values = <T extends string>(map: Record<string, T>) => Object.values(map) as [T, ...T[]];

export const adminUsersQuerySchema = listQuerySchema(
  ['createdAt', 'email', 'fullName', 'lastLoginAt'] as const,
  'createdAt',
).extend({ status: z.enum(values(UserStatus)).optional() });
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;

export const adminBusinessesQuerySchema = listQuerySchema(
  ['createdAt', 'legalName', 'country'] as const,
  'createdAt',
).extend({ status: z.enum(values(BusinessStatus)).optional() });
export type AdminBusinessesQuery = z.infer<typeof adminBusinessesQuerySchema>;

export const adminDocumentsQuerySchema = listQuerySchema(
  ['createdAt', 'expiresAt'] as const,
  'createdAt',
).extend({ status: z.enum(values(DocumentStatus)).optional() });
export type AdminDocumentsQuery = z.infer<typeof adminDocumentsQuerySchema>;

export const adminAuditQuerySchema = listQuerySchema(['createdAt'] as const, 'createdAt');
export type AdminAuditQuery = z.infer<typeof adminAuditQuerySchema>;
