<!-- insertion marker -->
<a name="1.5.0"></a>

## [1.5.0](https://github.com/kschweiger/verve-frontend/compare/1.4.2...1.5.0) (2026-12-12)

### Features

- add Markdown activity descriptions (#54) ([f3427a6](https://github.com/kschweiger/verve-frontend/commit/f3427a63dbb0bd169c6aec1c8199066b3c23af05))

<a name="1.4.2"></a>

## [1.4.2](https://github.com/kschweiger/verve-frontend/compare/1.4.1...1.4.2) (2026-12-10)

### Bug Fixes

- resolve scrollbar for activity grid ([6958936](https://github.com/kschweiger/verve-frontend/commit/695893687b4142d1aed6e6455198375d27470b44))

<a name="1.4.1"></a>

## [1.4.1](https://github.com/kschweiger/verve-frontend/compare/1.4.0...1.4.1) (2026-12-05)

### Bug Fixes

- restore heatmap rendering ([3f164d1](https://github.com/kschweiger/verve-frontend/commit/3f164d11a8c2255f7a9400aa76a9bac0cc3f87ad))
- make navigation menus open on click ([d7a8406](https://github.com/kschweiger/verve-frontend/commit/d7a84061794c500000a839be87dc3200d9eca7b6))

<a name="1.4.0"></a>

## [1.4.0](https://github.com/kschweiger/verve-frontend/compare/1.3.0...1.4.0) (2026-12-02)

### Features

- add personal and exercise measurements (#50) ([5d744c1](https://github.com/kschweiger/verve-frontend/commit/5d744c104114114980a765f93137281c22eef71e))

<a name="1.3.0"></a>

## [1.3.0](https://github.com/kschweiger/verve-frontend/compare/1.2.0...1.3.0) (2026-11-24)

### Features

- localization (#47) ([d48e818](https://github.com/kschweiger/verve-frontend/commit/d48e818c5e855a8ca65307a7172b0b7a9dbf2aa5))
- users can change locale (#46) ([8d9a8d2](https://github.com/kschweiger/verve-frontend/commit/8d9a8d2b42bbfe081d419f3d104f790a31a92087))

<a name="1.2.0"></a>

## [1.2.0](https://github.com/kschweiger/verve-frontend/compare/1.1.0...1.2.0) (2026-11-22)

### Features

- implement strength training workouts ([4e4c327](https://github.com/kschweiger/verve-frontend/commit/4e4c3275546dc8f596e40d2bb4a79269c1dbfb22))
- support active day goals ([6fbaadf](https://github.com/kschweiger/verve-frontend/commit/6fbaadff8827e1d4525a13495486b227d08dec2e))

### Code Refactoring

- use backend exportability to show activity export controls ([7222d91](https://github.com/kschweiger/verve-frontend/commit/7222d91cbd8c9a8a82ea6ad08eb47796e1b78853))

<a name="1.1.0"></a>

## [1.1.0](https://github.com/kschweiger/verve-frontend/compare/1.0.1...1.1.0) (2026-11-13)

### Features

- add export button ([988c1f6](https://github.com/kschweiger/verve-frontend/commit/988c1f6976bae54d1a2441a11709d7313a823053))

<a name="1.0.1"></a>

## [1.0.1](https://github.com/kschweiger/verve-frontend/compare/1.0.0...1.0.1) (2026-10-20)

<a name="1.0.0"></a>

## [1.0.0](https://github.com/kschweiger/verve-frontend/compare/0.14.0...1.0.0) (2026-10-20)

### Features

- add admin user maintenance tools ([1413d17](https://github.com/kschweiger/verve-frontend/commit/1413d172cbec26d486e86937b9a24192e25257df))

### Bug Fixes

- display cadence in activity-specific units and preserve missing values ([4f4f634](https://github.com/kschweiger/verve-frontend/commit/4f4f6345ea5d22e9b71fd798e521c6798da70b80))
- validate releases before publishing stable aliases ([44c07f3](https://github.com/kschweiger/verve-frontend/commit/44c07f37f7460c8606048e4bdeb051ceec2694cb))
- make activity photos keyboard accessible ([2108a24](https://github.com/kschweiger/verve-frontend/commit/2108a24ddae9372799e2eb2e68edf8ba7bf38947))
- group collection tracks efficiently and release maps ([81bf1d7](https://github.com/kschweiger/verve-frontend/commit/81bf1d7f38df02cb5a9c7877333900abfc665912))
- preserve failed goal edits and share HTTP helpers ([9f0af21](https://github.com/kschweiger/verve-frontend/commit/9f0af212f66fdb4597ca6a0b365f97a400588e7d))
- keep query results and status owned by latest requests ([66e30e7](https://github.com/kschweiger/verve-frontend/commit/66e30e7547060459fd450a91bd95ecc688dcc019))
- apply manual goal progress through documented endpoint ([bed3cdd](https://github.com/kschweiger/verve-frontend/commit/bed3cdd2d6176cca0fe18c1dbf3f22a544ddc22e))
- isolate account-owned state across sessions ([a470452](https://github.com/kschweiger/verve-frontend/commit/a4704521b096fc4845c9ffbdb6319606693f2801))
- adapt to @lucide/vue ([b9a6c22](https://github.com/kschweiger/verve-frontend/commit/b9a6c22b2a0822d6b997a17157dba32de0130803))

### Code Refactoring

- share dependent selects and goal creation ([c924480](https://github.com/kschweiger/verve-frontend/commit/c924480d8b4a62032fcd933ce4a11c5a7f430cde))
- trust shared API contract types ([d78813a](https://github.com/kschweiger/verve-frontend/commit/d78813afd81285d6a97f506520c875019bc24702))
- separate activity detail loading and segments ([14a8e46](https://github.com/kschweiger/verve-frontend/commit/14a8e46d052908d5678150f03ca6c12727e22fa7))

<a name="0.14.0"></a>

## [0.14.0](https://github.com/kschweiger/verve-frontend/compare/0.13.0...0.14.0) (2026-10-11)

### Features

- improve timezone selection ([0c95540](https://github.com/kschweiger/verve-frontend/commit/0c955406dc590594bb1f13521fa23fb990abfc39))
- make activity timezone aware ([28ab0fb](https://github.com/kschweiger/verve-frontend/commit/28ab0fb4e7381413613874546e0dcb8ce7cfeb08))
- **settings:** add timezone support ([56c326a](https://github.com/kschweiger/verve-frontend/commit/56c326ae8a8fa9819ac67bd19f05f308eb7274b4))
- **equipment:** add editing and deletion ([73d8808](https://github.com/kschweiger/verve-frontend/commit/73d8808ed7885285f370663bbcd8d7c40444201b))

<a name="0.13.0"></a>

## [0.13.0](https://github.com/kschweiger/verve-frontend/compare/0.12.1...0.13.0) (2026-10-05)

### Features

- add button to delete sensor data for an activity (#18) ([b8f27f8](https://github.com/kschweiger/verve-frontend/commit/b8f27f81a1c22f9cac313edfba01e2c91b9ae0fe))

### Bug Fixes

- manual activity creation works for types without distance ([958e84a](https://github.com/kschweiger/verve-frontend/commit/958e84a68d8509534066ad5724cb1c30569a661e))

<a name="0.12.1"></a>

## [0.12.1](https://github.com/kschweiger/verve-frontend/compare/0.12.0...0.12.1) (2026-09-04)

### Code Refactoring

- grid and calendar work on mobile ([ba2ce2d](https://github.com/kschweiger/verve-frontend/commit/ba2ce2d9b4d19aa79b144eaad737d3c3ffd8ffbc))

<a name="0.12.0"></a>

## [0.12.0](https://github.com/kschweiger/verve-frontend/compare/0.11.0...0.12.0) (2026-07-08)

### Code Refactoring

- redesign the summary metrics in the activity detail view ([9755be9](https://github.com/kschweiger/verve-frontend/commit/9755be948497fd34a59b406b34e422d1e07ec667))
- use effective duration and moving duration ([3b61d19](https://github.com/kschweiger/verve-frontend/commit/3b61d1961db50b66698b8e498887ed241f8bdabc))

<a name="0.11.0"></a>

## [0.11.0](https://github.com/kschweiger/verve-frontend/compare/0.10.1...0.11.0) (2026-07-01)

### Features

- add collections ([3f7a48e](https://github.com/kschweiger/verve-frontend/commit/3f7a48ee55fee6c0b6ed46b878bf1c4002d01f65))

### Bug Fixes

- add activity panel is 100% height ([1fa5729](https://github.com/kschweiger/verve-frontend/commit/1fa5729f2c99330be996e8895b6448f9fef26355))

<a name="0.10.1"></a>

## [0.10.1](https://github.com/kschweiger/verve-frontend/compare/0.10.0...0.10.1) (2026-06-19)

### Bug Fixes

- frontend assumed highlights to be returned with m for distances ([3b60cba](https://github.com/kschweiger/verve-frontend/commit/3b60cbacfa4e21514b23a736bdd5f513e01ba61c))

<a name="0.10.0"></a>

## [0.10.0](https://github.com/kschweiger/verve-frontend/compare/0.9.0...0.10.0) (2026-06-19)

### Features

- add trophy case  (#17) ([7c542f4](https://github.com/kschweiger/verve-frontend/commit/7c542f4c3f56850bd1e80738572788693ebcf4d1))

<a name="0.9.0"></a>

## [0.9.0](https://github.com/kschweiger/verve-frontend/compare/0.8.1...0.9.0) (2026-06-17)

### Features

- add password reset ([241eb32](https://github.com/kschweiger/verve-frontend/commit/241eb32809b8c2b7f1055c5033bbef6a36023231))
- Landing page overhaul (#16) ([5199dd4](https://github.com/kschweiger/verve-frontend/commit/5199dd418e7903c6a461dee8025fefe5550b1109))

### Code Refactoring

- **navbar:** heatmap is seperate item in statistics dropdown ([1f6b095](https://github.com/kschweiger/verve-frontend/commit/1f6b095896d4558977fb692a0d8957b401a8cde4))

<a name="0.8.1"></a>

## [0.8.1](https://github.com/kschweiger/verve-frontend/compare/0.8.0...0.8.1) (2026-06-02)

<a name="0.8.0"></a>

## [0.8.0](https://github.com/kschweiger/verve-frontend/compare/0.7.0...0.8.0) (2026-06-02)

### Features

- display activity meta data (#15) ([b23f675](https://github.com/kschweiger/verve-frontend/commit/b23f6759190bdb495f2011f0d17eae1dcb1d584c))

### Code Refactoring

- segment cuts can be added before/between/after existing cuts ([b2d1ebc](https://github.com/kschweiger/verve-frontend/commit/b2d1ebc30d8c3f60789bcea2fbec83c1d0b33240))

<a name="0.7.0"></a>

## [0.7.0](https://github.com/kschweiger/verve-frontend/compare/0.6.2...0.7.0) (2026-04-30)

### Features

- segment sets (#14) ([39733e7](https://github.com/kschweiger/verve-frontend/commit/39733e7ad8842a94f7a44742d9bcc06fb57bfdd2))

<a name="0.6.2"></a>

## [0.6.2](https://github.com/kschweiger/verve-frontend/compare/0.6.1...0.6.2) (2026-04-25)

### Bug Fixes

- **api:** use correct name for speed in track response ([44dbbe2](https://github.com/kschweiger/verve-frontend/commit/44dbbe226579cc358efa07f7ebebf9f01c337291))

<a name="0.6.1"></a>

## [0.6.1](https://github.com/kschweiger/verve-frontend/compare/0.6.0...0.6.1) (2026-04-07)

### Bug Fixes

- **location:** add missing attribute ([ec07328](https://github.com/kschweiger/verve-frontend/commit/ec073281a72f613fcdfe34743289d466f7b1864d))

<a name="0.6.0"></a>

## [0.6.0](https://github.com/kschweiger/verve-frontend/compare/0.5.0...0.6.0) (2026-04-07)

### Features

- add tag support ([703dbec](https://github.com/kschweiger/verve-frontend/commit/703dbecfc839f78af84fcbb69e8bb0c4c0e87fdc))
- Add fuzzy search to widget adding location to activities ([229d3c6](https://github.com/kschweiger/verve-frontend/commit/229d3c61e451561308f6f966296d453f28a16d6f))

### Code Refactoring

- tags can be selected by fuzzy searching ([0cdda49](https://github.com/kschweiger/verve-frontend/commit/0cdda490ca8e5b5caf195b90de2a75bb0e88dfd6))

<a name="0.5.0"></a>

## [0.5.0](https://github.com/kschweiger/verve-frontend/compare/0.4.1...0.5.0) (2026-03-03)

### Features

- add helpe view with faq ([5454fd5](https://github.com/kschweiger/verve-frontend/commit/5454fd5e1994fb9fa551fdc15c1a248a99dfeb26))

### Bug Fixes

- navbar works on mobile (#13) ([68da7e2](https://github.com/kschweiger/verve-frontend/commit/68da7e2aebabfd77c9980b148323effa208c922d))

### Code Refactoring

- Improve dashboard widget reloading on activity insertion (#7) ([7e11e80](https://github.com/kschweiger/verve-frontend/commit/7e11e80f122de6d73f94c5bee90696fd7c075cb1))

<a name="0.4.1"></a>

## [0.4.1](https://github.com/kschweiger/verve-frontend/compare/0.4.0...0.4.1) (2026-02-22)

### Bug Fixes

- **utils:** resolve type safety and indexing issues in category color helper ([13eb0f7](https://github.com/kschweiger/verve-frontend/commit/13eb0f7d33700bba0ee62998607ffc0b728c69a5))

<a name="0.4.0"></a>

## [0.4.0](https://github.com/kschweiger/verve-frontend/compare/0.3.0...0.4.0) (2026-02-22)

### Features

- 🎨 Add location filtering and color-coded markers (#10) ([8a38e98](https://github.com/kschweiger/verve-frontend/commit/8a38e984bc57603d3668cfa69340094f7d0ff784))
- 🏷️ Add location categorization with types and subtypes (#10) ([7e207e3](https://github.com/kschweiger/verve-frontend/commit/7e207e3c2faf4dce753cc5bcb453601a6e8ebb09))
- 📤 Add batch file upload with progress tracking (#12) ([85d58b0](https://github.com/kschweiger/verve-frontend/commit/85d58b0781d53e160841ef9a1a8a44da49277033))
- 🎯 Add location management to activity detail view ([3c10353](https://github.com/kschweiger/verve-frontend/commit/3c10353d51d44a1b3a8d65b2b00ea70542008740))
- ⏱️ Add distance and duration fields to activity editing (#9) ([37a7a90](https://github.com/kschweiger/verve-frontend/commit/37a7a90cd485835067650aa6b5a81ff81a983b67))

<a name="0.3.0"></a>

## [0.3.0](https://github.com/kschweiger/verve-frontend/compare/0.2.1...0.3.0) (2026-02-14)

### Code Refactoring

- Update all code according to new system prompt ([784e14a](https://github.com/kschweiger/verve-frontend/commit/784e14ad1e56bcc6b20fb41cf65b691d9e20ee32))
- User lucide-vue-next for icons ([b435161](https://github.com/kschweiger/verve-frontend/commit/b4351617b6a536463e7dd0b86d63cb269ff338a6))

<a name="0.2.1"></a>

## [0.2.1](https://github.com/kschweiger/verve-frontend/compare/0.2.0...0.2.1) (2026-01-26)

### Bug Fixes

- 🔗 Standardize URL construction to URLSearchParams ([93fe05f](https://github.com/kschweiger/verve-frontend/commit/93fe05fa89394a1029fd75eb9786c84c18ae4963))

<a name="0.2.0"></a>

## [0.2.0](https://github.com/kschweiger/verve-frontend/compare/0.1.0...0.2.0) (2026-01-24)

### Features

- 📍 Support nullable track data and JSON file uploads ([b92d566](https://github.com/kschweiger/verve-frontend/commit/b92d5661e998f0a5fd4cbc165eee8de2a1efe37d))

### Code Refactoring

- Adapt style of dashboard ([719f9a3](https://github.com/kschweiger/verve-frontend/commit/719f9a31f4a4c22d820b59764d5be2bbe1ea8a0c))
- Update style and layout ([308d8a0](https://github.com/kschweiger/verve-frontend/commit/308d8a041d1d873cea337fecd17a67fdc6b94da0))

<a name="0.1.0"></a>

## [0.1.0](https://github.com/kschweiger/verve-frontend/compare/58f3b6e5b4703ff92ffaac9c2458282e1980ae8c...0.1.0) (2026-01-02)

### Features

- ✨ Add heatmap activity visibility settings 🗺️ ([efd436e](https://github.com/kschweiger/verve-frontend/commit/efd436e5a682ca6e50979d88976a8236f4f1d161))
- ✨ Add calendar view with monthly activity statistics 📅 ([cf1a3ea](https://github.com/kschweiger/verve-frontend/commit/cf1a3ea7a00647ecd1f61d6ef18af94300cb126d))
- 📊 Add combined metrics chart with multi-axis visualization ([0d0323e](https://github.com/kschweiger/verve-frontend/commit/0d0323eb4f4d02af9bde07654d8abcfaa7efe539))
- ⚡ Add quick activity logging widget with flexible distance modes ([7c3671f](https://github.com/kschweiger/verve-frontend/commit/7c3671fab50b352f0d5a4b1b47ce7d148805d8a7))
- 🗺️ Add locations feature with map view and activity matching ([cc3dfaf](https://github.com/kschweiger/verve-frontend/commit/cc3dfaf5c01b017dac4e33fa94be193cb05e276c))
- **ActivityDetailView:** add delete button ([89a8468](https://github.com/kschweiger/verve-frontend/commit/89a84683b02d1592e01ad07b6cd43ee88e739fc9))
- **ActivityDetailView:** Add image galery ([2d829c2](https://github.com/kschweiger/verve-frontend/commit/2d829c2e1e84532ad2ab98ba65566ac7d1e21dbb))
- ⚙️ add equipment sets management with activity defaults ([f0415ec](https://github.com/kschweiger/verve-frontend/commit/f0415ecc3ea495aa9bd0c8b8aadfda14c7d3f16b))
- ✨ add manual activity logging with swimming metadata support ([89a0cbb](https://github.com/kschweiger/verve-frontend/commit/89a0cbb98b631e69899dd1078c1359d43615ecc9))
- Add weekly goals ([49cc482](https://github.com/kschweiger/verve-frontend/commit/49cc482154a5b5b34387e3afe62890775914b465))
- Add goal view ([ff3cfa9](https://github.com/kschweiger/verve-frontend/commit/ff3cfa9bb91712de7e8d79843acfb99c218cbf04))
- Add goal store and add goal widget for dashboard ([ca75433](https://github.com/kschweiger/verve-frontend/commit/ca75433905fb0b8d4837d3117d0370f8d6bf8024))
- Add calendar widget for the dashboard ([4f98210](https://github.com/kschweiger/verve-frontend/commit/4f98210870f66113c3b218ed20eaedb2f2438b78))
- Add activity highlights ([5b0d683](https://github.com/kschweiger/verve-frontend/commit/5b0d683b69e5aee1b24a15cd89904aaa1929668d))
- Add EquipmentView and ActivityEquipment component for ActivityDetailView ([6b932e9](https://github.com/kschweiger/verve-frontend/commit/6b932e98439d2e57ef5f64f868450b1ff67544be))
- Add editing settings ([17dab4a](https://github.com/kschweiger/verve-frontend/commit/17dab4a5571465cdabbbcbce01161bf416f8a489))
- ✨ implement user settings management store and view ([38ae632](https://github.com/kschweiger/verve-frontend/commit/38ae6327c73650c9b25aea651204f1b9a6a61a38))
- Added weekly summary widget to dashboard ([58b409f](https://github.com/kschweiger/verve-frontend/commit/58b409f6931566a4ffacb5c8d885aa6a02f4a5d9))
- Add view for modifying activity values ([0818fde](https://github.com/kschweiger/verve-frontend/commit/0818fde99804a49c86a7761d97fac8fcfcefce6c))
- Add yearly summary widget to dashboard ([6e4d7b2](https://github.com/kschweiger/verve-frontend/commit/6e4d7b286065be3b0ca977e6d89ec0f2bea19a6a))
- Add heatmap view ([dba80bc](https://github.com/kschweiger/verve-frontend/commit/dba80bcc3f2a3e4988404ed6634749ceb4a5e3d5))
- **ActivityDetailView:** Add interaction between map and chart on hovering over one ([eeb3f1d](https://github.com/kschweiger/verve-frontend/commit/eeb3f1d6b31c4b670949bc3c1fb123312814d4e9))
- Implement activity detail view with map and elevation profile ([54d0881](https://github.com/kschweiger/verve-frontend/commit/54d0881e68416b9adc75394002c2bf73828746d0))
- Add list activity view ([d65d3c1](https://github.com/kschweiger/verve-frontend/commit/d65d3c1640d8972ab5dd34e9602405c45ce77a6b))
- Add track upload widget to dashboard ([9ca9ee4](https://github.com/kschweiger/verve-frontend/commit/9ca9ee4f14632c6b3663ff6e80278643df3005ae))
- Add widget for dashboard showing the last activities ([79133f9](https://github.com/kschweiger/verve-frontend/commit/79133f9ecd5b9adcde42d00fe28150b594bd7241))
- Add top-level layout for views after login ([a0dab15](https://github.com/kschweiger/verve-frontend/commit/a0dab15b8e5ce752d1647569b969d5f5ae04cf5a))

### Bug Fixes

- 🐛 Resolve TypeScript type safety issues across components ([09091bb](https://github.com/kschweiger/verve-frontend/commit/09091bb9ec689d81d0a74a39d18989f036c1e077))
- 🐛 Correct heatmap exclusion pairs saved to database ([f30b051](https://github.com/kschweiger/verve-frontend/commit/f30b05168d4fa7d4d6b53fd2ebb7b1df9d0dc1c5))
- **ConfirmDeleteModal:** Fix scroll issue ([523fc50](https://github.com/kschweiger/verve-frontend/commit/523fc50c94f26d1884fba6d9a4c9b7fba172ce98))
- Add env.d.ts ([1f7d81d](https://github.com/kschweiger/verve-frontend/commit/1f7d81da1e25cd7f1d5dc65ebdb733f28d6ec850))
- **settings:** import and use router instead of this ([4db1e2d](https://github.com/kschweiger/verve-frontend/commit/4db1e2d8ad02817746f614b020dab436fc43d6bd))
- **ActivityDetailView:** Equipment container is shown again ([1484480](https://github.com/kschweiger/verve-frontend/commit/1484480dc52e0a010e81dc8d7c733145093328ab))
- **HeatmapView:** Resolve issue with loading heatmap without data ([5f12096](https://github.com/kschweiger/verve-frontend/commit/5f120967d5a20a33a6d08b7dd7e1a585cf6656d4))
- Elevation values can be null ([1e1c09b](https://github.com/kschweiger/verve-frontend/commit/1e1c09be34a37a9f8e4c594a834033b67214596a))

### Code Refactoring

- ♻️ extract activity type icons into separate components 🎯 ([4e03e72](https://github.com/kschweiger/verve-frontend/commit/4e03e723bc5587766f1aba429b107e11c0c561a6))
- **GoalCreateForm:** Make some fields required and improve placeholder styling ([7dcdc72](https://github.com/kschweiger/verve-frontend/commit/7dcdc72fe830f7ce78617e6eff12641b233b9bee))
- **GoalView:** Equipment constraints can be expanded ([585a9f2](https://github.com/kschweiger/verve-frontend/commit/585a9f2eeb03ffb8801cd7bf620659120d074fed))
- **equipment:** Add equipment types ([9256c74](https://github.com/kschweiger/verve-frontend/commit/9256c74d489329f6b127160d176f67525c6d5632))
- **equipment:** Adapt fetching code to backend changes ([6c875bb](https://github.com/kschweiger/verve-frontend/commit/6c875bb7d411e7d11c228d0f7a79adbf70032a6a))
- Use activity name in recent activity, activity list and activity detail view ([ae66a24](https://github.com/kschweiger/verve-frontend/commit/ae66a245c0fdaa65b28128c25e232f712f1bece5))
- **LastActivityWidget:** Display activity type as title ([53d8a28](https://github.com/kschweiger/verve-frontend/commit/53d8a28cd408f9178b5ee70afc019863f158c729))
- Save usernames in state ([85286ab](https://github.com/kschweiger/verve-frontend/commit/85286ab16e45eb00c2ef90bfbe92a10e0a94ba56))
