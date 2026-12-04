import { AppErrorScreen, RootLayout, setAppConfig } from '@makhzan/mobile-core';

// This is the only role-specific code in the app: it fixes which side of the marketplace it serves.
setAppConfig({ role: 'SUPPLIER', appName: 'Makhzan Supplier', homeHref: '/home' });

export { AppErrorScreen as ErrorBoundary };
export default RootLayout;
