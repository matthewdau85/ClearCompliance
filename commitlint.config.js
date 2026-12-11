// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Commitlint Configuration
 *
 * Enforces conventional commit messages for consistent changelog generation.
 *
 * @see https://commitlint.js.org
 */
module.exports = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Type must be one of the allowed values
    "type-enum": [
      2,
      "always",
      [
        "feat", // New feature
        "fix", // Bug fix
        "docs", // Documentation only
        "style", // Code style (formatting, semicolons, etc.)
        "refactor", // Code change that neither fixes a bug nor adds a feature
        "perf", // Performance improvement
        "test", // Adding or updating tests
        "build", // Build system or external dependencies
        "ci", // CI configuration
        "chore", // Other changes that don't modify src or test files
        "revert", // Reverts a previous commit
      ],
    ],
    // Scope must be one of the allowed values
    "scope-enum": [
      2,
      "always",
      [
        "api", // API gateway changes
        "webapp", // Webapp changes
        "shared", // Shared package changes
        "plugins", // Plugins package changes
        "db", // Database/Prisma changes
        "docs", // Documentation changes
        "governance", // Engineering protocol, review and recovery policy
        "ci", // CI/CD changes
        "deps", // Dependency updates
        "config", // Configuration changes
        "release", // Release-related changes
      ],
    ],
    // Scope is optional but encouraged
    "scope-empty": [1, "never"],
    // Subject must not be empty
    "subject-empty": [2, "never"],
    // Subject must be lowercase
    "subject-case": [2, "always", "lower-case"],
    // Subject must not end with period
    "subject-full-stop": [2, "never", "."],
    // Body must have blank line before it
    "body-leading-blank": [2, "always"],
    // Footer must have blank line before it
    "footer-leading-blank": [2, "always"],
    // Header max length
    "header-max-length": [2, "always", 100],
  },
};
