// Shared React Native code for the Makhzan Expo apps (Buyer, Supplier). Each app is a thin shell:
// its route files re-export the screens below and its root layout calls `setAppConfig`.
export { setAppConfig, getAppConfig, type MobileAppConfig } from './config/app-config';

export { default as RootLayout } from './screens/root-layout';
export { default as EntryScreen } from './screens/entry';

export { default as OnboardingScreen } from './screens/onboarding';
export { setOnboarded } from './lib/onboarding';

export { default as AuthLayout } from './screens/auth/auth-layout';
export { default as WelcomeScreen } from './screens/auth/welcome';
export { default as LoginScreen } from './screens/auth/login';
export { default as RegisterScreen } from './screens/auth/register';
export { default as VerifyEmailScreen } from './screens/auth/verify-email';
export { default as ForgotPasswordScreen } from './screens/auth/forgot-password';
export { default as ResetPasswordScreen } from './screens/auth/reset-password';

export { default as AppLayout } from './screens/app/app-layout';
export { default as HomeScreen } from './screens/app/index';
export { default as CreateBusinessScreen } from './screens/app/create-business';
export { default as SelectBusinessScreen } from './screens/app/select-business';

// Design system and building blocks for the apps' own screens.
export * from './components/ui';
export { colors } from './theme/colors';
export { theme, spacing, radii, fonts, shadows, typography, TOUCH_TARGET } from './theme';
export { useSessionStore } from './stores/session-store';
export { default as NotFoundScreen } from './screens/system/not-found';
export { AppErrorScreen } from './screens/system/error-screen';

// Live marketplace data (products, quotations, orders, chat, notifications) for both apps.
export * from './features/marketplace/hooks';

// Types the apps need without depending on @makhzan/shared directly.
export type {
  ConversationView,
  CreateQuotationRequest,
  Incoterm,
  MessageView,
  NotificationView,
  OrderStatus,
  OrderView,
  ProductCategory,
  ProductView,
  QuotationStatus,
  QuotationView,
} from '@makhzan/shared';
