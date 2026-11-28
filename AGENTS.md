This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building

This project builds natively on the developer's machine with Xcode and Gradle (`npm run ios`, `npm run android`). It does not use EAS Build, EAS Submit or EAS Update. Do not add `eas.json` or `expo-updates`.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, rebuild the app: `npm run ios` or `npm run android`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## This project: the Embarko mobile app

The Embarko user panel as an Expo app. The plan is the build guide
(https://claude.ai/artifact/YTveCcv9hSbzxPeNqzbCHS); the web panel it mirrors is
the sibling repo `../hostnsoft` (`app/app`, `app/components/console`, `app/lib`).

Rules:

1. **Build one module at a time, as the guide says.** Do not add anything the guide does not name. If something needs to change, say so after the module instead of deciding alone.
2. **The app shows, the API computes.** No heavy processing on the phone: no adding up or grouping raw rows, no fetching a full list to sort or count it, no runtime schema checks of API responses.
3. **Call `hostnsoft-api` directly** (`env.apiUrl`) with the `proxy_auth_token` header. Never call the website's `/api/*` routes.
4. **Screens never call `fetch`.** Screens → feature hooks → `src/core/api`. ESLint enforces it in `src/app` and `src/features`.
5. **Product language** comes from `../hostnsoft/CLAUDE.md` §12: Live · Open app · Put something online · Deploy · Update · Needs attention · Fix with your AI · Member · Members · Can use · Can edit · Private · Public. Never show tokens, URLs or headers in normal screens.
6. **No pay button and no payment link** anywhere in the app.
7. **Colours** come from `src/global.css`, which copies `../hostnsoft/app/base.css`. Use the named classes (`bg-background`, `text-muted-foreground`); never a hex value in a screen.
8. Read `EXPO_PUBLIC_*` values only in `src/core/config/env.ts`.
9. Use `npx expo install` to add a package. Update the progress table in `README.md` when a module is built.

Commands: `npm run typecheck`, `npm run lint`, `npm test`, `npm run doctor`.
