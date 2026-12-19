# Daari store release working pack

Prepared December 19, 2026. Draft only; no store upload or approval is implied.

## Listing copy

Name: Daari

Short description: Choose your destination and get a location-based arrival alert.

Full description:

Daari helps you prepare for your stop. Search for a destination or choose a point on the map, confirm the location, select your alert distance, test notifications, and start your journey.

Save destinations for later, review local journey history, and open directions in another app. Optional account features provide manual saved-place backup and restore when the cloud service is available.

Trusted-contact tools help you prepare a call, SMS or shared message. You decide when to send through your phone's apps. These tools do not guarantee delivery or dispatch emergency services.

Location tracking requires permission and runs during an active journey. Destination distance is measured in a straight line. Map and address search require a connection. Notification sound depends on phone permissions, volume, Focus/Silent settings and battery restrictions. Force-closing or restarting your phone can interrupt tracking. Test your setup before travel.

Do not advertise experimental accident monitoring, automatic dispatch, guaranteed wake-up, live bus schedules or unverified service availability. Review this copy against the exact signed build before submission.

## Screenshots to capture from the final signed build

1. Journey destination selection, with no personal location or account identity visible.
2. Map pin confirmation and alert distance.
3. Notification test and permission explanation.
4. Saved destinations and history using clearly synthetic examples.
5. Settings and account backup, only after live service acceptance.

Capture Android and iPhone separately. Existing browser images and simulator artifacts do not demonstrate the final signed release.

## Physical acceptance record

For each run record device model, OS, app/build identifier, permission state, timestamp, expected behavior, observed result and evidence path. All rows below are pending on both platforms.

| Scenario | Android | iPhone |
| --- | --- | --- |
| Search, map pin, accurate current location | Pending | Pending |
| Notification test, sound, vibration and stop | Pending | Pending |
| Active journey in background and screen locked | Pending | Pending |
| Entry into arrival zone, duplicate prevention, missed/false alerts | Pending | Pending |
| Poor/stale GPS, tunnel and network loss/recovery | Pending | Pending |
| Denied location/notification permission and later recovery | Pending | Pending |
| Battery saver, DND / Silent / Focus | Pending | Pending |
| Force-close/reboot and honest tracking state on reopen | Pending | Pending |
| Trusted-contact call/SMS/share with a consenting test contact | Pending | Pending |
| Account signup, recovery, sign-out, deletion | Pending | Pending |
| Same account backup/restore on a second device | Pending | Pending |
| Large text, screen reader, keyboard and small-screen layout | Pending | Pending |

Never place emergency test calls. Use a consenting ordinary test contact for handoff checks.

## Values and external steps still needed

- Email sender/provider setup, verified delivery, and numeric signup/login/recovery templates.
- Hosted API with server-only Supabase credentials, restart/backup/deletion acceptance, monitoring and a real support contact.
- Licensed production map/search configuration and reviewed published privacy, retention, support and deletion resources.
- Live AI evaluation with a restricted server key and billing limits before enabling AI.
- Store-owner identities, production signing, final AAB/IPA, physical tests, internal testing and store review.
- Complete privacy/data declarations from the final build and configured providers. This draft does not preselect answers or certify compliance.

See [live account setup](LIVE-ACCOUNT-SETUP.md), [release gates](RELEASE-CHECKLIST.md) and [AI/cloud setup](AI-CLOUD-RELEASE.md).
