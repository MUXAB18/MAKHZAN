import type { Prisma } from '@makhzan/database';
import type { AuthUser } from '@makhzan/shared';

/** Everything needed to compute a user's roles and permissions in one query. */
export const authUserInclude = {
  roles: {
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  },
} satisfies Prisma.UserInclude;

export type UserWithRoles = Prisma.UserGetPayload<{ include: typeof authUserInclude }>;

/** Request-scoped identity set by JwtAuthGuard. Roles/permissions come from the database, never the token. */
export type AuthenticatedUser = AuthUser & { sessionId: string };

/** Maps a database user to the public shape. Deliberately omits passwordHash and internal fields. */
export function toAuthUser(user: UserWithRoles): AuthUser {
  const roles = new Set<string>();
  const permissions = new Set<string>();
  for (const { role } of user.roles) {
    roles.add(role.key);
    for (const { permission } of role.permissions) permissions.add(permission.key);
  }
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    roles: [...roles].sort(),
    permissions: [...permissions].sort(),
    createdAt: user.createdAt.toISOString(),
  };
}
