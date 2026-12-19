# Help and support implementation

December 19, 2026.

Every native main screen now ends with a Help & support card. It opens a styled help center with offline quick answers, the existing bilingual guide, device-permission access, issue-report preparation, support contacts, privacy and a separate SOS shortcut. The issue report includes only app version and OS, with blank reproduction steps; it opens the system share sheet and never submits automatically. Contact/link failures show actionable messages.

## Operator configuration

Set public build variables to real operator-owned contacts, then rebuild:

```dotenv
EXPO_PUBLIC_DAARI_SUPPORT_EMAIL=
EXPO_PUBLIC_DAARI_SUPPORT_PHONE=
EXPO_PUBLIC_DAARI_SUPPORT_URL=
EXPO_PUBLIC_DAARI_PRIVACY_URL=
```

Phone must be international format, beginning with `+` and containing 8–15 digits. Email and links are validated; web links require HTTPS without embedded credentials. Missing or invalid contacts are not turned into clickable links. No real operator number or email was available in the project, so none has been invented. A support phone is separate from emergency numbers.

The Node companion `/support` now also displays a call link when its real `DAARI_SUPPORT_PHONE` is configured. Its existing email uses `DAARI_SUPPORT_EMAIL`. Phone configuration is public by design. Configure the same contacts on the backend and native build. Changing server values alone does not modify an installed APK.

This does not staff a call center, establish support hours, deliver mail or provision a telephone line. The separately hosted Worker companion has a different runtime; local Node route changes do not imply its deployment.

## Verification and release limits

Native support-model tests cover missing contacts, malformed phones, email header/query injection, unsafe URL schemes/credentials and minimal report metadata. Backend tests cover public phone validation. Browser checks assert the support phone handoff link and text-safe operator display on desktop and mobile. These checks do not place calls or send messages.

The Node companion home page also links to support, privacy and the guide in its footer. Physical phone behavior, live sender/provider setup, hosting, production signing and store review remain release gates. Record current build results in [release progress](RELEASE-PROGRESS-2026-12-19.md).
