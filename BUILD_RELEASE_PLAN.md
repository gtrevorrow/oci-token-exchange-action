# Build and release plan

**Decision recorded 2026-12-17.** Separate the build, validation and release
decisions for the GitHub Action and the npm CLI/library. One maintainer must be
able to release or recover either product independently. A successful build
alone must never publish a stable release.

**Current position.** Packaging changes and a beta consumer test exist. The
production workflow still couples both releases. The first milestone is a
compatible npm patch with the Action frozen. The remaining work covers CLI
modernization, future Action releases and ongoing release controls.

This plan supplements [CONTRIBUTING.md](./CONTRIBUTING.md). The version numbers
below are targets. Recheck the registry and remote refs before every release.
Keep incident details and sensitive evidence in the [private security
process](./SECURITY.md).

## Roadmap

| Phase | Deliverable | What can go live |
| --- | --- | --- |
| [1. Baseline](#phase-1--capture-production-behaviour) | Reproducible customer fixtures and recovery targets | Nothing |
| [2. Patch](#phase-2--isolate-the-npm-fix) | Minimal CLI and library change on the stable contract | Nothing |
| [3. Release controls](#phase-3--separate-builds-and-release-authority) | Independent workflows, version proposals and recovery drill | Reviewed workflow changes only |
| [4. Validation](#phase-4--qualify-the-final-artifact) | Tested, versioned artifact and evidence tied to its digest | Nothing |
| [5. Release](#phase-5--publish-and-verify-the-npm-patch) | Explicitly approved npm patch and consumer verification | npm patch only |
| [6. Modernization](#phase-6--modernize-the-cli-with-compatibility) | Opt-in changes, API compatibility and migration guide | Separate beta, then an approved minor or major |
| [7. Ongoing controls](#phase-7--review-release-controls-and-recovery) | Rehearsed recovery and review of publishing permissions | No automatic changes |

The [GitHub Action release procedure](#independent-github-action-releases)
can run separately once phase 3 is proven and the npm patch freeze has ended.
It has no dependency on the CLI modernization schedule.

### Version targets

| Target | Scope | Decision |
| --- | --- | --- |
| npm `2.0.1` | Credential-safe logging and the packaging controls needed to ship it | Preserve the CLI and library behaviour customers get from `2.0.0`. |
| npm `2.1.0` | Modernized CLI, RPST support, API aliases and optional OCI session layout | Proceed as a minor release only after compatibility tests pass. Keep UPST and legacy paths as defaults. |
| npm `3.x` | Possible default switch to the OCI session layout | Require migration instructions and a separate decision. |
| GitHub Action | Independent release | Freeze the runtime on `main` and all existing tags throughout the npm patch. |

Keep `major-v1` and GitHub `v1` unchanged. Evaluate any v1 security backport
separately. A v2 release cannot update consumers pinned to an earlier version.

## Why the releases need to be independent

The production [build workflow](https://github.com/gtrevorrow/oci-token-exchange-action/blob/4c89b0b3b7da783a8c902cb5dbf15ffba3262640/.github/workflows/build-and-commit.yml)
can commit rebuilt files on a push. On `main`, the [release workflow](https://github.com/gtrevorrow/oci-token-exchange-action/blob/4c89b0b3b7da783a8c902cb5dbf15ffba3262640/.github/workflows/release.yml)
then checks out the branch tip and runs [semantic-release](https://github.com/gtrevorrow/oci-token-exchange-action/blob/4c89b0b3b7da783a8c902cb5dbf15ffba3262640/.releaserc.json).
That path can publish to npm, create a GitHub release and move the major and
`latest` Git tags. A manual dispatch on production currently publishes a prerelease.

The published npm `2.0.0` executable loads `dist/main.js` from `dist/cli.js`.
The old build regenerated `dist/index.js`, leaving those entry points stale.
The Action runs [`dist/action/index.js`](./action.yml) independently. The npm
tarball is therefore the compatibility baseline for the CLI and library, even
where it differs from the [v2 release notes](https://github.com/gtrevorrow/oci-token-exchange-action/releases/tag/v2.0.0).

The [packaging change](https://github.com/gtrevorrow/oci-token-exchange-action/commit/d96c2227eea75ab77bc016f430e604af8582c4ec)
originally proposed in [PR #86](https://github.com/gtrevorrow/oci-token-exchange-action/pull/86)
introduces a clean npm build and installed-package tests. Its beta job tests and
publishes one tarball. Its stable job still tests before semantic-release sets
the final version. The package test also expects the new session layout.
Keep this work for modernization. **Do not promote the current beta or merge
all of `develop` to deliver the patch.**

### Production snapshot

| Reference on 2026-12-17 | Observed value |
| --- | --- |
| GitHub `main` | `4c89b0b3b7da783a8c902cb5dbf15ffba3262640` |
| GitHub `v2`, `v2.0.0`, `latest` | `e8b0200e63131e48bc425ea4abf99135201b1e40` |
| npm `latest`, `major-v2` | `2.0.0` |
| npm `beta` | `2.0.1-beta.0` |
| npm `major-v1` | `1.2.2` |

At this snapshot `action.yml` and `dist/action/` match between `main` and `v2`.
The bundle on `develop` differs. Assume private workflows consume `@main`.
Moving a tag cannot protect those workflows from a change on the branch.

For each candidate, save the live values below with the release evidence.
Use the upstream GitHub URL because local remote names and tags can differ.

```sh
git ls-remote https://github.com/gtrevorrow/oci-token-exchange-action.git \
  refs/heads/main refs/tags/v1 refs/tags/v2 refs/tags/latest 'refs/tags/v2.*'
npm view @gtrevorrow/oci-token-exchange dist-tags --json
npm view @gtrevorrow/oci-token-exchange@2.0.0 dist.integrity
```

## Implementation phases

### Phase 1 — Capture production behaviour

Refresh the [production snapshot](#production-snapshot). Save the known-good
workflow revision, the exact npm archive and integrity value, and the Action
tree at each production ref. Record any differences between refs. Reproduce
customer commands on fresh and reused runners with synthetic inputs. Keep only
sanitized results. Never retain raw logs containing credentials.

**Exit when** the same fixtures can compare an installed candidate against the
published CLI, library and Action. The maintainer can identify the last safe
target for each channel or explain why recovery would require a forward fix.

### Phase 2 — Isolate the npm fix

Prepare a dedicated patch through the [PR process](./CONTRIBUTING.md#pull-request-process)
into `develop`. Reproduce the stable package from reviewed source. Account for
differences between that source and what shipped before changing logging.
Use an allowlist of safe diagnostics for success, retries and errors. Keep
the stable input, output, credential layout and library contracts. Leave new
token modes, path selection and unrelated dependency changes for separate PRs.

Reuse the clean packaging and installed-test approach from the packaging branch
where compatible. Verify that both entry points resolve to freshly built code.
Run the regression test against the old archive with synthetic data to prove it
detects the problem, then against the fix.

**Exit when** the package diff is explained, the regression test passes on the
candidate and the production Action files and modes are unchanged. Keep the
modernization beta separate from the patch candidate.

### Phase 3 — Separate builds and release authority

Implement the controls in a separate PR. Rehearse them without publication or
repository writes. Keep integration on `develop`. If the default branch must
change, prepare a narrow, reviewed PR against the production baseline and
reconcile those commits with `develop`. Never promote unrelated runtime changes.

| Event or decision | Allowed result | Forbidden side effects |
| --- | --- | --- |
| PR, push to `develop`, or push to `main` | Build, compare and test the selected commit | Production build-back commits, publication or tag moves |
| Version and notes proposal | List affected products, commits, PRs, proposed versions and changelogs | Release commits, tags, uploads or publication |
| Approved npm prerelease or stable release | Publish the tested archive to the selected npm channel | GitHub releases or Git tag changes |
| Approved Action release | Release the tested SHA and explicitly selected Git refs | npm publication or npm dist-tag changes |

1. **Make builds reproducible.** Separate the tracked Action bundle from clean
   npm output. Compare generated files in CI. Remove or constrain automatic
   commits so a build cannot replace a reviewed `main` tree. Pin validation and
   release jobs to the same full SHA, even if the branch advances.
2. **Separate version history.** Keep Conventional Commits and use the
   semantic-release analyzer and notes generator in a read-only proposal step.
   Track each channel's last released SHA and version independently. Review
   shared changes for both. Avoid running the current combined publishing plugins
   in that step. Test npm-only, Action-only, shared, breaking and docs-only
   histories. Check generated notes against the PRs and actual artifacts.
3. **Make approval specific.** Show the product, version, SHA, artifact digest
   or Action tree, requested tag moves and previous values. Accept one explicit
   maintainer decision. Invalidate it on any change. Serialize promotions and
   reject stale or duplicate requests. Keep publication privileges out of PR jobs.
4. **Rehearse failure and cutover.** Test cancellation, failed checks, a stale
   SHA, a digest mismatch and partial publication on isolated targets. Follow
   [single-maintainer recovery](#single-maintainer-recovery) with the candidate
   workflow unavailable. Before merging the controls, pause old publication and
   build-back paths and account for queued runs. Verify the resulting remote
   tree and effective workflows before enabling the new release jobs.

**Exit when** a routine merge and a rerun cannot publish, each release path can
change only its intended channel, and one maintainer can recover either channel.
If this cannot be demonstrated, keep stable releases paused.

### Phase 4 — Qualify the final artifact

Choose the patch version, pack once and run the [compatibility checks](#compatibility-checks)
against that archive. Use a protected GitLab.com consumer job with its own OIDC
token and a read-only OCI test tenancy. Transfer only the verified tarball to
the job. Keep real credentials out of debug tests. Compare the Action tree to
the refreshed production baseline, including the proposed merge result.

**Exit when** the SHA, package version, SHA-512, test results, PRs, release notes
and recovery targets are recorded together. Rebuilds require fresh validation.
A passing beta smoke test alone cannot qualify the stable artifact.

### Phase 5 — Publish and verify the npm patch

Use the [npm release checklist](#npm-release-checklist). Confirm the approved
version is still unused. Publish that archive from trusted CI. Verify an
exact-version install and rerun consumer checks before advancing any remaining
floating tags. Compare actual tag resolutions and the Action tree to the
recorded plan. Stop and use the recovery procedure on any unexpected change.

**Exit when** the registry digest matches, the intended npm tags and consumer
checks pass, and GitHub Action refs remain unchanged by publication. Record
upgrade guidance for pinned and locked consumers and the separate v1 decision.

### Phase 6 — Modernize the CLI with compatibility

Return to the clean shared build and [credential layout decision](#credential-layout-decision).
Start from the patched contract. Preserve the legacy function, config and type
names alongside the documented API. Exercise both call styles, UPST by default,
opt-in RPST, and omitted, explicit and invalid layout options. Ensure all output
paths match the selected profile. Keep the Action configuration independent.

Use a fresh beta version and the same packaging checklist. Test the GitLab.com
consumer, a self-managed GitLab installation with valid OCI trust, Bitbucket
and library consumers. Distinguish blocked trust setup from a successful test.
Publish a migration guide with before-and-after paths and working examples.
Reconcile the README and release notes with what is in the installed package.

**Exit when** existing workloads pass unchanged and the new options pass their
own tests. Only then consider a separately approved 2.x minor. Defer incompatible
defaults or API removals to a major release with migration steps and an explicit
decision about ongoing support for the prior major.

### Phase 7 — Review release controls and recovery

After the first independent releases and whenever permissions or workflows
change, compare the release record with registry metadata, Git refs and consumer
results. Rehearse recovery with one maintainer. Review failed promotions, stale
approvals, test gaps and differences between generated notes and shipped code.
Update [CONTRIBUTING.md](./CONTRIBUTING.md) as each workflow becomes operational.

**Deferred.** Keep [npm staged publishing](https://docs.npmjs.com/staged-publishing/)
out of the initial rollout. Reconsider it if the publisher can be limited to
staging and the separate npm 2FA approval can replace a redundant approval
without obstructing emergency recovery.

**Exit when** the review records what worked, any follow-up changes and the
next recovery exercise. Additional reviewers remain optional.

## Independent GitHub Action releases

An npm release never authorizes an Action release. When an Action change is
needed, apply the following steps independently.

1. Review the Action-specific version proposal and release notes. Compare the
   candidate against the live Action manifest, runtime, bundled code, input
   defaults, output paths and credential handling. Explain every intended change.
2. Exercise the candidate by full SHA from a separate consumer workflow. Verify
   GitHub OIDC, the OCI read-only call and permissions without rebuilding the
   Action in the consumer. Keep the existing [published v2 smoke test](./.github/workflows/published-v2-smoke.yml)
   as a control. It only exercises `@v2`.
3. Treat landing runtime changes on `main` as a production deployment. Obtain the
   maintainer decision before that merge. Compare the resulting tree and smoke-test
   the exact resulting SHA. If the tree differs, stop, assess `@main` and recover
   before creating any tag.
4. Create the immutable version tag and GitHub release for the verified SHA.
   Test that tag before moving any approved floating tags. Smoke-test each
   updated ref and `@main`, verify npm tags were untouched and save the results.
   Use the [recovery procedure](#single-maintainer-recovery) on failure.

## Compatibility checks

Run the same fixtures against the installed `2.0.0` baseline and the final
candidate. Allow the intended logging change. Reject unexplained differences.

| Surface | Required evidence |
| --- | --- |
| Action | Compare `action.yml` and every tracked file and mode under `dist/action/` with production before merge and after automation. Verify inputs, outputs and the published [v2 smoke test](./.github/workflows/published-v2-smoke.yml). Check `@main` separately. |
| CLI | Install in an empty consumer project. Exercise `oci-token-exchange` and `npx --no-install`, existing environment mappings and precedence, default UPST, retries, exit codes and `configured` output. Test Node 22.14 and 24. |
| Platforms | Exercise GitLab `id_tokens` mapped to `CI_JOB_JWT_V2`, Bitbucket `BITBUCKET_STEP_OIDC_TOKEN` and local `LOCAL_OIDC_TOKEN`. |
| Credentials | Test clean and reused homes, custom `OCI_HOME`, `DEFAULT` and named profiles, unrelated profile preservation, direct file access and the paths in `.oci/config`. Check restrictive permissions on config, token and private key. |
| Library | Import the installed package and call the existing API, including `tokenExchangeJwtToUpst` and `configureOciCli` with `upstToken`. Verify `main` and `TokenExchangeError` exports. |
| Logs and failures | With synthetic credentials, capture stdout and stderr with debug on and off. Test success, retry, malformed response and final failure. Reject tokens, client secrets, encoded authorization values and key material. Report only the failed assertion. |
| Real consumer | In a protected GitLab.com test job, install the verified candidate tarball. Use real OIDC, run a read-only OCI namespace lookup and Terraform plan, and verify both config-based and direct-path consumption. Never apply or upload credentials. |

The beta consumer smoke test established a working exchange. It did not exercise
every legacy path. The [package test](./scripts/test-package.mjs) must distinguish
the patch baseline from the modernized CLI before it can certify either layout.

### Credential layout decision

[Commit 91cab23b](https://github.com/gtrevorrow/oci-token-exchange-action/commit/91cab23b3812821b1c8714db0234cb724d2077a4)
in [PR #64](https://github.com/gtrevorrow/oci-token-exchange-action/pull/64)
aligned session storage with the OCI CLI. Some consumers copy individual files
between jobs. Preserve the paths they use even on a fresh runner.

| Consumer | Directory relative to the resolved home | Token filename |
| --- | --- | --- |
| npm 2.x default | `.oci/<profile>/` | `session` |
| GitHub Action v2 and npm modernization beta | `.oci/sessions/<profile>/` | `token` |

Both use `.oci/config` and store `private_key.pem` and `public_key.pem` beside the
token. For modernization, propose a CLI-only `OCI_SESSION_LAYOUT=legacy|sessions`
option. It is **not available in the patch**. Default to `legacy` in 2.x and
reject unknown values. Resolve the layout once for writes, config and outputs.
Keep safe profile validation. Never infer the mode from existing files, duplicate
keys, create compatibility symlinks or reuse old credentials after failure.

## npm release checklist

- [ ] Select one reviewed full commit SHA, version, target tags and release notes.
      Verify the version is unused. Serialize releases and stop on unexpected
      changes to the source, workflow, baseline or tags.
- [ ] Install from the lockfile in clean CI, run unit tests and set the final
      package version before packing. Build the npm output from reviewed source.
      Verify the bin, exports, file list and executable permissions. Exclude
      stale build output, Action bundles and credentials.
- [ ] Pack once. Record the tarball SHA-512 and retain the exact archive. Install
      that archive for all candidate checks. A beta and a stable version each
      require their own pack and validation cycle.
- [ ] Present the source SHA, version, digest, test evidence, release notes,
      intended tag changes and recovery targets to the maintainer. Require one
      explicit release decision. A different SHA or digest invalidates it.
- [ ] Verify the digest again in the publish job. Use CI [trusted publishing](https://docs.npmjs.com/trusted-publishers/)
      with provenance to publish the approved tarball directly. No rebuild,
      repack or version edit. Specify the intended tag explicitly. Treat stable
      publication as live exposure to compatible version ranges even if
      `latest` has not moved.
- [ ] Compare registry [`dist.integrity`](https://docs.npmjs.com/cli/v11/commands/npm-publish/)
      with the approved SHA-512, check provenance and smoke-test an exact-version
      install. Verify the intended [dist-tags](https://docs.npmjs.com/cli/v11/commands/npm-dist-tag/).
      Keep prereleases on `beta`. For stable v2, verify `latest` and complete the
      separate maintainer update of `major-v2` after verification.
- [ ] Confirm GitHub refs and Action files remain as expected. Record the run,
      approver, timestamps, final tag values, digest and consumer test results.
      Include guidance for customers pinned to older versions.

## Single-maintainer recovery

1. **Stop propagation.** Pause publishing and tag updates, inspect in-flight runs
   and record the actual registry and GitHub state. If a run failed after upload,
   check the version and digest before retrying any remaining steps.
2. **npm.** Restore affected floating tags to a verified safe version when
   appropriate. A tag change cannot undo a resolved range, lockfile or exact pin.
   If reverting would restore the security defect, prioritize a corrected patch.
   Publish a fresh version through a known-good CI revision with the same checks.
   Never reuse a published version. Tell affected consumers which version to pin.
3. **GitHub Action.** Restore only affected floating tags to their recorded good
   SHAs. Leave versioned tags intact. For `@main`, revert the runtime change
   through a reviewed commit with automatic publication paused. Verify the
   resulting tree and repeat the affected consumer smoke tests.
4. **Resume deliberately.** Confirm the repair independently, record the incident
   and remaining exposure, and re-enable only the verified workflows. Keep
   recovery access independent of the failed release job. No second maintainer
   or permanent publishing token should be required.
