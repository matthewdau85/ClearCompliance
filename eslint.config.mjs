// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';
import eslintConfigPrettier from 'eslint-config-prettier';

export default [
  {
    ignores: [
      '**/dist/**',
      '**/node_modules/**',
      '**/coverage/**',
      '**/*.js',
      '**/*.mjs',
      '_design_extract/**',
      '_prompts/**',
      'tests/load/**',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsparser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
    plugins: {
      '@typescript-eslint': tseslint,
    },
    rules: {
      ...tseslint.configs.recommended.rules,
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/consistent-type-imports': 'warn',
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    files: ['scripts/**/*.ts', '**/*.test.ts', '**/*.spec.ts'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    // Flag raw SQL bypass of Prisma middleware — requires security review comment.
    // $executeRaw, $executeRawUnsafe, $queryRaw, $queryRawUnsafe bypass tenant
    // isolation and immutability middleware. Each usage must be explicitly justified.
    files: ['apps/**/*.ts', 'packages/**/*.ts'],
    rules: {
      'no-restricted-syntax': [
        'warn',
        {
          selector:
            'CallExpression[callee.property.name=/^\\$(executeRaw|executeRawUnsafe|queryRaw|queryRawUnsafe)$/]',
          message:
            'Raw SQL bypasses Prisma tenant isolation and immutability middleware. ' +
            'Add a "// SECURITY: authorized raw SQL — <reason>" comment and ensure ' +
            'organisationId scoping where applicable. See SECURITY_REMEDIATION_PLAN.md #8.',
        },
      ],
    },
  },
  eslintConfigPrettier,
];
