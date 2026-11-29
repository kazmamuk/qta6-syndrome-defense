// Loads, once and OUTSIDE any assertion window, the modules that the app imports lazily (the screens behind `lazyScreen`, the sound content and
// KaTeX). The first load of such a chunk costs a module transform that is invisible on a warm developer machine but took more than the default
// 1 s `waitFor` / `findBy` timeout on a cold Windows CI runner, which made the first test needing each chunk fail intermittently ("expected
// undefined to be 'running'", "Unable to find role=button"). Warming them here makes the assertions wait only for application events.
import { CircuitLab, Codex, Credits, MissionScreen, Sandbox, SettingsScreen } from "../src/screens/lazy";

export const warmLazyModules = (): Promise<unknown> => Promise.all([
  MissionScreen.preload(), Codex.preload(), Sandbox.preload(), SettingsScreen.preload(), Credits.preload(), CircuitLab.preload(),
  import("../src/audio/sfx"), import("../src/audio/tracks"), import("../src/audio/voices"), import("../src/math/katex"),
]);
export const WARM_TIMEOUT_MS = 60_000; // generous: it bounds a hung import, it is not a delay that the tests rely on
