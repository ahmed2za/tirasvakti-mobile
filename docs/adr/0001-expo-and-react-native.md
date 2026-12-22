# 1. The app is built with Expo and React Native

Status: accepted

## Context

The owner of the shop wants the day book on their phone. The website is React and TypeScript, written by one person, and the app is written by the same person. The phone in hand is an Android; there is no Mac to build for iOS. The app needs secure storage for the session token, custom fonts, and later push notifications.

## Decision

The app uses Expo (SDK 58) with React Native and TypeScript in strict mode. During development it runs in Expo Go on the Android emulator. Secure storage, fonts and notifications come from Expo's own modules, so no native code is written by hand.

## Consequences

Most of what was learned on the website carries over: components, hooks, a pure reducer with tests, typed translation files. Tests run in Jest with React Native Testing Library and need no emulator. The cost is following Expo's release cycle, since an SDK upgrade moves React Native with it. iOS should work from the same code but cannot be tested here.
