#!/usr/bin/env node
// Verifies the workspace architecture (docs/ARCHITECTURE.md "Dependency rules"):
//   1. every package is @makhzan-scoped and uses `workspace:*` for internal dependencies
//   2. the internal dependency graph has no cycles
//   3. only allow-listed internal edges exist (e.g. no frontend -> database, no api -> ui)
//   4. platform libraries stay in their lane (Prisma, React Native/Expo, Next.js)
//   5. every package's `exports`/`main`/`types` files exist and resolve from each consumer
// Run after `pnpm build` (step 5 needs dist/). Usage: pnpm check:workspace
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const problems = [];
const fail = (message) => problems.push(message);

// ── discover packages ────────────────────────────────────────────────
const packages = new Map(); // name -> { name, dir, json }
for (const group of ['apps', 'services', 'packages']) {
  const base = path.join(root, group);
  if (!existsSync(base)) continue;
  for (const entry of readdirSync(base)) {
    const dir = path.join(base, entry);
    const file = path.join(dir, 'package.json');
    if (statSync(dir).isDirectory() && existsSync(file)) {
      const json = JSON.parse(readFileSync(file, 'utf8'));
      packages.set(json.name, { name: json.name, dir, json, rel: `${group}/${entry}` });
    }
  }
}

const depsOf = (pkg) => ({
  ...pkg.json.dependencies,
  ...pkg.json.devDependencies,
  ...pkg.json.peerDependencies,
});
const internal = (pkg) => Object.keys(depsOf(pkg)).filter((name) => packages.has(name));
const short = (name) => name.replace('@makhzan/', '');

// ── 1. naming + protocol ─────────────────────────────────────────────
for (const pkg of packages.values()) {
  if (!pkg.name.startsWith('@makhzan/'))
    fail(`${pkg.rel}: name "${pkg.name}" must use the @makhzan/ scope`);
  for (const dep of internal(pkg)) {
    const spec = depsOf(pkg)[dep];
    if (spec !== 'workspace:*')
      fail(`${pkg.name}: "${dep}" must use "workspace:*" (found "${spec}")`);
  }
}

// ── 2. cycles ────────────────────────────────────────────────────────
const state = new Map();
const stack = [];
function visit(name) {
  if (state.get(name) === 'done') return;
  if (state.get(name) === 'visiting') {
    fail(
      `circular dependency: ${[...stack.slice(stack.indexOf(name)), name].map(short).join(' -> ')}`,
    );
    return;
  }
  state.set(name, 'visiting');
  stack.push(name);
  for (const dep of internal(packages.get(name))) visit(dep);
  stack.pop();
  state.set(name, 'done');
}
for (const name of packages.keys()) visit(name);

// ── 3. allowed internal edges (config is allowed everywhere as a dev dependency) ─
const allowed = {
  '@makhzan/shared': [],
  '@makhzan/validators': ['@makhzan/shared'],
  '@makhzan/api-client': ['@makhzan/shared'],
  '@makhzan/ui': ['@makhzan/shared'],
  '@makhzan/database': [],
  '@makhzan/config': [],
  '@makhzan/api': ['@makhzan/database', '@makhzan/shared', '@makhzan/validators'],
  '@makhzan/web': ['@makhzan/shared', '@makhzan/ui', '@makhzan/validators'],
  '@makhzan/admin': [
    '@makhzan/shared',
    '@makhzan/ui',
    '@makhzan/validators',
    '@makhzan/api-client',
  ],
  '@makhzan/mobile-core': ['@makhzan/shared', '@makhzan/validators', '@makhzan/api-client'],
  '@makhzan/buyer': ['@makhzan/mobile-core'],
  '@makhzan/supplier': ['@makhzan/mobile-core'],
};
for (const pkg of packages.values()) {
  if (pkg.name === 'makhzan') continue;
  const rules = allowed[pkg.name];
  if (!rules) {
    fail(`${pkg.name}: no dependency rule defined in scripts/check-workspace.mjs - add one`);
    continue;
  }
  for (const dep of internal(pkg)) {
    if (dep === '@makhzan/config') continue;
    if (!rules.includes(dep)) fail(`forbidden dependency: ${short(pkg.name)} -> ${short(dep)}`);
  }
}

// ── 4. platform libraries stay in their lane ─────────────────────────
const lanes = [
  { match: /^(@prisma\/.+|prisma)$/, only: ['@makhzan/database'], label: 'Prisma' },
  {
    match: /^(react-native(-.+)?|expo(-.+)?|@expo\/.+)$/,
    only: ['@makhzan/mobile-core', '@makhzan/buyer', '@makhzan/supplier'],
    label: 'React Native/Expo',
  },
  { match: /^next$/, only: ['@makhzan/web', '@makhzan/admin'], label: 'Next.js' },
  { match: /^@nestjs\/.+$/, only: ['@makhzan/api'], label: 'NestJS' },
];
for (const pkg of packages.values()) {
  for (const dep of Object.keys(depsOf(pkg))) {
    for (const lane of lanes) {
      if (lane.match.test(dep) && !lane.only.includes(pkg.name)) {
        fail(
          `${pkg.name}: depends on ${dep}; ${lane.label} is restricted to ${lane.only.map(short).join(', ')}`,
        );
      }
    }
  }
}

// ── 5. exports exist and resolve from consumers ──────────────────────
function exportTargets(json) {
  const out = new Set();
  const walk = (value) => {
    if (typeof value === 'string') out.add(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(walk);
  };
  walk(json.exports);
  for (const key of ['main', 'types']) if (json[key]) out.add(json[key]);
  return [...out].filter((target) => target.startsWith('./') || !target.startsWith('.'));
}
// Only packages consumed by another workspace package need valid entry points (apps' `main` may be a module specifier).
const consumed = new Set([...packages.values()].flatMap((pkg) => internal(pkg)));
const publishable = [...packages.values()].filter(
  (pkg) => consumed.has(pkg.name) && (pkg.json.exports || pkg.json.main),
);
for (const pkg of publishable) {
  for (const target of exportTargets(pkg.json)) {
    if (target.includes('*')) continue; // pattern exports (config tsconfig/*)
    if (!existsSync(path.join(pkg.dir, target)))
      fail(`${pkg.name}: export target "${target}" does not exist (run pnpm build)`);
  }
}
for (const consumer of packages.values()) {
  const require = createRequire(path.join(consumer.dir, 'package.json'));
  for (const dep of internal(consumer)) {
    const target = packages.get(dep);
    const subpaths = Object.keys(target.json.exports ?? {}).filter(
      (key) => key.startsWith('.') && !key.includes('*'),
    );
    for (const subpath of subpaths.length ? subpaths : ['.']) {
      const specifier = subpath === '.' ? dep : `${dep}/${subpath.slice(2)}`;
      if (
        target.json.exports &&
        Object.keys(target.json.exports).every((k) => k.includes('*') || k === '.') &&
        subpath !== '.'
      )
        continue;
      try {
        require.resolve(specifier);
      } catch (error) {
        // ESM-only (".mjs") entry points cannot be require()d; verify the file instead.
        if (error.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED' || error.code === 'ERR_REQUIRE_ESM')
          continue;
        fail(`${consumer.name}: cannot resolve "${specifier}" (${error.code ?? error.message})`);
      }
    }
  }
}

// ── report ───────────────────────────────────────────────────────────
const edges = [...packages.values()].reduce((n, pkg) => n + internal(pkg).length, 0);
if (problems.length) {
  console.error(
    `Workspace check FAILED (${problems.length}):\n${problems.map((p) => `  ✗ ${p}`).join('\n')}`,
  );
  process.exit(1);
}
console.log(
  `Workspace check passed: ${packages.size} packages, ${edges} internal dependencies, no cycles, no forbidden edges, all exports resolve.`,
);
