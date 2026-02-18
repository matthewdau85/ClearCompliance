# Team Roles & Permissions Guide

## Overview

APGMS uses role-based access control (RBAC) to manage what each team member can see and do. As the account Owner, you decide who to invite and which role to assign them. Roles can be changed at any time from the **Team** page.

---

## Available Roles

### Owner
**Who to assign:** Business principals, directors, sole traders — anyone with ultimate responsibility for the organisation's tax compliance.

| Area | Access |
|------|--------|
| Dashboard, Workflow, Alerts | Full |
| Periods | Create, lock, reopen, delete, archive |
| BAS | Prepare, lodge, read |
| Ledger & Accounts | Full (create, read, update, delete, recompute) |
| Evidence & Audit | Generate, read, verify |
| Allocations & Reconciliation | Full |
| Tax Calculator | Full |
| Integrations | Add, view, remove |
| Team Management | Invite, edit roles, remove members |
| Organisation Settings | Full (billing, PayTo, trust accounts, ATO Monitor) |
| Regulator Tokens | Issue, list, revoke |
| Incidents | Read, resolve |
| PayTo & Payments | Full management |

**Key privilege:** Only Owners can manage organisation settings, billing, regulator tokens, and the ATO Monitor.

---

### Admin
**Who to assign:** Office managers, senior bookkeepers, compliance managers — trusted staff who manage day-to-day operations but don't need billing or ownership control.

| Area | Access |
|------|--------|
| Dashboard, Workflow, Alerts | Full |
| Periods | Create, lock, archive (no reopen/delete) |
| BAS | Prepare, lodge, read |
| Ledger & Accounts | Full |
| Evidence & Audit | Full |
| Allocations & Reconciliation | Full |
| Tax Calculator | Full |
| Integrations | Full |
| Team Management | **No** (Owner only) |
| Organisation Settings | **No** (Owner only) |
| Regulator Tokens | List only (no issue/revoke) |
| Incidents | Read, resolve |
| PayTo & Payments | Full management |

**Key difference from Owner:** Cannot manage team members, organisation settings, billing, or regulator token issuance.

---

### Member
**Who to assign:** Staff accountants, bookkeepers, data entry clerks — team members who work within the system but shouldn't change its configuration.

| Area | Access |
|------|--------|
| Dashboard, Workflow, Alerts | Read |
| Periods | Read only |
| BAS | Read only |
| Ledger & Accounts | Create entries, read |
| Evidence & Audit | Read, verify |
| Allocations & Reconciliation | Calculate, execute, read |
| Tax Calculator | Full |
| Integrations | Read only |
| Team Management | **No** |
| Organisation Settings | **No** |
| Incidents | Read only |
| PayTo | Read only |

**Key difference from Admin:** Cannot lock periods, lodge BAS, manage integrations, or resolve incidents.

---

### Agent
**Who to assign:** External tax agents, accountants, or BAS agents who manage compliance on your behalf. Agents can switch between multiple client organisations.

| Area | Access |
|------|--------|
| Dashboard, Workflow, Alerts | Read, acknowledge alerts |
| Periods | Read only |
| BAS | Prepare, lodge, read |
| Ledger & Accounts | Create entries, read, update accounts |
| Evidence & Audit | Generate, read, verify |
| Allocations & Reconciliation | Calculate, execute, read |
| Tax Calculator | Full |
| Integrations | Read only |
| Client Switching | Grant, revoke, update, read |
| Obligations | Read, update |
| Team Management | **No** |
| Organisation Settings | **No** |

**Key privilege:** Can switch between client organisations. Cannot manage periods, delete accounts, or change integrations.

---

### Regulator (Read-Only)
**Who to assign:** ATO auditors, external auditors, or regulatory bodies who need read access for oversight purposes.

| Area | Access |
|------|--------|
| Evidence & Audit | Read, verify |
| Periods | Read only |
| Allocations & Reconciliation | Read only |
| Obligations | Read only |
| Alerts & Incidents | Read only |
| BAS | Read only |
| PayTo | Read only |
| Everything else | **No access** |

**Key characteristic:** Strictly read-only. Cannot create, modify, or delete anything.

---

## How to Invite a Team Member

1. Go to **Team** in the sidebar (under Setup)
2. Click **Invite Member**
3. Enter their full name and email address
4. Select the appropriate role from the dropdown
5. Click **Send Invite**

The invited user will be added to your organisation with the selected role.

## How to Change a Member's Role

1. Go to **Team** in the sidebar
2. Click on the team member's row
3. In the edit modal, select a new role from the **Role** dropdown
4. Click **Save Changes**

**Note:** Only the Owner can change roles. You cannot change your own role.

## How to Remove a Team Member

1. Go to **Team** in the sidebar
2. Click on the team member's row
3. Click the red **Remove** button at the bottom left
4. Confirm the removal

**Note:** Only the Owner can remove members. This action cannot be undone.

---

## Role Selection Guide

| Scenario | Recommended Role |
|----------|-----------------|
| Business partner or co-director | Owner |
| Office manager running day-to-day compliance | Admin |
| Staff member doing data entry or bookkeeping | Member |
| External tax agent or BAS agent | Agent |
| ATO or external auditor needing read access | Regulator |

---

## Security Notes

- The **System** role is reserved for internal automated processes and cannot be assigned to users
- All role changes are recorded in the **Audit Log**
- Regulator accounts have the most restricted access by design
- Agent accounts can only access client organisations they have been explicitly granted access to
