# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/) once a
first release is cut.

## [Unreleased]

- Added nutrition values for more dishes and stopped saving empty calories as zero ([#378](https://github.com/Wolfi-OwO/nutrilens/pull/378))

- Rendered the use case diagram to an image ([#377](https://github.com/Wolfi-OwO/nutrilens/pull/377))

- Limited styles, fonts and requests to the app's own origin ([#375](https://github.com/Wolfi-OwO/nutrilens/pull/375))

- Fixed the meal photo preview on the live site ([#373](https://github.com/Wolfi-OwO/nutrilens/pull/373))

- Fixed problems found by persona testing and made the app installable ([#371](https://github.com/Wolfi-OwO/nutrilens/pull/371))

- Asked for the two-factor code after social sign-in and stopped unsafe account linking ([#369](https://github.com/Wolfi-OwO/nutrilens/pull/369))

- Updated dependencies and closed security gaps ([#368](https://github.com/Wolfi-OwO/nutrilens/pull/368))

- Polished the phone layout, popups, German texts and added the viewfinder motion ([#366](https://github.com/Wolfi-OwO/nutrilens/pull/366))

- gave the AI container more CPU cores ([#365](https://github.com/Wolfi-OwO/nutrilens/pull/365))

- chore(deps): bump the npm group in /prototype with 6 updates ([#357](https://github.com/Wolfi-OwO/nutrilens/pull/357))

- chore(deps): update opentelemetry-api requirement from <1.46,>=1.44 to >=1.44,<1.47 in /ai-server in the pip group ([#356](https://github.com/Wolfi-OwO/nutrilens/pull/356))

- chore(deps): bump the npm group across 1 directory with 23 updates ([#358](https://github.com/Wolfi-OwO/nutrilens/pull/358))

- Added an icon and a cover picture ([#359](https://github.com/Wolfi-OwO/nutrilens/pull/359))

- Restructured the repository ([#355](https://github.com/Wolfi-OwO/nutrilens/pull/355))

- Opened the register page to search engines ([#351](https://github.com/Wolfi-OwO/nutrilens/pull/351))

- Ignored the local .caos folder ([#352](https://github.com/Wolfi-OwO/nutrilens/pull/352))

- pulled base images from mirror.gcr.io because ECR Public hit its data limit ([#349](https://github.com/Wolfi-OwO/nutrilens/pull/349))

- Stopped the API from answering 500 under load: smaller database pool that fits all replicas, queueing with a timeout, 503 instead of 500, a local load check, and draining on SIGTERM so removing a replica cuts no request off ([#348](https://github.com/Wolfi-OwO/nutrilens/pull/348))

- Filled the legal dates and stated that no trade licence is held ([#347](https://github.com/Wolfi-OwO/nutrilens/pull/347))

- Nutrilens description shortened for search results ([#344](https://github.com/Wolfi-OwO/nutrilens/pull/344))

- Oversized or malformed JSON bodies answer 413 and 400 ([#343](https://github.com/Wolfi-OwO/nutrilens/pull/343))

- Staging stops after a release goes live ([#342](https://github.com/Wolfi-OwO/nutrilens/pull/342))

- Persistent staging deployed from every green main commit ([#339](https://github.com/Wolfi-OwO/nutrilens/pull/339))

- OCI labels in the remaining Dockerfiles ([#338](https://github.com/Wolfi-OwO/nutrilens/pull/338))

- Reuse the previous AI server image when it did not change ([#337](https://github.com/Wolfi-OwO/nutrilens/pull/337))

- Sync the version files from the release tag ([#336](https://github.com/Wolfi-OwO/nutrilens/pull/336))

- No text below 12px ([#335](https://github.com/Wolfi-OwO/nutrilens/pull/335))

- Deploy and backup docs describe the VPS setup ([#334](https://github.com/Wolfi-OwO/nutrilens/pull/334))

- Set the OCI image labels on every image build ([#333](https://github.com/Wolfi-OwO/nutrilens/pull/333))

- Push nutrilens images to the private GitHub registry ([#332](https://github.com/Wolfi-OwO/nutrilens/pull/332))

- Added the shared VPS deploy lock to the deploy script ([#326](https://github.com/Wolfi-OwO/nutrilens/pull/326))

- Pull base images from the public ECR mirror ([#330](https://github.com/Wolfi-OwO/nutrilens/pull/330))

- Add llms.txt ([#329](https://github.com/Wolfi-OwO/nutrilens/pull/329))

- One styled tooltip ([#328](https://github.com/Wolfi-OwO/nutrilens/pull/328))

- README badges and screenshots ([#327](https://github.com/Wolfi-OwO/nutrilens/pull/327))

- Per-route SEO head in the first HTML response ([#325](https://github.com/Wolfi-OwO/nutrilens/pull/325))

- switched the views badge to the visitor count that leaves me out ([#324](https://github.com/Wolfi-OwO/nutrilens/pull/324))

- added an anonymous views counter badge ([#322](https://github.com/Wolfi-OwO/nutrilens/pull/322))

- Give the nutrilens container one CPU core ([#321](https://github.com/Wolfi-OwO/nutrilens/pull/321))

- Raise the nutrilens container memory to 256 MB ([#320](https://github.com/Wolfi-OwO/nutrilens/pull/320))

- Refreshed screenshots and data docs ([#319](https://github.com/Wolfi-OwO/nutrilens/pull/319))

- overhaul flat screens ([#318](https://github.com/Wolfi-OwO/nutrilens/pull/318))

- Language switch name starts with its visible code ([#317](https://github.com/Wolfi-OwO/nutrilens/pull/317))

- Solid header, footer and banner surfaces ([#316](https://github.com/Wolfi-OwO/nutrilens/pull/316))

- 404 rings: room for the number ([#315](https://github.com/Wolfi-OwO/nutrilens/pull/315))

- Not-found page with open macro rings ([#314](https://github.com/Wolfi-OwO/nutrilens/pull/314))

- A real 404 page, security.txt and favicon.ico ([#313](https://github.com/Wolfi-OwO/nutrilens/pull/313))

- Sentence-case section labels ([#312](https://github.com/Wolfi-OwO/nutrilens/pull/312))

- Removed the white shine on the progress bars ([#311](https://github.com/Wolfi-OwO/nutrilens/pull/311))

- Page head: social preview image, canonical link, twitter card and theme colour to the page head ([#310](https://github.com/Wolfi-OwO/nutrilens/pull/310))

- Plainer landing page ([#308](https://github.com/Wolfi-OwO/nutrilens/pull/308))

- added a 3D glass sphere with macro rings to the empty dashboard and the sign-in panel ([#307](https://github.com/Wolfi-OwO/nutrilens/pull/307))

- chore(deps-dev): bump minimatch from 11.0.9 to 11.0.10 ([#309](https://github.com/Wolfi-OwO/nutrilens/pull/309))

- removed repeated empty-state and email text and named the About cards plainly ([#306](https://github.com/Wolfi-OwO/nutrilens/pull/306))

- split the log-meal page into capture stage, prediction card, fallback notice and items card ([#305](https://github.com/Wolfi-OwO/nutrilens/pull/305))

- split the log-meal, dashboard, profile and progress pages into feature folders ([#304](https://github.com/Wolfi-OwO/nutrilens/pull/304))

- test mode ([#303](https://github.com/Wolfi-OwO/nutrilens/pull/303))

- made the whole interface one step smaller, trimmed the footer and showed the commit in the footer pill of dev builds ([#302](https://github.com/Wolfi-OwO/nutrilens/pull/302))

- made the sign-in page form come before the decorative panel in the page order ([#301](https://github.com/Wolfi-OwO/nutrilens/pull/301))

- chore(deps): bump the npm group with 19 updates ([#298](https://github.com/Wolfi-OwO/nutrilens/pull/298))

- kept opentelemetry-api below 1.46 so the AI server health check works with the current fastapi ([#300](https://github.com/Wolfi-OwO/nutrilens/pull/300))

- chore(deps): bump the npm group across 1 directory with 5 updates ([#297](https://github.com/Wolfi-OwO/nutrilens/pull/297))

- updated cross-spawn to 7.1.2 to close a critical command injection advisory ([#299](https://github.com/Wolfi-OwO/nutrilens/pull/299))

- let long German words in the legal page heading wrap on a phone ([#296](https://github.com/Wolfi-OwO/nutrilens/pull/296))

- added a skip link and a main element to the login and register pages ([#295](https://github.com/Wolfi-OwO/nutrilens/pull/295))

- added the operator's street address to the Impressum and the privacy policy ([#294](https://github.com/Wolfi-OwO/nutrilens/pull/294))

- wrote the real retention and hosting facts into the privacy policy ([#293](https://github.com/Wolfi-OwO/nutrilens/pull/293))

- moved the container scan into its own workflow and added its badge to the readme ([#292](https://github.com/Wolfi-OwO/nutrilens/pull/292))

- darkened the placeholder text colour to pass contrast ([#291](https://github.com/Wolfi-OwO/nutrilens/pull/291))

- added a getting started checklist to the dashboard ([#290](https://github.com/Wolfi-OwO/nutrilens/pull/290))

- Passkeys, and a derived proof instead of the password ([#289](https://github.com/Wolfi-OwO/nutrilens/pull/289))

- Authenticate the gitleaks release lookup ([#288](https://github.com/Wolfi-OwO/nutrilens/pull/288))

- Walkthrough clip and screenshots ([#287](https://github.com/Wolfi-OwO/nutrilens/pull/287))

- added the shared /api/info endpoint next to /version ([#286](https://github.com/Wolfi-OwO/nutrilens/pull/286))

## [0.11.1] - 2026-11-24

- made the bottom bar links and live dot the same as in the portfolio webpage ([#284](https://github.com/Wolfi-OwO/nutrilens/pull/284))

## [0.11.0] - 2026-11-23

- made the bottom bar the same in every app: same height, 13px type, full width, and fixed it stacking on wide screens ([#282](https://github.com/Wolfi-OwO/nutrilens/pull/282))
- added a public landing page at the front door and gave it a title, description and sitemap entry ([#281](https://github.com/Wolfi-OwO/nutrilens/pull/281))

## [0.10.5] - 2026-11-22

- Gave each public page its own canonical and marked the app pages noindex, and listed the data sources page in the sitemap ([#279](https://github.com/Wolfi-OwO/nutrilens/pull/279))

## [0.10.4] - 2026-11-21

- Updated the ui-prototype dependencies ([#277](https://github.com/Wolfi-OwO/nutrilens/pull/277))

- Bumped the markdownlint action to v25 ([#276](https://github.com/Wolfi-OwO/nutrilens/pull/276))

## [0.10.3] - 2026-11-21

- Container images no longer ship the npm bundled in the Node base image or an outdated pip, setuptools and wheel, and OS packages are upgraded at build time; a Trivy scan of both images now runs on every change

- Aligned the CI set across the apps ([#274](https://github.com/Wolfi-OwO/nutrilens/pull/274))

- Cache policy for the web app ([#273](https://github.com/Wolfi-OwO/nutrilens/pull/273))

- Patched re2js and minimatch in dev tooling ([#271](https://github.com/Wolfi-OwO/nutrilens/pull/271))

- Plainer interface texts and login panel ([#270](https://github.com/Wolfi-OwO/nutrilens/pull/270))

- chore(deps): bump the npm group with 17 updates ([#269](https://github.com/Wolfi-OwO/nutrilens/pull/269))

- Restore the VPS deploy workflow and call it from releases ([#266](https://github.com/Wolfi-OwO/nutrilens/pull/266))

## [0.10.0] - 2026-11-01

- chore(deps): bump markdown-it and markdownlint-cli2 ([#264](https://github.com/Wolfi-OwO/nutrilens/pull/264))

- chore(deps-dev): bump vite from 8.3.0 to 8.3.3 ([#262](https://github.com/Wolfi-OwO/nutrilens/pull/262))

- Bumped multer, zod, body-parser and ip-address past their CVEs ([#263](https://github.com/Wolfi-OwO/nutrilens/pull/263))

- Switched the new German strings to the formal address ([#261](https://github.com/Wolfi-OwO/nutrilens/pull/261))

- Added barcode scanning with an Open Food Facts fallback ([#260](https://github.com/Wolfi-OwO/nutrilens/pull/260))

- Added photo prediction latency panel and alerts ([#258](https://github.com/Wolfi-OwO/nutrilens/pull/258))
- Logged what was drunk and derived hydration from it ([#259](https://github.com/Wolfi-OwO/nutrilens/pull/259))
- Added optional TOTP two-factor sign-in ([#257](https://github.com/Wolfi-OwO/nutrilens/pull/257))

- Overrode katex and smol-toml in the markdown linter ([#254](https://github.com/Wolfi-OwO/nutrilens/pull/254))
- Moved the session token to an HttpOnly cookie ([#255](https://github.com/Wolfi-OwO/nutrilens/pull/255))

- Ran predict inference in a thread pool ([#252](https://github.com/Wolfi-OwO/nutrilens/pull/252))
- Applied the open dependency bumps together ([#253](https://github.com/Wolfi-OwO/nutrilens/pull/253))

- chore(deps): bump ip-address from 10.4.0 to 10.7.3 ([#244](https://github.com/Wolfi-OwO/nutrilens/pull/244))

- Bumped proxy-addr and sharp ([#248](https://github.com/Wolfi-OwO/nutrilens/pull/248))

- API HATEOAS level 3 and hardening fixes ([#245](https://github.com/Wolfi-OwO/nutrilens/pull/245))

- Restructured README and corrected the hosting claim to the real VPS deployment ([#243](https://github.com/Wolfi-OwO/nutrilens/pull/243))

- Ported the API-side security hardening onto main ([#242](https://github.com/Wolfi-OwO/nutrilens/pull/242))

- chore(deps): bump the npm group across 1 directory with 23 updates ([#241](https://github.com/Wolfi-OwO/nutrilens/pull/241))

- chore(deps): bump smol-toml and markdownlint-cli2 ([#239](https://github.com/Wolfi-OwO/nutrilens/pull/239))

- chore(deps-dev): bump js-yaml from 4.3.1 to 4.3.2 ([#237](https://github.com/Wolfi-OwO/nutrilens/pull/237))

- Widened nutrilens-ai's healthcheck interval from 5s to 30s ([#238](https://github.com/Wolfi-OwO/nutrilens/pull/238))

- bumped multer to 2.3.0 and sharp to 0.35.4 ([#236](https://github.com/Wolfi-OwO/nutrilens/pull/236))

- chore(deps): bump multer from 2.2.0 to 2.3.0 ([#233](https://github.com/Wolfi-OwO/nutrilens/pull/233))

- chore(deps): bump sharp from 0.35.3 to 0.35.4 ([#234](https://github.com/Wolfi-OwO/nutrilens/pull/234))

- fix(frontend): standardize footer sizing, add Status link ([#235](https://github.com/Wolfi-OwO/nutrilens/pull/235))

- fix(auth): pin the footer at lg: on login and register ([#231](https://github.com/Wolfi-OwO/nutrilens/pull/231))

## [0.9.1] - 2026-09-12

- fix(frontend): standardize footer sizing, add Status link

- feat(deploy): blue-green rollout for the api, with a real /readyz ([#232](https://github.com/Wolfi-OwO/nutrilens/pull/232))

- ci: drop the Azure Container Apps test-revision job ([#230](https://github.com/Wolfi-OwO/nutrilens/pull/230))

- ci: drop the Azure Container Apps rollout from release.yml ([#229](https://github.com/Wolfi-OwO/nutrilens/pull/229))

## [0.9.0] - 2026-09-04

- feat(frontend): German and English UI with react-intl ([#221](https://github.com/Wolfi-OwO/nutrilens/pull/221))

- feat(frontend): complete visual overhaul — dark-first cobalt design direction, with redesigned dashboard, meal logging, progress tracking, authentication, admin console, and legal surfaces

- feat(frontend): WCAG contrast verification script (`npm run contrast`) — 44 colour pairs verified across light and dark themes

- feat(frontend): shop picker and a reworked log-meal form ([#218](https://github.com/Wolfi-OwO/nutrilens/pull/218))

- refactor(e2e): bind selectors to structure, not display copy ([#220](https://github.com/Wolfi-OwO/nutrilens/pull/220))

## [0.8.0] - 2026-08-30

- feat(frontend): /datenquellen page and ODbL attribution component ([#216](https://github.com/Wolfi-OwO/nutrilens/pull/216))

- feat(api): country → discounter → store discovery endpoints ([#215](https://github.com/Wolfi-OwO/nutrilens/pull/215))

- feat(api): import every supermarket from OpenStreetMap (#212) ([#214](https://github.com/Wolfi-OwO/nutrilens/pull/214))

- feat: multilingual food catalog — curated German/Austrian aliases (#208) ([#213](https://github.com/Wolfi-OwO/nutrilens/pull/213))

- fix(ci): bind deploy-test to the staging environment for OIDC ([#207](https://github.com/Wolfi-OwO/nutrilens/pull/207))

## [0.7.2] - 2026-08-27

- fix(api): escape user input before it reaches ILIKE and the rank regex ([#205](https://github.com/Wolfi-OwO/nutrilens/pull/205))

- fix(dashboard): bind the hydration bar to its actual value ([#204](https://github.com/Wolfi-OwO/nutrilens/pull/204))

## [0.7.1] - 2026-08-27

- fix(db): guard postgis creation for unprivileged roles ([#202](https://github.com/Wolfi-OwO/nutrilens/pull/202))

## [0.7.0] - 2026-08-26

- Fix: Remove unnecessary approval gate from CI workflow ([#196](https://github.com/Wolfi-OwO/nutrilens/pull/196))

- Design: Self-host fonts (EU compliance) + clarify OAuth data transfers ([#192](https://github.com/Wolfi-OwO/nutrilens/pull/192))

- Issue #190: Add Barcode Support to Food Catalog ([#193](https://github.com/Wolfi-OwO/nutrilens/pull/193))

- Issue #184: Create Discounter & Store Location Tables (PostGIS Schema) ([#195](https://github.com/Wolfi-OwO/nutrilens/pull/195))

- docs: record legal compliance work under the 0.6.0 changelog entry ([#183](https://github.com/Wolfi-OwO/nutrilens/pull/183))

- fix: unblock e2e — survive the Postgres init restart at container startup, pin `sslmode=verify-full`, and add `robots.txt`/`sitemap.xml` ([#200](https://github.com/Wolfi-OwO/nutrilens/pull/200))

- Extend the deploy-probe health-check timeout from 5 to 10 minutes ([#198](https://github.com/Wolfi-OwO/nutrilens/pull/198))

- Fix: Increase Docker HEALTHCHECK start-period for e2e stability ([#197](https://github.com/Wolfi-OwO/nutrilens/pull/197))

## [0.6.0] - 2026-08-23

- feat: complete UI/UX redesign v0.6.0 ([#181](https://github.com/Wolfi-OwO/nutrilens/pull/181))
- Legal compliance: PRIVACY, IMPRESSUM and TERMS_OF_USE documents, a GDPR/DSGVO compliance checklist, footer legal links, and a cookie-consent banner ([#182](https://github.com/Wolfi-OwO/nutrilens/pull/182))

## [0.5.0] - 2026-08-15

- feat(ui): NutriLens visual and UX modernization — new wellness color palette (mint & navy/slate replacing warm paper/brown tokens, verified WCAG contrast), modern desktop top navigation and mobile bottom tab bar (sidebar removed), interactive first-time onboarding with persistent completion state, and a redesign of the dashboard, progress, meal logging, and authentication pages ([#180](https://github.com/Wolfi-OwO/nutrilens/pull/180))

## [0.4.1] - 2026-08-15

- fix(api): use request origin for OAuth callback redirects ([#178](https://github.com/Wolfi-OwO/nutrilens/pull/178))

## [0.4.0] - 2026-08-15

- feat(frontend): overhaul visual design, navigation, and onboarding ([#177](https://github.com/Wolfi-OwO/nutrilens/pull/177))
- ui/ux: add motion tokens, gradient tokens, skeleton improvements, enhanced button states ([#176](https://github.com/Wolfi-OwO/nutrilens/pull/176))

- Use a uniform 0-5 replica range and require explicit revision suffixes ([#173](https://github.com/Wolfi-OwO/nutrilens/pull/173))
- Improved loading state skeletons to match the final layout on the dashboard (stage-specific for diet plan and meal logs)
- Replaced the analyzing-stage Loader2 spinner with a skeleton of the meal form on log-meal
- Verified existing skeletons on progress, plan, and profile pages are adequate
- Confirmed motion tokens, animation classes, and reduced-motion handling follow ui-ux-pro-max guidelines
- Verified 4.5:1 contrast ratios and 44px+ touch targets
- Modified apps/frontend/src/pages/dashboard.tsx and apps/frontend/src/pages/log-meal.tsx

## [0.3.0] - 2026-08-12

- Add profile page with avatar upload; redesign frontend around an editorial direction ([#171](https://github.com/Wolfi-OwO/nutrilens/pull/171))

- Redesign sidebar/avatar/typography for enterprise feel ([#170](https://github.com/Wolfi-OwO/nutrilens/pull/170))

## [0.2.2] - 2026-08-11

- Fix OAuth redirect_uri using http:// in production ([#168](https://github.com/Wolfi-OwO/nutrilens/pull/168))

- Add skeleton loaders and tune query cache lifetimes ([#167](https://github.com/Wolfi-OwO/nutrilens/pull/167))

## [0.2.1] - 2026-08-11

- Rework frontend design: vibrant palette, pinned full-width footer ([#165](https://github.com/Wolfi-OwO/nutrilens/pull/165))

- Wire OAuth env vars through docker-compose for local dev ([#164](https://github.com/Wolfi-OwO/nutrilens/pull/164))

- Fix AI_SERVER_URL silently inheriting a stale revision hostname ([#163](https://github.com/Wolfi-OwO/nutrilens/pull/163))

- Automate CHANGELOG.md Unreleased upkeep ([#162](https://github.com/Wolfi-OwO/nutrilens/pull/162))

## [0.2.0] - 2026-08-11

### Added

- Admin dashboard: platform-wide stats overview, a searchable/paginated
  user table with inline role and status changes, and an audit log of
  every role/status change, gated behind a dedicated admin-only shell
  ([#99-108](https://github.com/Wolfi-OwO/nutrilens/milestone/9)). Backed
  by a transactional guard that refuses to demote or suspend the last
  active admin account.
- Structured JSON logging (pino / Python stdlib logging) with a shared
  `X-Correlation-Id` propagated end-to-end across apps/api and
  apps/ai-server, and Prometheus metrics
  (`http_request_duration_seconds`) exposed for request rate, latency,
  and error-rate dashboards
  ([#61-64, #68](https://github.com/Wolfi-OwO/nutrilens/milestone/7)).
- Documented secrets-rotation runbook, a tested database backup/restore
  procedure, and this changelog/versioning policy
  ([#72, #73, #75, #76](https://github.com/Wolfi-OwO/nutrilens/milestone/8)).

### Fixed

- **Critical:** the OAuth login callback (`/auth/callback`) was shadowed
  by the backend's own `GET /auth/:provider` route — a real browser
  redirect there hit a 404 JSON error instead of the frontend, meaning
  Google and Microsoft logins never completed in production. Moved to
  `/oauth/callback`, which can't collide with any `/auth/*` backend
  route.
- `ui-prototype`'s transitive `nanoid` advisory.

## [0.1.0] - 2026-08-10

### Added

- OAuth login via GitHub, Google, and Microsoft, alongside email/password
  ([#153](https://github.com/Wolfi-OwO/nutrilens/issues/153)). Login/register
  gain per-provider buttons; account linking only trusts a
  provider-verified email.

### Security

- Full NFR-SEC-01..08 review: service-to-service auth between apps/api and
  apps/ai-server (`X-Internal-Service-Token`), EXIF/GPS stripping on
  uploaded meal photos before they leave apps/api, and Dependabot
  vulnerability alerts + automated security-fix PRs enabled repository-wide
  ([#69](https://github.com/Wolfi-OwO/nutrilens/issues/69)).
- Dependency audit: 0 known vulnerabilities across apps/api, apps/frontend,
  and apps/ai-server; ui-prototype's one transitive finding fixed
  ([#70](https://github.com/Wolfi-OwO/nutrilens/issues/70)).

## [0.0.1] - 2026-08-10

Initial release: production frontend (dashboard, meal logging with
AI-powered photo classification, diet plans, weight tracking), the
apps/api + apps/ai-server backend, and the Azure Container Apps deployment
pipeline.

[0.9.0]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.7.2...v0.8.0
[0.7.2]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.4.1...v0.5.0
[0.4.1]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.2.2...v0.3.0
[0.2.2]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.2.1...v0.2.2
[0.2.1]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Wolfi-OwO/nutrilens/compare/v0.0.1...v0.1.0
[0.0.1]: https://github.com/Wolfi-OwO/nutrilens/releases/tag/v0.0.1
