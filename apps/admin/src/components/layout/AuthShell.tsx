import { AuthLayout } from '@makhzan/ui';
import type { ComponentProps } from 'react';
import { BrandMark } from '@/components/brand/BrandMark';

/** AuthLayout with the Makhzan logo in place. */
export function AuthShell(props: Omit<ComponentProps<typeof AuthLayout>, 'logo'>) {
  return <AuthLayout logo={<BrandMark />} {...props} />;
}
