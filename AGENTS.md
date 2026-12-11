# Agent guidance

## Project and runtime

- This repository is the framework-independent `gib-earsiv` Node.js package. Keep it ESM-only and server-side; do not add browser usage, framework runtime dependencies, PHP/Composer files, or unrelated app scaffolding.
- Follow the Node.js and TypeScript versions selected in `package.json` and the lockfile. Do not document versions that have not been verified against the package and CI setup.
- `src/index.ts` defines the package's public export surface. When changing a public method, model, enum, error, or behavior, update the README API reference and examples in the same change.

## Portal safety and interoperability

- Keep cookies/session state isolated per `Gib` instance. SMS initiation and confirmation must use the same live authenticated instance.
- Only safe reads may retry once after confirmed session expiry. Never automatically replay writes such as profile updates, SMS operations, draft creation/deletion, cancellation, or objection requests.
- New draft ETTN resolution must fail closed: take an unfiltered preflight snapshot, exclude existing IDs, validate candidate details against the submitted document, and leave `lastId()`/model UUID empty when the result is ambiguous. `DraftCorrelationError` can mean the portal may already have accepted the write; callers must inspect/resolve the portal state before retrying.
- Keep account locks scoped to the local host/process model documented in the README. Do not imply that these locks coordinate multiple machines or external portal sessions.
- Tests must inject/mock `fetch`; do not contact the live GİB portal in routine tests or docs checks.

## Validation and release

- Run `npm run typecheck` and `npm test` for source changes. For package or export changes, also run `npm pack --dry-run` and verify the produced tarball can be imported and its declarations resolve in a NodeNext consumer.
- Do not publish to npm, deploy Pages, or send external messages unless the user explicitly authorizes that action.
- Keep the package lockfile consistent with the manifest. Review the packed file list to ensure only intended distribution files are included.

## Documentation maintenance

- The root `README.md` is the canonical user guide and is staged into the Pages site by `docs/build.mjs`; keep links relative or anchor-based so they work both in GitHub and the generated site.
- Update the relevant README sections when public APIs, accepted payload fields, safety behavior, scripts, runtime requirements, or package identity change. Do not claim live portal validation unless it was explicitly performed and recorded.
- The Pages workflow builds on pushes and pull requests; deployment is limited to the repository's default branch or manual dispatch. The repository owner enables publishing in Settings → Pages with Source set to GitHub Actions.
