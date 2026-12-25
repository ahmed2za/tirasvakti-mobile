# tirasvakti-mobile

The phone app for [tirasvakti](https://github.com/ahmed2za/tirasvakti), a booking site for a barber shop. The owner signs in once and has the day's appointments in their pocket: who is coming, when, for what, and a button to call them. From the phone the owner can cancel an appointment, write in a customer who walked in, or block time for a break. Barbers, services and working hours are still set up on the website, and there are no push notifications yet, so new bookings show up when the app is opened.

<p>
  <img src="docs/screenshots/sign-in.png" alt="Sign-in screen" width="240">
  <img src="docs/screenshots/day-book.png" alt="Day book with three entries and a break" width="240">
  <img src="docs/screenshots/entry.png" alt="An open entry with a call button and cancel" width="240">
  <img src="docs/screenshots/add.png" alt="The new entry form filled in for a walk-in customer" width="240">
  <img src="docs/screenshots/offline.png" alt="Today's book shown offline with the time it was last loaded" width="240">
</p>

The screen copies the paper notebook look of the website: start hours on a red margin, breaks in a dashed box, cancelled entries in their own list. Dates and times are shown in Istanbul time whatever zone the phone is set to. The app is in Turkish, or English if the phone is set to English.

When the connection drops, today's book stays on screen as it was last loaded, with the time of that load and a button to try again. Nothing can be added or cancelled until the server answers. Only today is kept, in the same encrypted storage as the sign-in token, and signing out erases it.

It is built with Expo and React Native in TypeScript, with no router and no data library. [docs/adr](docs/adr) explains that choice and how sign-in works.

## Running it

You need Node 24, the Android emulator from Android Studio, and a tirasvakti server. The easiest server is tirasvakti's own Docker setup with `DEMO=true` in its `.env`. That fills the database with two barbers, a week of bookings and a demo owner account, whose address and password are in tirasvakti's `backend/src/tirasvakti/demo.py`.

```sh
npm install
cp .env.example .env
npm run android
```

`.env` holds one value, the server address. The emulator reaches your computer at `10.0.2.2`; with tirasvakti's Docker setup the address is `http://10.0.2.2:8080`.

Nothing in the code is Android-only, so it should run on an iPhone too, but it has not been tried on one.

## Tests

```sh
npm test
npm run lint
npm run typecheck
```

The tests use a fake server and run with the clock set to New York time, so a date bug that only shows up outside Turkey fails here. CI runs all three and then builds the Android bundle with `expo export`.

The app talks to `/api/admin/*` with a Bearer token from `POST /api/admin/tokens`. The token is kept in the phone's secure storage and nowhere else. Signing out deletes the session on the server and the token on the phone, and the token is deleted even when the phone is offline.

## License

MIT
