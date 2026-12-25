# Play Console Data safety answers

Answers for Play Console → App content → Data safety, based on what the app does in version 1.2.0. Re-check them when a feature that sends data is added.

## Overview questions

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data collected by your app encrypted in transit? | Yes (HTTPS / TLS for Firebase, the AI relay, Gemini, Groq and Open Food Facts) |
| Do you provide a way for users to request that their data is deleted? | Yes, once account deletion is in place (see the release checklist) |

"Shared" in Play's sense means passed to a third party for that party's own use. Service providers working for us (Firebase, the AI services) count as collection, not sharing, so **Shared = No** for every row.

## Data types

| Data type | Collected | Optional? | Purpose | Notes |
|---|---|---|---|---|
| Personal info → Name | Yes | Optional (sign-in) | Account management | From Google sign-in |
| Personal info → Email address | Yes | Optional (sign-in) | Account management | From Google sign-in |
| Personal info → User IDs | Yes | Optional (sign-in) | Account management, App functionality | Firebase user ID |
| Financial info → Purchase history / Other financial info | Yes | Optional (cloud backup) | App functionality | Money entries, budgets, loans, cards, only when signed in |
| Health and fitness → Fitness info | Yes | Optional (AI features) | App functionality | Profile and today's food summary sent with coach questions; not stored by us |
| Photos and videos → Photos | Yes | Optional | App functionality | Meal photos sent for nutrition estimates; not stored by us |
| Audio → Voice or sound recordings | Yes | Optional | App functionality | Voice entries sent for speech-to-text; not stored by us |
| App activity → Other user-generated content | Yes | Optional | App functionality | Typed food descriptions and coach questions |
| App info and performance → Crash logs | Yes | Required | Analytics | Firebase Crashlytics |
| App info and performance → Diagnostics | Yes | Required | Analytics | Firebase Crashlytics (device and app version) |
| Device or other IDs | Yes | Required | Analytics | Crashlytics installation ID |

For the AI rows, answer "Is this data processed ephemerally?" with **Yes**.

## Not collected

Location, contacts, messages (SMS), calendar, web history, installed apps. Bank and UPI notification text is read **on the phone only** and is not collected.

## Notification access

Play has no declaration form for notification listeners, but its User Data policy asks for a prominent in-app disclosure before access is requested. The Bank alerts row in Settings explains what is read and that it stays on the phone before sending people to Android's notification access screen. Keep that wording if the screen changes.
