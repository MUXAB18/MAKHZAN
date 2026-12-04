import type { PrismaClient } from '../../src/client';

/**
 * Reference data required by every environment (including production): system roles,
 * permissions and the role -> permission mapping. Contains NO users and NO credentials.
 * Idempotent: safe to run repeatedly; it never deletes rows.
 */
export const PERMISSIONS = [
  ['user:read', 'View users'],
  ['user:manage', 'Create, update, suspend users'],
  ['role:manage', 'Assign roles and permissions'],
  ['business:read', 'View businesses'],
  ['business:manage', 'Edit any business'],
  ['business:verify', 'Verify or reject businesses'],
  ['document:read', 'View business documents'],
  ['document:review', 'Approve or reject business documents'],
  ['audit:read', 'View the audit log'],
  ['marketplace:read', 'View products, quotations and orders'],
  ['marketplace:manage', 'Moderate products and cancel orders'],
  ['announcement:send', 'Send platform announcements'],
] as const;

type PermissionKey = (typeof PERMISSIONS)[number][0];

export const ROLES: {
  key: string;
  name: string;
  description: string;
  permissions: PermissionKey[];
}[] = [
  {
    key: 'BUYER',
    name: 'Buyer',
    description: 'International wholesale buyer. Access is scoped through business membership.',
    permissions: [],
  },
  {
    key: 'SUPPLIER',
    name: 'Supplier',
    description: 'Supplier / exporter. Access is scoped through business membership.',
    permissions: [],
  },
  {
    key: 'ADMIN',
    name: 'Administrator',
    description: 'Full platform administration.',
    permissions: PERMISSIONS.map(([key]) => key),
  },
  {
    key: 'WAREHOUSE_MANAGER',
    name: 'Warehouse manager',
    description: 'Manages warehouse operations.',
    permissions: ['business:read'],
  },
  {
    key: 'QUALITY_INSPECTOR',
    name: 'Quality inspector',
    description: 'Inspects goods and reviews compliance documents.',
    permissions: ['business:read', 'document:read', 'document:review'],
  },
  {
    key: 'SUPPORT',
    name: 'Support staff',
    description: 'Customer support, read-only access.',
    permissions: ['user:read', 'business:read', 'document:read', 'marketplace:read'],
  },
];

export async function seedReferenceData(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(async (tx) => {
    for (const [key, description] of PERMISSIONS) {
      await tx.permission.upsert({
        where: { key },
        update: { description },
        create: { key, description },
      });
    }

    for (const role of ROLES) {
      const saved = await tx.role.upsert({
        where: { key: role.key },
        update: { name: role.name, description: role.description, isSystem: true },
        create: { key: role.key, name: role.name, description: role.description, isSystem: true },
      });

      for (const permissionKey of role.permissions) {
        const permission = await tx.permission.findUniqueOrThrow({ where: { key: permissionKey } });
        await tx.rolePermission.upsert({
          where: { roleId_permissionId: { roleId: saved.id, permissionId: permission.id } },
          update: {},
          create: { roleId: saved.id, permissionId: permission.id },
        });
      }
    }
  });
}
