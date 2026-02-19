# Team Roles & Permissions Guide

## Overview

APGMS uses role-based access control (RBAC) to manage what each team member can see and do. As the account Owner or Admin, you can invite new members — but only to roles you have authority over. Roles can be changed at any time from the **Team** page, subject to the same hierarchy.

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
| Team Management | Invite all roles, edit all roles, remove anyone |
| Organisation Settings | Full (billing, PayTo, trust accounts, ATO Monitor) |
| Regulator Tokens | Issue, list, revoke |
| Incidents | Read, resolve |
| PayTo & Payments | Full management |

**Key privilege:** Only Owners can manage organisation settings, billing, regulator tokens, and the ATO Monitor. Owners can invite and manage all roles.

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
| Team Management | Invite Admin/Member/Agent/Regulator; change and remove Member/Agent/Regulator |
| Organisation Settings | **No** (Owner only) |
| Regulator Tokens | List only (no issue/revoke) |
| Incidents | Read, resolve |
| PayTo & Payments | Full management |

**Key difference from Owner:** Cannot manage organisation settings, billing, or regulator token issuance. Cannot invite or modify Owner accounts. Can invite peer Admins but cannot change or remove them.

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

**Key difference from Admin:** Cannot lock periods, lodge BAS, manage integrations, or resolve incidents. Cannot invite or manage team members.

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

**Key privilege:** Can switch between client organisations. Cannot manage periods, delete accounts, or change integrations. Cannot invite or manage team members.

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

**Key characteristic:** Strictly read-only. Cannot create, modify, or delete anything. Cannot invite or manage team members.

---

## Owner Role — Locked

The **Owner** role is assigned only to the account creator at signup. It **cannot be assigned, invited, or transferred** through the platform. This ensures that the original account holder always retains exclusive control over:

- Organisation Settings (including billing, PayTo, trust accounts)
- Regulator token issuance and revocation
- ATO Monitor
- Period reopen and delete

The highest role that can be invited or assigned is **Admin**.

---

## Invitation Restrictions

Not every role can invite every other role. The system enforces a strict hierarchy:

| Your Role | Can Invite | Cannot Invite |
|-----------|-----------|--------------|
| **Owner** | Admin, Member, Agent, Regulator | Owner (locked) |
| **Admin** | Admin, Member, Agent, Regulator | Owner (locked) |
| **Member** | — | All (no invite permission) |
| **Agent** | — | All (no invite permission) |
| **Regulator** | — | All (no invite permission) |

## Role Change Restrictions

| Your Role | Can Change Roles Of | Can Change To |
|-----------|-------------------|--------------|
| **Owner** | Anyone (except self) | Admin, Member, Agent, Regulator |
| **Admin** | Member, Agent, Regulator | Member, Agent, Regulator only |
| Others | — | Cannot change roles |

**Important:** The Owner role cannot be assigned to anyone through the platform. Admins cannot change the role of another Admin or the Owner.

## Removal Restrictions

| Your Role | Can Remove |
|-----------|-----------|
| **Owner** | Anyone (except self) |
| **Admin** | Member, Agent, Regulator only |
| Others | Cannot remove members |

## Account Controls

When editing a team member, the Owner and Admin can toggle:

| Control | Description |
|---------|-------------|
| **Account Active** | Disabled accounts cannot log in. Toggle off to temporarily suspend access. |
| **Require MFA** | When enabled, the user must set up multi-factor authentication on their next login. |

These controls are only visible when editing another member's account (not your own).

---

## How to Invite a Team Member

1. Go to **Team** in the sidebar (under Setup)
2. Click **Invite Member**
3. Enter their full name and email address
4. Select the appropriate role from the dropdown (only roles you have authority to assign will appear)
5. Click **Send Invite**

The invited user will be added to your organisation with the selected role.

## How to Change a Member's Role

1. Go to **Team** in the sidebar
2. Click on the team member's row
3. In the edit modal, select a new role from the **Role** dropdown (only roles you can assign will appear; if you don't have authority, the role will be shown as read-only)
4. Click **Save Changes**

**Note:** You cannot change your own role. The dropdown will only show roles within your authority.

## How to Remove a Team Member

1. Go to **Team** in the sidebar
2. Click on the team member's row
3. Click the red **Remove** button at the bottom left (only visible if you have authority over their role)
4. Confirm the removal

**Note:** This action cannot be undone.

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
- All role changes, invitations, and removals are recorded in the **Audit Log**
- Regulator accounts have the most restricted access by design
- Agent accounts can only access client organisations they have been explicitly granted access to
- The role hierarchy prevents privilege escalation — an Admin cannot create an Owner, and a Member cannot invite anyone
