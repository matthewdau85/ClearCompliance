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
      'no-restricted-syntax': [
        'error',
        {
          selector: 'MemberExpression[property.name="$queryRawUnsafe"]',
          message:
            'Use $queryRaw with tagged template literals instead of $queryRawUnsafe to prevent SQL injection. If this usage is safe (e.g. migrations), add an eslint-disable comment with justification.',
        },
        {
          selector: 'MemberExpression[property.name="$executeRawUnsafe"]',
          message:
            'Use $executeRaw with tagged template literals instead of $executeRawUnsafe to prevent SQL injection. If this usage is safe (e.g. migrations), add an eslint-disable comment with justification.',
        },
      ],
    },
  },
  {
    files: ['scripts/**/*.ts', '**/*.test.ts', '**/*.spec.ts'],
    rules: {
      'no-console': 'off',
    },
  },
  eslintConfigPrettier,
];
