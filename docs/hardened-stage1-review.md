# Hardened stage one: review candidate

Branch: `fix/hardened-stage1`. Base: `aeb25a5c21e59cda1ef738823cf267dbddad21e3`.
This is a split review candidate, not a release. Neither `main` nor `review/hardened-import` is changed.

## Included

- Host selectors actually used by the current mode dock and Assistant UI, including safe CSS string escaping.
- Native capability detection in complete pairs and narrow recognition of known archive incompatibility errors.
- Conservative Windows command parsing for the already supported read-only verification families. Ambiguous Windows quoting, expansion and shell operators fail closed; the native sandbox remains authoritative.
- Node 24 Linux/Windows tests and a real npm tarball install/import check. LF checkout policy keeps generated preset checks meaningful on both platforms.
- A separate shared text-redaction module, used by memory saving and previews. It admits at most 65,536 UTF-16 code units before scanning. Oversized memory edits are rejected without changing the previous file; oversized previews use an omission marker, not a raw prefix. Admitted input is sanitized before output truncation.
- Multiline quoted secret fields and PEM blocks are omitted. Exact field aliases, separated suffixes and original camel-case boundaries avoid treating ordinary words such as monkey, hockey and turnkey as secret keys.

This sanitizer is best-effort hygiene, not a guarantee that arbitrary secrets can be detected. Keep private material out of shared memory.

## Deliberately excluded

The archive migration CLI/library/tests, unused composer and topology/runtime-telemetry features, unused checkpoint comparison/selection and redaction-inspection UI, and unused host probes are not part of this split. D2 remains optional/deferred. Existing native Assistant recreation is the supported path under test; no new destructive migration path is shipped.

## Verification and its limits

The implementation through `892625a041304646cdffe0cdeb7a497e965fb32a` passed:
- GitHub Actions Node 24 on Ubuntu and Windows: 231 tests, zero failures and zero skips on each platform.
- Actual npm pack, isolated install and installed exports: 68 packaged files on each platform.
- Evidence: [Actions run 48334125619](https://github.com/Leafyezi233/dsh-start-pack/actions/runs/48334125619).

Before the temporary cloud workspace reset, local Linux checks also passed:
- Real DSH profile integration on 0.2.0-rc.2, 0.2.1-rc.5 and 0.2.2-rc.5: Web shell/authentication, presets/skills, native tool permissions, Assistant RPC/memory persistence, SideChat and verifier isolation.
- Actual Chromium UI on each of those three versions, using the unpacked npm artifact: settings (including explicit legacy opt-in on rc.2), current preset menu, main-conversation send, active-conversation-bound SideChat send/close/keyboard shortcut without appending to main history, Assistant send, multiline memory sanitization, ordinary-note preservation and reload persistence.
- Actual Chromium built-in Assistant recreation from rc.2 to rc.5 (0.2.2): incompatible archive blocked, keep-memory recreation preserved the original binding/archive and memory.

The local temporary logs/screenshots were lost when that workspace reset. The focused current-contract script is preserved here, and CI now repeats the three native/profile and real Chromium UI runs from the packed artifact. Use the **current commit's** Actions result before accepting this candidate, not the older green run above.

The historical `client-browser.mjs` was not a passing gate: it still assumes removed Settings/SideChat launchers, a pp-delegate preset and a selectable main-session control. It is left unchanged rather than silently weakening assertions. The focused stage-one script covers the current interface, not every historical scenario. No mobile-layout acceptance or Windows DSH browser run is claimed. Model responses are local fixtures; no paid model/search upstream is called.

## Reproduce

```sh
npm ci --legacy-peer-deps
npm test
npm run package:check
mkdir -p /tmp/powerpack-artifact
npm pack --ignore-scripts --pack-destination /tmp/powerpack-artifact
tar xzf /tmp/powerpack-artifact/*.tgz -C /tmp/powerpack-artifact

# DSH_PREFIX is an isolated install of one of the three versions above.
# PLAYWRIGHT_PREFIX contains playwright-core; CHROMIUM is its executable.
node test/integration/dsh-profile.mjs "$DSH_PREFIX" /tmp/powerpack-artifact/package
POWERPACK_BROWSER_BUNDLE=/tmp/powerpack-artifact/package \
  node test/integration/stage1-browser.mjs "$DSH_PREFIX" "$PLAYWRIGHT_PREFIX" "$CHROMIUM"
```

For the existing built-in upgrade scenario, follow `test/integration/dsh-version-upgrade.mjs`'s argument contract with separate old/new DSH installs and a real Chromium executable.

## Remaining gate

Independent blind review of this final candidate, especially the conservative Windows boundary and bounded redaction behavior. Do not merge or publish based on this document alone.
