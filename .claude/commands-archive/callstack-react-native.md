---
name: react-native-best-practices
description: Provides React Native performance optimization guidelines for FPS, TTI, bundle size, memory leaks, re-renders, and animations. Applies to tasks involving Hermes optimization, JS thread blocking, bridge overhead, FlashList, native modules, or debugging jank and frame drops.
license: MIT
metadata:
  author: Callstack
  tags: react-native, expo, performance, optimization, profiling
---

# React Native Best Practices

## Overview

Performance optimization guide for React Native applications, covering JavaScript/React, Native (iOS/Android), and bundling optimizations. Based on Callstack's "Ultimate Guide to React Native Optimization".

## Skill Format

Each reference file follows a hybrid format for fast lookup and deep understanding:

- **Quick Pattern**: Incorrect/Correct code snippets for immediate pattern matching
- **Quick Command**: Shell commands for process/measurement skills
- **Quick Config**: Configuration snippets for setup-focused skills
- **Quick Reference**: Summary tables for conceptual skills
- **Deep Dive**: Full context with When to Use, Prerequisites, Step-by-Step, Common Pitfalls

**Impact ratings**: CRITICAL (fix immediately), HIGH (significant improvement), MEDIUM (worthwhile optimization)

## When to Apply

Reference these guidelines when:
- Debugging slow/janky UI or animations
- Investigating memory leaks (JS or native)
- Optimizing app startup time (TTI)
- Reducing bundle or app size
- Writing native modules (Turbo Modules)
- Profiling React Native performance
- Reviewing React Native code for performance

## Priority-Ordered Guidelines

| Priority | Category | Impact | Prefix |
|----------|----------|--------|--------|
| 1 | FPS & Re-renders | CRITICAL | `js-*` |
| 2 | Bundle Size | CRITICAL | `bundle-*` |
| 3 | TTI Optimization | HIGH | `native-*`, `bundle-*` |
| 4 | Native Performance | HIGH | `native-*` |
| 5 | Memory Management | MEDIUM-HIGH | `js-*`, `native-*` |
| 6 | Animations | MEDIUM | `js-*` |

## Quick Reference

### Optimization Workflow

Follow this cycle for any performance issue: **Measure → Optimize → Re-measure → Validate**

1. **Measure**: Capture baseline metrics (FPS, TTI, bundle size) before changes
2. **Optimize**: Apply the targeted fix from the relevant reference
3. **Re-measure**: Run the same measurement to get updated metrics
4. **Validate**: Confirm improvement (e.g., FPS 45→60, TTI 3.2s→1.8s, bundle 2.1MB→1.6MB)

If metrics did not improve, revert and try the next suggested fix.

### Critical: FPS & Re-renders

**Profile first:**
```bash
# Open React Native DevTools
# Press 'j' in Metro, or shake device → "Open DevTools"
```

**Common fixes:**
- Replace ScrollView with FlatList/FlashList for lists
- Use React Compiler for automatic memoization
- Use atomic state (Jotai/Zustand) to reduce re-renders
- Use `useDeferredValue` for expensive computations

### Critical: Bundle Size

**Analyze bundle:**
```bash
npx react-native bundle \
  --entry-file index.js \
  --bundle-output output.js \
  --platform ios \
  --sourcemap-output output.js.map \
  --dev false --minify true

npx source-map-explorer output.js --no-border-checks
```

**Verify improvement after optimization:**
```bash
# Record baseline size before changes
ls -lh output.js  # e.g., Before: 2.1 MB

# After applying fixes, re-bundle and compare
npx react-native bundle --entry-file index.js --bundle-output output.js \
  --platform ios --dev false --minify true
ls -lh output.js  # e.g., After: 1.6 MB  (24% reduction)
```

**Common fixes:**
- Avoid barrel imports (import directly from source)
- Remove unnecessary Intl polyfills (Hermes has native support)
- Enable tree shaking (Expo SDK 52+ or Re.Pack)
- Enable R8 for Android native code shrinking

### High: TTI Optimization

**Measure TTI:**
- Use `react-native-performance` for markers
- Only measure cold starts (exclude warm/hot/prewarm)

**Common fixes:**
- Disable JS bundle compression on Android (enables Hermes mmap)
- Use native navigation (react-native-screens)
- Preload commonly-used expensive screens before navigating to them

### High: Native Performance

**Profile native:**
- iOS: Xcode Instruments → Time Profiler
- Android: Android Studio → CPU Profiler

**Common fixes:**
- Use background threads for heavy native work
- Prefer async over sync Turbo Module methods
- Use C++ for cross-platform performance-critical code

## JavaScript/React Reference (`js-*`)

| Area | Impact | Description |
|------|--------|-------------|
| Lists (FlatList/FlashList) | CRITICAL | Replace ScrollView with virtualized lists |
| React Profiling | MEDIUM | React DevTools profiling |
| FPS Measurement | HIGH | FPS monitoring and measurement |
| Memory Leaks | MEDIUM | JS memory leak hunting |
| Atomic State (Jotai/Zustand) | HIGH | Reduce re-renders with atomic state |
| Concurrent React | HIGH | `useDeferredValue`, `useTransition` |
| React Compiler | HIGH | Automatic memoization |
| Reanimated Animations | MEDIUM | Reanimated worklets |
| Uncontrolled Components | HIGH | TextInput optimization |

## Native Reference (`native-*`)

| Area | Impact | Description |
|------|--------|-------------|
| Turbo Modules | HIGH | Building fast native modules |
| Native SDKs over Polyfills | HIGH | Native vs JS libraries |
| TTI Measurement | HIGH | TTI measurement setup |
| Threading Model | HIGH | Turbo Module threads |
| Profiling | MEDIUM | Xcode/Android Studio profiling |
| Platform Setup | MEDIUM | iOS/Android tooling guide |
| View Flattening | MEDIUM | View hierarchy debugging |
| Memory Patterns | MEDIUM | C++/Swift/Kotlin memory |
| Memory Leaks (Native) | MEDIUM | Native memory leak hunting |
| Android 16KB Alignment | CRITICAL | Third-party library alignment for Google Play |

## Bundling Reference (`bundle-*`)

| Area | Impact | Description |
|------|--------|-------------|
| Barrel Exports | CRITICAL | Avoid barrel imports |
| Bundle Analysis (JS) | CRITICAL | JS bundle visualization |
| Tree Shaking | HIGH | Dead code elimination |
| App Size Analysis | HIGH | App size analysis |
| R8 Android | HIGH | Android code shrinking |
| Hermes mmap | HIGH | Disable bundle compression |
| Native Assets | HIGH | Asset catalog setup |
| Library Size | MEDIUM | Evaluate dependencies |
| Code Splitting | MEDIUM | Re.Pack code splitting |

## Problem → Skill Mapping

| Problem | Start With |
|---------|------------|
| App feels slow/janky | Measure FPS → Profile React |
| Too many re-renders | Profile React → React Compiler |
| Slow startup (TTI) | Measure TTI → Analyze JS bundle |
| Large app size | Analyze app size → R8 Android |
| Memory growing | JS memory leaks or Native memory leaks |
| Animation drops frames | Reanimated worklets |
| List scroll jank | FlatList/FlashList migration |
| TextInput lag | Uncontrolled components |
| Native module slow | Turbo Modules → Threading model |
| Native library alignment issue | Android 16KB alignment |

## Attribution

Based on "The Ultimate Guide to React Native Optimization" by Callstack.
Source: https://github.com/callstackincubator/agent-skills
