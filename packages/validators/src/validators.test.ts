import { describe, expect, it } from 'vitest';
import {
  baseUrlSchema,
  commaSeparatedList,
  contactDetailsSchema,
  countryCodeSchema,
  currencyCodeSchema,
  decimalStringSchema,
  emailSchema,
  fieldErrors,
  idParamSchema,
  listQuerySchema,
  optionalText,
  parseEnv,
  phoneSchema,
  requiredText,
} from './index';
import { z } from 'zod';

describe('common schemas', () => {
  it('normalizes email to trimmed lower-case', () => {
    expect(emailSchema.parse('  Buyer@Example.COM ')).toBe('buyer@example.com');
    expect(emailSchema.safeParse('nope').success).toBe(false);
  });

  it('normalizes country and currency codes', () => {
    expect(countryCodeSchema.parse(' pk ')).toBe('PK');
    expect(currencyCodeSchema.parse('usd')).toBe('USD');
    expect(countryCodeSchema.safeParse('PAK').success).toBe(false);
    expect(currencyCodeSchema.safeParse('US').success).toBe(false);
  });

  it('accepts E.164 phones only', () => {
    expect(phoneSchema.parse('+923001234567')).toBe('+923001234567');
    expect(phoneSchema.safeParse('03001234567').success).toBe(false);
  });

  it('validates decimal strings against Decimal(18,2) and rejects numbers', () => {
    const money = decimalStringSchema();
    expect(money.parse('1234567.89')).toBe('1234567.89');
    expect(money.safeParse('1.234').success).toBe(false);
    expect(money.safeParse('-5').success).toBe(false);
    expect(money.safeParse(12.5).success).toBe(false);
    expect(money.safeParse('12345678901234567').success).toBe(false); // 17 integer digits
  });

  it('validates uuid path params', () => {
    expect(idParamSchema.safeParse({ id: 'x' }).success).toBe(false);
    expect(idParamSchema.safeParse({ id: '019e1111-2222-7333-8444-555566667777' }).success).toBe(
      true,
    );
  });
});

describe('list query', () => {
  const schema = listQuerySchema(['createdAt', 'legalName'] as const, 'createdAt');

  it('applies defaults and accepts allow-listed sort fields', () => {
    expect(schema.parse({})).toMatchObject({
      page: 1,
      pageSize: 20,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    expect(schema.parse({ sortBy: 'legalName', search: ' abc ' })).toMatchObject({
      sortBy: 'legalName',
      search: 'abc',
    });
  });

  it('rejects sort fields outside the allow-list', () => {
    expect(schema.safeParse({ sortBy: 'passwordHash' }).success).toBe(false);
  });
});

describe('form helpers', () => {
  it('treats empty strings as missing for optional fields', () => {
    const schema = z.object({ name: requiredText('Name'), note: optionalText('Note') });
    expect(schema.parse({ name: ' Ali ', note: '' })).toEqual({ name: 'Ali', note: undefined });
    expect(schema.safeParse({ name: '', note: '' }).success).toBe(false);
  });

  it('validates contact details with optional phone', () => {
    expect(contactDetailsSchema.parse({ email: 'A@B.CO', phone: '' })).toEqual({
      email: 'a@b.co',
      phone: undefined,
    });
  });

  it('flattens errors by field', () => {
    const result = contactDetailsSchema.safeParse({ email: 'bad', phone: '123' });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(Object.keys(fieldErrors(result.error)).sort()).toEqual(['email', 'phone']);
  });
});

describe('env utilities', () => {
  it('parses lists and base URLs', () => {
    expect(commaSeparatedList.parse(' a , b ,, ')).toEqual(['a', 'b']);
    expect(commaSeparatedList.parse(undefined)).toEqual([]);
    expect(baseUrlSchema.parse('http://localhost:4000///')).toBe('http://localhost:4000');
  });

  it('reports every invalid variable without echoing values', () => {
    const schema = z.object({ A: z.string().min(1), SECRET: z.coerce.number() });
    expect(() => parseEnv(schema, { A: '', SECRET: 'hunter2' }, 'test')).toThrowError(
      /A:.*\n.*SECRET:/s,
    );
    try {
      parseEnv(schema, { A: '', SECRET: 'hunter2' });
    } catch (error) {
      expect(String(error)).not.toContain('hunter2');
    }
  });
});

describe('booleanFromString', () => {
  it('parses true/false and rejects anything else', async () => {
    const { booleanFromString } = await import('./index');
    expect(booleanFromString.parse('TRUE')).toBe(true);
    expect(booleanFromString.parse(' false ')).toBe(false);
    expect(booleanFromString.safeParse('yes').success).toBe(false);
  });
});
