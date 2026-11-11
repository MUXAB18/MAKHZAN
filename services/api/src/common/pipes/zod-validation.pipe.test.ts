import { BadRequestException } from '@nestjs/common';
import { paginationQuerySchema } from '@makhzan/validators';
import { describe, expect, it } from 'vitest';
import { ZodValidationPipe } from './zod-validation.pipe.js';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(paginationQuerySchema);

  it('returns parsed data for valid input', () => {
    expect(pipe.transform({ page: '3' })).toMatchObject({ page: 3, pageSize: 20 });
  });

  it('throws a 400 with VALIDATION_FAILED details for invalid input', () => {
    try {
      pipe.transform({ page: '0' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const body = (error as BadRequestException).getResponse() as {
        code: string;
        details: { path: string }[];
      };
      expect(body.code).toBe('VALIDATION_FAILED');
      expect(body.details[0]?.path).toBe('page');
    }
  });
});
