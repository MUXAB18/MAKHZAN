import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type DefaultValues, type FieldValues, type Resolver } from 'react-hook-form';
import type { ZodType } from 'zod';

/** react-hook-form wired to a shared Zod schema from @makhzan/validators (validates on blur, then live). */
export function useZodForm<T extends FieldValues>(
  schema: ZodType,
  defaultValues: DefaultValues<T>,
) {
  return useForm<T>({
    resolver: zodResolver(schema as never) as unknown as Resolver<T>,
    defaultValues,
    mode: 'onTouched',
  });
}
