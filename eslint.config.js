import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

/**
 * ESLint configuration for Vaelor.
 *
 * DELIBERATELY MINIMAL. This is not a style enforcer — Prettier-style
 * bikeshedding is explicitly out of scope. It enables only rules that catch
 * the failure modes this repository has actually experienced:
 *
 *   - Unused imports/variables. On 2026-08-03 an unrequested "import cleanup"
 *     deleted useEffect, Capacitor and LocalNotifications from ProfileDrawer.tsx
 *     while all three were in use. Only `tsc` objected, and only after the fact.
 *     no-unused-vars catches the inverse (leftovers) at edit time.
 *   - React hooks misuse, which produces silent runtime bugs rather than build
 *     failures — this codebase's documented failure mode.
 *   - Genuine logic errors from js.configs.recommended (duplicate keys,
 *     unreachable code, self-comparison).
 *
 * `tseslint.configs.recommended` is intentionally NOT enabled wholesale: it
 * turns on no-explicit-any and friends, which would report hundreds of
 * pre-existing findings on day one. A tool that opens with a wall of noise gets
 * switched off — see 61f2e57, where a guardrail that "worked exactly as
 * designed" was reverted for being annoying. Signal density is the feature.
 *
 * Type-checking is `npm run lint` (tsc --noEmit). This is complementary, not a
 * replacement.
 */
export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'android/**',
      '.claude/**',
      '.agents/**',
      'app/applet/**', // standalone puppeteer diagnostics, not app code
      'scripts/**', // node tooling, different globals
      'scratch/**', // throwaway node scripts, not shipped
      'public/**', // sw.js is a service worker: self/caches globals, not browser
      '**/*.generated.ts',
      'src/utils/tier2/**', // static offline food database shards (927 files, 33 MB)
      'eslint.config.js',
    ],
  },

  js.configs.recommended,

  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin,
      'react-hooks': reactHooks,
    },
    rules: {
      // TypeScript already resolves these; the base rule produces false
      // positives on types, enums and JSX and must be disabled in its favour.
      'no-unused-vars': 'off',
      'no-undef': 'off',

      // The rule that matters most here. `args: 'none'` avoids flagging unused
      // React props/handler params, which are structural rather than mistakes.
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          args: 'none',
          ignoreRestSiblings: true,
          varsIgnorePattern: '^_',
        },
      ],

      // Silent runtime bugs, not build failures — exactly this repo's risk.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  }
);
