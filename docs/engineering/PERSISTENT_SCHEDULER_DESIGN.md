# Persistent Scheduler — Design

Date: 29 November 2026. Status: implemented (minimal version) in this PR.

## Problem

`SchedulerService` (`apps/api-gateway/src/services/schedulerService.ts`) is
in-memory: tasks live in a `Map`, timing in `setInterval`. Its own header
says "Production should use a proper job queue (Bull, Agenda, etc.)".
Concretely, a restart loses:

1. **When each task last ran and whether it succeeded** — there is no record
   anywhere. A task that has been failing for a week looks identical to one
   that ran fine five minutes ago.
2. **Whether a scheduled slot was missed while the process was down.** A
   daily task whose slot passed during a deployment simply never runs; the
   next run is a day later and nothing says the earlier one was skipped.
3. **Any way for ops to ask "what is the scheduler doing?"** — `listTasks()`
   shows in-memory state only, and only inside the running process.

The task list itself is not lost: definitions live in code
(`createDefaultTasks()`). What is lost is history and missed slots.

## Goals

- Every scheduled run is recorded durably (Postgres, via Prisma): started,
  completed, success/failure, error.
- A run whose slot passed while the process was down is **flagged MISSED**,
  visibly, on the next start — never silently dropped.
- The in-memory scheduler keeps its exact current semantics (same tasks,
  same intervals, same handlers). This PR changes *what is recorded*, not
  *when things run*.
- A database failure must never break boot: if the tables are missing (the
  migration has not been applied) or Postgres is unreachable, the in-memory
  scheduler keeps working and the failure is only a warning log.
- No new infrastructure dependencies (no Redis, no BullMQ) in this PR.

## Non-goals (deliberate)

- **Not a distributed queue.** There is no locking and no leader election.
  This design assumes a single API instance, which is how the app runs
  today. Two instances would each run every task and each record it. If a
  second instance is ever deployed, the next step is a real queue (BullMQ
  + Redis) or advisory-lock claiming — not more tables.
- **No automatic replay of missed runs.** A missed slot is flagged, not
  re-executed. Replaying blindly is unsafe for the tasks in this system:
  `retry-failed-payments` re-attempts outbound payments (double-charge
  risk), `release-expired-holds` and `payment-reconciliation` are safe to
  re-run but a blanket replay cannot know that per task. The miss is
  visible via `getJobStatus()` / `listOverdueJobs()` and an operator
  decides — for most tasks the correct action is "run it now from
  `runTask()`", which is already the manual path.
- **No admin UI or API endpoint yet.** The read methods exist for ops use;
  wiring an admin route is a follow-up (it needs a capability decision).
- **No retention pruning of old runs yet.** `ScheduledJobRun` rows
  accumulate (one per task per run — the two 5-minute tasks alone produce
  ~580 rows/day, plus hourly and daily tasks, ≈ 650 rows/day total). A
  pruning task (e.g. keep 90 days, ≈ 60k rows) should be added before
  this grows — see "Follow-ups".

## Schema

Two new models in `infra/prisma/schema.prisma` (+ migration
`20261129010000_persistent_scheduler`):

```prisma
model ScheduledJob {
  id                  String   @id @default(cuid())
  taskId              String   @unique // matches ScheduledTask.id
  name                String
  cronPattern         String   // 'every5min' | 'hourly' | 'daily'
  enabled             Boolean  @default(true)
  lastRunAt           DateTime? @db.Timestamptz
  lastStatus          String   @default("NEVER_RUN") // NEVER_RUN | OK | FAILED | MISSED
  lastError           String?  @db.Text
  consecutiveFailures Int      @default(0)
  nextRunAt           DateTime @db.Timestamptz
  createdAt           DateTime @default(now()) @db.Timestamptz
  updatedAt           DateTime @updatedAt @db.Timestamptz
  runs                ScheduledJobRun[]
  @@map("scheduled_jobs")
}

model ScheduledJobRun {
  id          String   @id @default(cuid())
  jobId       String
  startedAt   DateTime @db.Timestamptz
  completedAt DateTime? @db.Timestamptz
  success     Boolean
  status      String   // OK | FAILED | MISSED
  error       String?  @db.Text
  metadata    Json?
  job         ScheduledJob @relation(fields: [jobId], references: [id], onDelete: Cascade)
  @@index([jobId, startedAt])
  @@map("scheduled_job_runs")
}
```

`lastStatus` / `status` are plain strings (not enums) following the
`StpEvent.status` precedent — this keeps the migration a plain
`CREATE TABLE` with no enum-migration risk.

## Lifecycle

```
boot
 ├─ SchedulerService created (in-memory, as today)
 │   └─ createDefaultTasks() registers the code-defined tasks
 ├─ PersistentSchedulerService.syncDefinitions(tasks)
 │   └─ upsert one ScheduledJob per task by taskId.
 │      New jobs start with nextRunAt = now + interval, so a first boot
 │      never reports a false MISSED.
 ├─ PersistentSchedulerService.reconcileOnStart()
 │   └─ for each ENABLED job with nextRunAt < now:
 │      insert a MISSED ScheduledJobRun (startedAt = the missed slot,
 │      error explains the miss and that there is no auto-replay),
 │      set lastStatus = 'MISSED', advance nextRunAt by one interval
 │      (so a second restart does not flag the same slot twice).
 │      Disabled jobs are skipped: a disabled task missing its slot is
 │      expected, not a miss.
 ├─ scheduler.start() — intervals fire as today
 └─ every runTask() completion → onTaskComplete(result)
     └─ PersistentSchedulerService.recordRun(result)
        ├─ insert a ScheduledJobRun (OK / FAILED)
        └─ update the job: lastRunAt, lastStatus, lastError,
           consecutiveFailures (reset on success, +1 on failure),
           nextRunAt = now + interval
```

The `onTaskComplete` hook is an optional constructor option on
`SchedulerService`. It is invoked at the end of `runTask()` for successes
and failures alike, inside its own try/catch: a hook that throws can never
break the scheduler or change the `TaskResult`. The `server.ts` wiring also
catches around `recordRun` itself.

## Failure modes

| Situation | Behaviour |
|---|---|
| Migration not applied (tables missing) | `syncDefinitions` throws at boot → caught in `server.ts` `onReady`; warning logged; in-memory scheduler runs alone. Next deploy with the migration fixes it silently. |
| Postgres unreachable at boot | Same as above (warning + in-memory only). |
| `recordRun` fails mid-run (transient DB error) | Caught by the hook guard; the task itself already completed; the run is simply not recorded. The next successful run re-syncs `lastStatus`. |
| Process killed mid-task | No run row for the interrupted run (it never completed). On the next start, `nextRunAt` has passed, so the slot is flagged MISSED — which is the truthful record. |
| Task handler throws | `runTask` already captures it as `success: false`; `recordRun` stores FAILED with the error message. |
| Two API instances (not supported) | Both run each task; both record runs. No corruption (rows are append-only, job updates are last-writer-wins on `lastStatus`), but duplicate execution. See Non-goals. |

## Rollout

1. Apply the migration (`prisma migrate deploy`). No backfill is needed:
   the first `syncDefinitions` creates one row per task with
   `nextRunAt = now + interval` and `lastStatus = 'NEVER_RUN'`, so no false
   MISSED rows appear on first boot.
2. Deploy. On boot, check the logs: a `Scheduler missed runs detected`
   warning means a slot genuinely passed while down.
3. Verify with `getJobStatus()` (or the `scheduled_jobs` table): every task
   present, `lastStatus` moving from `NEVER_RUN` to `OK` as intervals fire.
4. `pnpm typecheck` and `prisma generate` must run in CI before merge (new
   `prisma.scheduledJob` / `prisma.scheduledJobRun` delegates need
   generation) — they could not run in the authoring environment.

## Follow-ups (not in this PR)

- **Run retention pruning** — a task (or a `DELETE` in the existing
  retention task) dropping `ScheduledJobRun` rows older than ~90 days.
- **Admin endpoint** — `GET /admin/scheduler/jobs` backed by
  `getJobStatus()` / `listOverdueJobs()`, with a capability decision
  (OWNER/ADMIN only) and a "run now" action wired to `runTask()`.
- **Alerting on repeated failure** — e.g. `consecutiveFailures >= 3`
  surfaces via the notification plumbing (PR #130) or the alert generator.
- **Multi-instance** — if a second instance is ever deployed, replace the
  in-memory firing with BullMQ + Redis (or Postgres advisory-lock
  claiming) before it matters; the `ScheduledJob` / `ScheduledJobRun`
  tables remain useful as the run record either way.
