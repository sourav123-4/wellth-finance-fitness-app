# Wellth (Daily Hisab) privacy policy

_Last updated: 25 December 2026_

Wellth is a money diary (Daily Hisab) and a fitness tracker (TitanFit) in one app. This policy explains what the app stores, what leaves your phone, and the choices you have.

**Contact:** [developer name], [contact email]

## The short version

- Your records stay on your phone unless you sign in to turn on cloud backup.
- We do not sell your data, show ads, or share your data for advertising.
- Some optional features send what you give them (a meal photo, a question, a voice note) to an AI service to get an answer.

## What the app stores on your phone

- **Money records** you enter: entries, budgets, salary, loans, Udhar (debts), investments, credit cards, goals and recurring bills.
- **Fitness records** you enter: profile (age, height, weight, goal), workouts, meals, water and weight.
- **Settings**, such as theme, currency and reminders.
- **App lock**: your PIN is kept on your phone only, as a one-way hash (the PIN itself is never stored or uploaded). Fingerprint or face unlock is handled by Android; the app never sees your biometric data.

You can remove all of this by clearing the app's storage or uninstalling the app.

## What leaves your phone, and why

| What | When | Sent to | Why |
|---|---|---|---|
| Name, email and Google account ID | Only if you sign in with Google | Google Firebase Authentication | To sign you in |
| Money records and category budgets | Only while you are signed in | Google Cloud Firestore, in an area only your account can read | Cloud backup and syncing between your phones |
| Meal photos or food descriptions | When you use Scan food or Type food | Google Gemini (through our server, or directly with your own AI key) | To estimate calories and nutrients |
| Questions to the coach, with a short summary of your fitness profile and today's food and water | When you use TitanAI coach | Google Gemini, or Groq as a backup | To answer your question |
| Voice recordings | When you use a voice entry or voice workout log | Groq speech-to-text (through our server) | To turn speech into text |
| Product barcodes or names | When you look up a packaged food | Open Food Facts | To find its nutrition label |
| Crash reports (device model, Android version, app version, what the app was doing) | When the app crashes | Google Firebase Crashlytics | To find and fix bugs |

Our server is a small relay that passes requests to the AI services and checks that you are signed in. It does not store what you send.

The AI services handle data under their own terms: [Google Gemini API terms](https://ai.google.dev/gemini-api/terms) and [Groq privacy policy](https://groq.com/privacy-policy/).

## Bank and UPI alerts (optional)

If you turn on **Bank alerts** and allow notification access, the app reads new notifications from bank and UPI apps to suggest entries (for example "₹149 paid to a café"). This happens on your phone only: alert text is not uploaded, and nothing is added until you tap Add. One-time passwords are ignored. You can turn this off at any time in Android Settings → Notifications → Device & app notifications.

## Permissions

- **Camera**: scan UPI QR codes and photograph meals.
- **Microphone**: voice entries and voice workout logs.
- **Notifications**: reminders for EMIs, card bills, SIPs and Udhar.
- **Biometrics**: unlock the app with your fingerprint or face.
- **Notification access** (optional, see above): bank and UPI alerts.

## Backups you make

**Automatic backup file** and **Export** save files to a folder you choose. You can protect backups with a backup password. Those files are yours; the app does not upload them.

## Children

Wellth is not meant for children under 13 and does not knowingly collect their data.

## Deleting your data

- **On your phone:** uninstall the app, or clear its storage in Android Settings.
- **Cloud backup:** [describe how to delete the account and cloud data, e.g. "Settings → Account → Delete account", or email [contact email] from the account's address and we will delete it within 30 days].

## Changes

If this policy changes, the new version will be posted at this address with a new date.
