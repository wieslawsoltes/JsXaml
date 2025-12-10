# JsXaml Implementation Plan

## Guiding Principles
- Preserve Avalonia-like developer experience while targeting plain HTML/CSS/JS.
- Prefer compile-time lowering to reduce runtime overhead.
- Keep runtime modular so parts (binding, layout, animation) can be swapped or tree-shaken.
- Ship incrementally: each milestone yields a demonstrable feature slice.
- Implement everything in modern plain JavaScript (ES modules) with optional JSDoc for tooling; avoid TypeScript-only dependencies.

## Phase 0 — Repo Scaffolding (Day 0-1)
- Initialize monorepo structure: `packages/compiler`, `packages/runtime`, `packages/cli`, `packages/samples`, `packages/devtools`.
- Tooling: pnpm, eslint, prettier, vitest, playwright (e2e), changesets for versioning; rely on JSDoc for editor/IDE help and keep the build pipeline TypeScript-free.
- Continuous integration: lint, unit, build, sample smoke test on push.
- Dev server template using Vite for fast HMR of compiled outputs.

## Phase 1 — XAML Parsing and AST (Day 1-5)
- Implement XAML parser using fast XML library with namespace resolution and line/column tracking.
- AST schema covering elements, attributes, markup extensions, text nodes, namespace declarations, and comments.
- Validation: unknown namespaces, duplicate names, invalid markup extension syntax.
- Emit intermediate representation (IR) that carries type names, property references, and binding metadata.
- Unit tests for parser edge cases (content properties, attached properties, markup extensions nesting).

## Phase 2 — Type and Property Metadata (Day 4-8)
- Define runtime type registry describing controls, DPs, attached properties, events, and default templates.
- Implement DP metadata model matching Avalonia precedence flags (inherits, affects measure/arrange/render).
- Build compile-time resolver that maps AST nodes to known types/properties; emit diagnostics for misses.
- Generate metadata stubs for built-in controls (CoreControls library).

## Phase 3 — Code Generation Pipeline (Day 6-12)
- Lower IR to JavaScript component modules:
  - Generate `render()` functions producing virtual nodes and DP bindings.
  - Generate class skeletons for code-behind modules that export ES classes; composition/extension replaces partial-class semantics.
  - Emit template functions for control templates and data templates.
- Hook into esbuild/Vite plugin to transform `.xaml` to `.js` and feed bundler.
- Add source maps for diagnostics back to XAML lines.
- Tests: golden files comparing generated JS for known inputs.

## Phase 4 — Core Runtime (Day 10-16)
- Implement dependency property storage, value precedence, coercion, validation, and change notifications.
- Logical and visual tree classes with parenting, data context flow, and routed events.
- Basic reconciler: compare virtual nodes, patch DOM inside shadow roots, manage refs and event listeners.
- Resource dictionaries with lookup and inheritance; `StaticResource` and `DynamicResource` support.
- Unit tests for DP precedence, routed events bubbling/tunneling, resource lookup.

## Phase 5 — Layout Layer (Day 14-22) ✅ DONE
- ✅ Implement measure/arrange pipeline with cached desired size and invalidate hooks from DP metadata.
- ✅ Controls: `Panel`, `StackPanel`, `Grid`, `DockPanel`, `Canvas`, `Border`, `ScrollViewer`, `ViewBox`.
- ✅ Map layout to CSS (flex/grid/absolute) while respecting XAML sizing semantics (Auto, star, pixel).
- ✅ Provide attached properties for grid row/column, dock, canvas offsets.
- Performance tuning: batch read/write, avoid sync layout thrash (future optimization).
- Tests: layout snapshots via Playwright across key controls and sizing cases (future e2e tests).

## Phase 6 — Styling and Selectors (Day 20-26) ✅ DONE
- ✅ Implement style system with selectors (type, class, name, pseudo states, logical parent).
- ✅ Compile simple selectors to adopted CSS style sheets; runtime applier for complex triggers.
- ✅ Implicit/explicit styles, theme dictionaries, merged dictionaries.
- ✅ `DynamicResource` subscriptions to theme or host changes; CSS variable bridge for perf.
- ✅ Tests: selector resolution, theme swap performance, dynamic resource updates.

## Phase 7 — Data Binding and Commands (Day 24-30) ✅ DONE
- ✅ Binding engine using signals/observables; supports OneWay, TwoWay, OneTime, OneWayToSource.
- ✅ Binding sources: DataContext, RelativeSource, ElementName; converter pipeline and validation errors.
- ✅ ICommand-like interface with canExecute; integrate with Button and input controls.
- ✅ Batched binding updates per frame; diagnostics overlay for binding failures.
- ✅ Tests: binding propagation, two-way scenarios, converter and validation errors.

## Phase 8 — Templates and Items Controls (Day 28-35) ✅ DONE
- ✅ Control templates compilation and runtime instantiation with named parts and templated parent references.
- ✅ Data templates for items controls; template selectors.
- ✅ ItemsControl virtualization layer with item container recycling; observable collection integration.
- ✅ ContentPresenter handling and content property resolution.
- ✅ Tests: template application, visual state names available, virtualization correctness.

## Phase 9 — Animations and Visual States (Day 32-38) ✅ DONE
- ✅ Storyboard engine leveraging Web Animations API and CSS transitions where possible.
- ✅ VisualStateManager with groups, transitions, and state triggers; integrates with templates.
- ✅ Attached behaviors for animations on property change (e.g., transitions on DP updates).
- ✅ Tests: timeline sequencing, interruption behavior, visual state transitions.

## Phase 10 — Hosting, Routing, and Lazy Loading (Day 36-42) ✅ DONE
- ✅ Mount API: `jsxaml.mount` with hydration path for prerendered HTML.
- ✅ Static prerender pipeline for entry pages; emit data-id markers for hydration.
- ✅ Router with history integration and route-aware lazy loading of namespaces.
- ✅ Asset pipeline outputs: `app.js`, generated CSS sheets, optional `index.html` snapshots.
- ✅ Tests: hydration fidelity, route navigation, lazy-load boundaries.

## Phase 11 — Interop and Extensibility (Day 40-46) ✅ DONE
- ✅ Web Component adapter to wrap external custom elements as XAML controls.
- ✅ React/Vue adapter via proxy control hosting a child root.
- ✅ Attached behaviors system to hook DOM APIs (focus, resize observer, intersection observer).
- ✅ JS interop services for fetch/storage injected through service locator into data contexts.
- ✅ Tests: adapter mounting, behavior lifecycle, service injection.

## Phase 12 — Devtools and Diagnostics (Day 44-50) ✅ DONE
- ✅ Devtools overlay showing logical/visual tree, DP values, bindings, and layout passes.
- ✅ Profiler hooks to measure render and layout time; export to JSON for offline analysis.
- ✅ CLI `jsxaml doctor` to scan for common issues (missing namespaces, unbound resources).
- ✅ Tests: smoke coverage of devtools overlay and profiler output shape.

## Phase 13 — Documentation and Samples (Day 48-52) ✅ DONE
- ✅ Author guides: getting started, binding, layout, styling, templates, animations, interop, hosting.
- ✅ Samples: todo app, dashboard, theming demo, list virtualization demo, animation gallery.
- ✅ API reference generated from JSDoc annotations and runtime metadata.

## Phase 14 — Hardening and Release (Day 52-60)
- Performance passes: benchmark lists, layout thrash detection, memory leak audits.
- Accessibility: keyboard focus scopes, tab order, aria mapping, high-contrast themes.
- Security review: CSP tests, markup extension sandboxing validation.
- Release `v0.1`: publish npm packages, tag changelog, provide upgrade notes.

## Cross-Cutting Concerns
- Error handling: structured diagnostics with codes; surface during build and dev server.
- Backward compatibility: keep markup schema stable; support feature flags for new behaviors.
- Testing matrix: Chromium, Firefox, WebKit via Playwright; mobile viewport snapshots.
- Build reproducibility: lockfile, pinned compiler dependencies, deterministic codegen.
