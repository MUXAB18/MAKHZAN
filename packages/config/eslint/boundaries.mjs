/**
 * Package-boundary rules (see docs/ARCHITECTURE.md "Dependency rules").
 * Each area lists what it must NOT import; the allowed direction of dependencies is
 *   apps -> ui / api-client / validators / shared        services/api -> database / validators / shared
 * Rules are enforced here (imports) and by scripts/check-workspace.mjs (package.json graph).
 */
const rule = (group, message) => ({ group, message });

const DATABASE = rule(
  ['@makhzan/database', '@makhzan/database/*', '@prisma/*', 'prisma'],
  'Database access is restricted to services/api. Call the REST API instead.',
);
const BACKEND = rule(
  ['@makhzan/api', '@makhzan/api/*'],
  'Do not import backend code. Share contracts via @makhzan/shared or @makhzan/validators.',
);
const WEB_UI = rule(
  ['@makhzan/ui', '@makhzan/ui/*'],
  '@makhzan/ui is web (React DOM) only. Mobile UI lives in packages/mobile-core.',
);
const API_CLIENT = rule(
  ['@makhzan/api-client', '@makhzan/api-client/*'],
  '@makhzan/api-client is for applications only; libraries must not depend on it.',
);
const VALIDATORS = rule(
  ['@makhzan/validators', '@makhzan/validators/*'],
  'This package must not depend on @makhzan/validators.',
);
const NATIVE = rule(
  ['react-native', 'react-native-*', 'expo', 'expo-*', '@expo/*'],
  'React Native / Expo code belongs in packages/mobile-core and the Expo apps (apps/buyer, apps/supplier) only.',
);
const WEB_FRAMEWORK = rule(
  ['next', 'next/*'],
  'Next.js code belongs in apps/web and apps/admin only.',
);
const REACT = rule(
  ['react', 'react/*', 'react-dom', 'react-dom/*'],
  'This package must stay React-free.',
);
const ANY_WORKSPACE = rule(
  ['@makhzan/*'],
  'This package must not depend on other workspace packages.',
);

const area = (files, ...patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

export const boundaryConfigs = [
  area(['apps/web/**/*.{ts,tsx}', 'apps/admin/**/*.{ts,tsx}'], DATABASE, BACKEND, NATIVE),
  area(
    ['apps/{buyer,supplier}/**/*.{ts,tsx}', 'packages/mobile-core/**/*.{ts,tsx}'],
    DATABASE,
    BACKEND,
    WEB_UI,
    WEB_FRAMEWORK,
  ),
  area(['packages/ui/**/*.{ts,tsx}'], DATABASE, BACKEND, API_CLIENT, NATIVE, WEB_FRAMEWORK),
  area(
    ['packages/shared/**/*.ts'],
    DATABASE,
    BACKEND,
    WEB_UI,
    API_CLIENT,
    VALIDATORS,
    NATIVE,
    WEB_FRAMEWORK,
    REACT,
  ),
  area(
    ['packages/validators/**/*.ts'],
    DATABASE,
    BACKEND,
    WEB_UI,
    API_CLIENT,
    NATIVE,
    WEB_FRAMEWORK,
    REACT,
  ),
  area(
    ['packages/api-client/**/*.ts'],
    DATABASE,
    BACKEND,
    WEB_UI,
    VALIDATORS,
    NATIVE,
    WEB_FRAMEWORK,
    REACT,
  ),
  area(['packages/database/**/*.ts'], ANY_WORKSPACE, NATIVE, WEB_FRAMEWORK, REACT),
  area(['services/api/**/*.ts'], WEB_UI, API_CLIENT, NATIVE, WEB_FRAMEWORK, REACT),
];
