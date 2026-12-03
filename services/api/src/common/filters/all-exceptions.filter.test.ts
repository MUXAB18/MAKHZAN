import { BadRequestException, type ArgumentsHost } from '@nestjs/common';
import { Prisma } from '@makhzan/database';
import { describe, expect, it, vi } from 'vitest';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

function run(exception: unknown) {
  const json = vi.fn<(body: { error: { code: string; message: string } }) => void>();
  const status = vi.fn((_code: number) => ({ json }));
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', originalUrl: '/api/v1/x', url: '/x' }),
      getResponse: () => ({ status }),
    }),
  } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  const body = json.mock.calls[0]?.[0];
  if (!body) throw new Error('The filter did not write a response');
  return { status: status.mock.calls[0]?.[0] as number, body };
}

const known = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('internal db detail', { code, clientVersion: 'test' });

describe('AllExceptionsFilter', () => {
  it('maps unique violations to 409 without leaking internals', () => {
    const { status, body } = run(known('P2002'));
    expect(status).toBe(409);
    expect(body.error.code).toBe('ALREADY_EXISTS');
    expect(JSON.stringify(body)).not.toContain('internal db detail');
  });

  it('maps foreign-key violations to 409', () => {
    expect(run(known('P2003')).status).toBe(409);
  });

  it('maps missing records to 404', () => {
    expect(run(known('P2025'))).toMatchObject({
      status: 404,
      body: { error: { code: 'NOT_FOUND' } },
    });
  });

  it('maps connection failures to 503', () => {
    const error = new Prisma.PrismaClientInitializationError(
      'cannot reach db at secret-host',
      'test',
    );
    const { status, body } = run(error);
    expect(status).toBe(503);
    expect(JSON.stringify(body)).not.toContain('secret-host');
  });

  it('hides unknown errors behind a 500', () => {
    const { status, body } = run(new Error('boom: password=hunter2'));
    expect(status).toBe(500);
    expect(body.error).toEqual({ code: 'INTERNAL_ERROR', message: 'Internal server error' });
  });

  it('keeps HttpException handling', () => {
    expect(
      run(new BadRequestException({ code: 'VALIDATION_FAILED', message: 'x' })).body.error.code,
    ).toBe('VALIDATION_FAILED');
  });
});
