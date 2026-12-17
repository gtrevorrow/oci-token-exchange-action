# Build and release plan

**Decision recorded 2026-12-17. Implementation pending.** Ship a narrowly scoped
npm security patch while keeping the production GitHub Action unchanged. A
maintainer must explicitly choose the artifact and distribution channel for each
release. A successful build alone must never publish a stable release.

This plan supplements [CONTRIBUTING.md](./CONTRIBUTING.md). The version numbers
below are targets. Recheck the registry and remote refs before every release.
Keep incident details and sensitive evidence in the [private security
process](./SECURITY.md).

## Release sequence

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

[PR #86](https://github.com/gtrevorrow/oci-token-exchange-action/pull/86)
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

## Transition before the first stable npm patch

1. **Capture the baseline.** Record the remote branch and tag SHAs, npm dist-tags,
   the stable tarball's `dist.integrity` and the last known-good workflow revision.
   Run compatibility fixtures against the installed stable package using synthetic
   data. Keep secrets and raw credential-bearing output out of the evidence.
2. **Build through review.** Follow the [PR process](./CONTRIBUTING.md#pull-request-process)
   into `develop`. Isolate release controls and the patch from unrelated changes.
   Prepare any required `main` change as a narrowly scoped, reviewed change against
   the production baseline. Record the selected commits and reconcile them with
   `develop`. Stop if the proposed merge changes the Action runtime.
3. **Disarm automatic publication first.** Rehearse the workflow transition without
   write or publish permissions. Before landing it, pause the existing automatic
   release path and account for queued or running builds. Prevent build-back
   commits on `main`. Verify a push, a rerun and a docs-only change cannot publish,
   rebuild the live Action or move tags. Check the resulting remote tree again.
4. **Separate release decisions.** Retain Conventional Commits and semantic-release
   for version and release-note proposals. Review the actual changes per channel
   against its last release and link the relevant PRs. The npm job must have no
   GitHub release or tag writes. The Action job must have no npm publication step.
   Record the source SHA for each version even when channel versions diverge.
   For a future Action release, test the exact commit first, create a versioned
   tag and smoke-test it before moving any floating Action tags.
5. **Rehearse recovery** with a disposable package or isolated test refs before
   enabling stable publication. One maintainer must be able to stop and recover
   either channel without a second reviewer or a working candidate workflow.

## Compatibility checks required for the patch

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

## Release checklist for the proposed npm workflow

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

**Deferred:** [npm staged publishing](https://docs.npmjs.com/staged-publishing/).
Revisit a separate npm 2FA approval if the publisher is restricted to staging
and recovery has been rehearsed. The current plan uses one maintainer decision.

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
