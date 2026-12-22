# 3. The session is a Bearer token in secure storage

Status: accepted

## Context

The website signs in with an HttpOnly cookie. Cookies inside React Native's `fetch` behave differently on Android and iOS, and the app could not delete an HttpOnly cookie to sign out. tirasvakti's ADR 6 added `POST /api/admin/tokens`, which returns the session token in the body, and accepts `Authorization: Bearer` on every admin route.

## Decision

After sign-in the app stores the token with `expo-secure-store`, which keeps it in the Android Keystore (the Keychain on iOS). It is never written to AsyncStorage, logs or the screen. Every request sends it as a Bearer header and gives up after 10 seconds. A 401 with the code `unauthorized` means the session is gone: the token is deleted and the sign-in screen says so. A 401 with `invalid_credentials` only happens at sign-in and means a wrong password. Signing out asks the server to delete the session and deletes the token on the phone whether or not that request succeeds.

## Consequences

The server moves the expiry forward on use, so a phone opened every day stays signed in, and one left for seven days asks for the password again. A stolen phone that is unlocked stays signed in, and signing out on the website does not end the phone's session. Ending other sessions from the website is a known gap.
