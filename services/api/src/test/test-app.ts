import { randomBytes } from 'node:crypto';
import type { INestApplication, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { API_PREFIX, API_VERSION } from '@makhzan/shared';
import request, { type Response } from 'supertest';
import { PrismaService } from '../database/prisma.service.js';
import { EmailProvider } from '../modules/email/email-provider.js';
import { CapturingEmailProvider } from './capturing-email.provider.js';

export const TEST_PASSWORD = 'correct-horse-battery-9';

export interface TestContext {
  app: INestApplication;
  prisma: PrismaService;
  mail: CapturingEmailProvider;
  http: () => ReturnType<typeof request>;
  /** Unique, cleaned-up email addresses for this test file. */
  email: (label?: string) => string;
  cleanup: () => Promise<void>;
}

export async function createTestApp(
  options: { controllers?: Type[]; env?: Record<string, string> } = {},
): Promise<TestContext> {
  const previous: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(options.env ?? {})) {
    previous[key] = process.env[key];
    process.env[key] = value;
  }

  // ConfigModule validates the environment when AppModule is first imported, so overrides above
  // must be in place before this dynamic import (each test file gets a fresh module graph).
  const { AppModule } = await import('../app.module.js');

  const mail = new CapturingEmailProvider();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: options.controllers ?? [],
  })
    .overrideProvider(EmailProvider)
    .useValue(mail)
    .compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix(`${API_PREFIX}/${API_VERSION}`);
  await app.init();

  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  const prisma = app.get(PrismaService);
  const tag = `authtest-${randomBytes(4).toString('hex')}`;
  let counter = 0;

  return {
    app,
    prisma,
    mail,
    http: () => request(app.getHttpServer()),
    email: (label = 'user') => `${tag}-${label}-${++counter}@example.test`,
    cleanup: async () => {
      const users = await prisma.user.findMany({
        where: { email: { startsWith: tag } },
        select: { id: true },
      });
      const ids = users.map((u) => u.id);
      // Businesses created through these users (members/profiles cascade; documents are restricted).
      const businesses = await prisma.business.findMany({
        where: { members: { some: { userId: { in: ids } } } },
        select: { id: true },
      });
      const businessIds = businesses.map((b) => b.id);
      await prisma.auditLog.deleteMany({
        where: {
          OR: [
            { entityId: { in: [...ids, ...businessIds] } },
            { actorId: { in: ids } },
            { businessId: { in: businessIds } },
          ],
        },
      });
      // Marketplace rows reference businesses with ON DELETE RESTRICT: remove children first.
      const party = {
        OR: [{ buyerBusinessId: { in: businessIds } }, { supplierBusinessId: { in: businessIds } }],
      };
      await prisma.message.deleteMany({ where: { senderBusinessId: { in: businessIds } } });
      await prisma.conversation.deleteMany({ where: party });
      await prisma.order.deleteMany({ where: party });
      await prisma.quotation.deleteMany({ where: party });
      await prisma.product.deleteMany({ where: { supplierBusinessId: { in: businessIds } } });
      await prisma.businessDocument.deleteMany({ where: { businessId: { in: businessIds } } });
      await prisma.business.deleteMany({ where: { id: { in: businessIds } } });
      await prisma.user.deleteMany({ where: { id: { in: ids } } }); // tokens cascade
      await app.close();
    },
  };
}

/**
 * Registers and verifies a user through the real endpoints; returns credentials.
 * Registration never assigns roles, so the helper grants `role` directly (default BUYER, which may
 * sign in from WEB). Pass `null` to keep the account role-less.
 */
export async function createActiveUser(
  ctx: TestContext,
  label = 'active',
  role: string | null = 'BUYER',
) {
  const email = ctx.email(label);
  await ctx
    .http()
    .post('/api/v1/auth/register')
    .send({ email, password: TEST_PASSWORD, fullName: 'Test User' })
    .expect(201);
  await ctx
    .http()
    .post('/api/v1/auth/verify-email')
    .send({ token: ctx.mail.latestToken(email) })
    .expect(200);
  if (role) {
    const user = await ctx.prisma.user.findUniqueOrThrow({ where: { email } });
    const roleRow = await ctx.prisma.role.findUniqueOrThrow({ where: { key: role } });
    await ctx.prisma.userRole.create({ data: { userId: user.id, roleId: roleRow.id } });
  }
  return { email, password: TEST_PASSWORD };
}

export function login(
  ctx: TestContext,
  email: string,
  password = TEST_PASSWORD,
  clientType: 'MOBILE' | 'WEB' | 'ADMIN' = 'WEB',
): Promise<Response> {
  return Promise.resolve(
    ctx.http().post('/api/v1/auth/login').send({ email, password, clientType }),
  );
}
