# Branch Protection Rules

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** Content verified

Configure these rules in GitHub repository settings → Branches → Add rule.

## Main Branch (`main`)

### Branch name pattern
```
main
```

### Protection rules

- [x] **Require a pull request before merging**
  - [x] Require approvals: 1
  - [x] Dismiss stale pull request approvals when new commits are pushed
  - [x] Require review from Code Owners (if CODEOWNERS file exists)

- [x] **Require status checks to pass before merging**
  - [x] Require branches to be up to date before merging
  - Required status checks:
    - `test / lint`
    - `test / test-unit`
    - `test / test-e2e`
    - `build / build-api`
    - `build / build-webapp`
    - `security / dependency-scan`
    - `security / sast`

- [x] **Require conversation resolution before merging**

- [x] **Require signed commits** (optional, recommended)

- [x] **Require linear history** (optional, for clean git log)

- [x] **Do not allow bypassing the above settings**

- [ ] **Allow force pushes** - DISABLED

- [ ] **Allow deletions** - DISABLED

---

## Development Branch (`dev`)

### Branch name pattern
```
dev
```

### Protection rules

- [x] **Require a pull request before merging**
  - [x] Require approvals: 1

- [x] **Require status checks to pass before merging**
  - Required status checks:
    - `test / lint`
    - `test / test-unit`

- [ ] **Allow force pushes** - DISABLED

- [ ] **Allow deletions** - DISABLED

---

## Feature Branches

### Branch name pattern
```
feature/*
fix/*
docs/*
refactor/*
```

No protection rules required. These are working branches.

---

## Release Branches

### Branch name pattern
```
release/*
```

### Protection rules

- [x] **Require a pull request before merging**
  - [x] Require approvals: 2

- [x] **Require status checks to pass before merging**
  - All status checks required

- [x] **Restrict who can push to matching branches**
  - Only release managers

---

## Setup Instructions

1. Go to repository Settings → Branches
2. Click "Add rule" for each branch pattern
3. Configure the rules as specified above
4. Click "Create" or "Save changes"

## Required Status Checks

After the first CI run, the following status checks will be available:

| Check Name | Workflow | Job |
|------------|----------|-----|
| `test / lint` | test.yml | lint |
| `test / test-unit` | test.yml | test-unit |
| `test / test-e2e` | test.yml | test-e2e |
| `build / build-api` | build.yml | build-api |
| `build / build-webapp` | build.yml | build-webapp |
| `security / dependency-scan` | security.yml | dependency-scan |
| `security / sast` | security.yml | sast |
| `security / secret-scan` | security.yml | secret-scan |
