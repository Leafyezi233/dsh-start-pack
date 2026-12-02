# DSH Powerpack v1.0.0-alpha.4 — cumulative implementation handoff

Baseline: `Leafyezi233/dsh-start-pack@cb3abe4cf143de9ce636b396a564c53a22fbdb8d` (`@local/dsh-powerpack` v0.1.0). This cumulative overlay supersedes alpha.1–alpha.3. Native DSH acceptance and release tests are deferred at the user's request. The GitHub fork `Luminesce4you/dsh-start-pack` was checked again and returned 404; no fork, branch, commit, push or PR was created. The execution environment uses Node.js 22 and cannot resolve github.com for a local clone. The baseline apply script has not been executed against a full checkout.

## Alpha.4 delta / original-spec gap closure

| Previous gap | Code delivered | Remaining native-host or implementation boundary |
|---|---|---|
| Ordinary final reply bypasses self-audit | `runtime.turnStopping` and `agent/turn-stopping` registration, strict/warn/off, bounded three steering continuations and visible `completionIssue`/`stopBlocked`; native Goal / finalize deny remains | The documented DSH Stop seam steers another step, not a hard suppression of the final response. After the retry ceiling the state remains blocked. Earlier streamed replies cannot be retracted. |
| Verifier reports pass then fails | Pending receipts keyed by task revision; `swarm.end` commits only on native completed termination; failed/cancelled and stale reports do not certify; overlapping writes invalidate task and dependent evidence | Actual native lifecycle ordering, external workspace modifications, and cross-process child ownership require manual verification. |
| Protected paths through shell | Extra literal-path detection (env, key, Git directories); native write intents remain checked; scoped shell is denied | General shell programs can build paths dynamically or invoke scripts. This is accident protection, not complete command analysis or OS enforcement. Do not treat it as a replacement sandbox. |
| Swarm task/lease/artifact persistence | `powerpack/swarm-state` native log event and `powerpackSwarm` projection, sequence-tagged snapshots, isolated atomic fallback (`swarm-durable.js`), restore and quarantine | Custom session event support on the exact DSH version is unverified. External fallback is plugin storage, not native projection. Restored active leases do not grant rights; release only on known native termination. If both persistence paths fail, status reports memory-only. |
| Structured cross-session evidence | `checkpoint-evidence.js` extracts bounded committed tool paths, Git status, explicitly marked decisions, risks, next steps, pending tasks and visible conclusions; no complete conversation or hidden reasoning; resume shows file summaries and pending scopes | Decisions without explicit markers may not be extracted. Pattern redaction is best effort, not guaranteed secret detection. |
| Child lifecycle | Idle-aware quotas, cancellation/dispose API probes, bounded end summaries and retained diagnostics, native status / release events | Host versions exposing only current-turn interruption cannot promise idle-child disposal; return unsupported and retain lease. No guessed termination. |
| Hot tool catalog | `live-features.js` reconciles the plugin's additional native restriction at each supported `agent/pre-step`; execution guards remain | Plugins omitted at composition cannot be remounted by a tool mask. Re-enable those through native recompose/new session. Memory/instruction changes are composition-time. |
| SideChat evidence | Recent committed events, native audit and guard audit merged, child list, paths when the event exposes them, latest error and verification state | Unknown event fields remain absent. No main session message injection. Exact native stream and RPC shape unverified. |
| Runtime compressor changes | Reprobe loader and upstream gate state at composition/status boundaries; per-session missing Bili tool names | Existing mounted native compaction modules may require recompose; no automatic replacement compressor. The 2% cache-recompute target is unmeasured. |
| Settings panel | Editable token budget, threshold ratios, quota ceilings, max depth, self-audit enum, checkpoint directory and prior booleans; bilingual controls and blocked state/board persistence presentation | Generated classic client is preflight-compiled by apply script; real browser not run. |
| Release docs and metadata | Full bilingual README, refreshed package/lock version, localized metadata | Native-host/release checks still pending. |

## Cumulative features retained

- Eleven generated YAML patches for ten primary presets plus `pp-delegate` compatibility. Nine primary PTC presets, one native brief preset. Source generator has `--write` and `--check`. No third-party runtime dependencies, no build step, no `isolate.fs: true` or local filesystem replacement. The classic script keeps its two React imports and four-name identity.
- Native tool registry guard, PTC nested binding adapter, native read-only pin and approval policy, native read-before-edit observation toggle, per-profile guard checks, prompt SHA-256 drift telemetry. All runtime safety checks are supplemental to the host's authority.
- Default billion-context-first 200K policy; 75% / 82% thresholds, one checkpoint per threshold crossing, explicit native fallback only, no raw context appended to a static prompt. Runtime state and tool availability reported separately.
- Swarm role quotas, DAG, atomic claim/bind, disjoint write scopes, artifacts and two-phase verification, independent self-audit verifier receipts, native ownership-checked subagent operations.
- External project checkpoints, rolling retention of 20 records, Git drift, optional explicit native `MEMORY.local.md` sync (ignored/untracked ordinary file only, version checked), commands and recall.
- SideChat independent agent, owner-only RPC, native read-only / approval-never verification, separate user turns, streaming adapter with committed-message fallback, global launcher and DOM fallback when native slot is absent, 15-minute idle expiry. Copy-only transfer to the main agent.
- Seven specialized skills and rewritten release documentation; development sync script and regression tests.

## Apply to a fresh baseline

```sh
# In an authorized local clone of the upstream or your fork:
git switch -c feat/powerpack-v1-alpha4 cb3abe4cf143de9ce636b396a564c53a22fbdb8d
node /path/to/dsh-powerpack-v1-alpha4/apply.mjs . --check
node /path/to/dsh-powerpack-v1-alpha4/apply.mjs .
git status --short
git diff --stat
```

Use a fresh branch/worktree from the original commit, **not an already patched alpha.1/2/3 checkout**. `apply.mjs` checks the exact original commit, a clean checkout and all baseline anchors; it compiles generated client/module code before writes. Stop if preflight fails rather than bypassing checks. It copies the overlay, updates version/config/locales, transforms the original preset kit and client, removes superseded skills and updates baseline test expectations. It does not create a Git commit or push. Inspect the resulting diff. The archive includes both implementation sources and the installer, not a full cloned repository.

## Manual acceptance on DSH 0.2.x / Node.js 24

Start in a disposable repository and run `npm ci`, `npm run presets:check`, `npm test`, `npm run test:host`, `npm pack --dry-run` when convenient. Existing native-host and Playwright scripts need further adaptation for exhaustive v1 coverage. The new alpha.4 suite exercises the independent runtime, not a real host.

1. Load the package, check all 10 primary presets and legacy alias, verify four names and native sandboxes. Confirm schema registration and classic frontend in both themes. Try `pp-brief` and review no unintended capabilities.
2. Start with and without billion-context; toggle explicit fallback and verify actual installed native compaction rows. Inspect live watermarks, missing tool names, and 150K/164K trigger. Change thresholds and observe one checkpoint per crossing. Check the native fs observation row replacement. Switch web/todo/plan/cross-session flags mid-session and recompose a session for newly mounted features. Compare actual system-prompt digests after permission change and measure cache recomputation rather than infer it.
3. In `pp-self-audit`, modify a file, attempt native Goal completion and ordinary stop; run an allowed successful verification command, then repeat after a further write. Test warn/off. Inspect capped Stop continuations and blocked status. Try nested PTC protected writes, symlink escape, escalation and obvious shell protected path references. The shell guard does not prove arbitrary programs safe.
4. In `pp-swarm-full`, plan scout / two disjoint coders / verifier, assign and spawn via `[pp-task:<id>]`. Share artifact values, wait all/any, attempt overlapping leases and duplicate spawn, inspect and cancel owned children. Report verifier pass followed by native failure; no certification. Repeat with normal completion and then another overlapping write. Check that reopened state has artifacts and no automatically revived write capability. For orphaned leases, use native termination proof or a new clean session; don't manually release while an old child can run.
5. Trigger `/pp-handoff`, `/pp-status`, `/pp-swarm`, `/pp-audit`, `/pp-resume` and `session_recall` using real committed tool events. Confirm explicit decision/risk/next-step capture and Git drift. Ensure project stays clean except intended edits. Test ignored ordinary `MEMORY.local.md`, tracked file refusal, symlink rejection, native CAS and readonly refusal.
6. Open SideChat in a real Web/desktop shell. Verify authorized and unauthorized RPC, read-only/approval never, multi-turn streaming, latest tool path/error, child list and gauge, close during creation, target change, idle cleanup, clipboard-only transfer, no main events written, no browser errors. Exercise native slot and global fallback.
7. Check package contents, skill count/metadata, browser automation, real native delegation chain and independent verification. Complete the integration/Playwright suite and measure performance before declaring v1.0.

## Actual checks in this turn

- `npm test` **in the extracted overlay**, using Node.js 22: 43/43 passed (35 existing + 8 alpha.4 checks). See `test-results.txt`. No native DSH integration or Playwright execution.
- `node --check` on the overlay ESM, test files, generator, installer and both classic UI include files: passed. Generator `--check`: passed. Runtime overlay and UI source size are below the 200 KiB budget; actual generated baseline client's full bundle budget is also checked by the adapted repository test after apply.
- No claim of exact baseline preflight success, native-host acceptance, release readiness, or PR submission.

## Host reference points

The design follows the public DeepSeek Harness source's `agent/turn-stopping` steering seam (packages/hooks/hooks-claude-code/src/index.ts), session projections and `session.append` pattern (packages/session/session-title/src/index.ts), and producer-attributed notices (packages/llm/llm/src/message.ts). Public master is not a substitute for compatibility testing on the user's installed 0.2.x build. The strict audit implementation deliberately does not claim a hard final-response suppression API exists.
