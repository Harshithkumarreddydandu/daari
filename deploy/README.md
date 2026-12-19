# Daari private friend-test service

This prepares the existing encrypted safety backend and expiring journey links for one private server. Nothing has been deployed or connected to a messaging provider. Destination GPS alerts, saved places/history, local contacts and manual SMS/share do not require this server. Use a small consenting test group before wider distribution.

## Deploy after buying hosting and a domain

1. Get a Linux server with Docker Compose, point your domain's DNS to it, and allow inbound TCP 80/443. Keep SSH access private. Run one app container for this encrypted data volume.
2. Copy the project onto it, excluding `.env`, dependencies, APKs and private data. From the project root run `node scripts/setup-service.mjs https://YOUR-DOMAIN`. This creates a private `.env` with random encryption/enrollment keys and leaves messaging disabled. Existing configuration is never overwritten.
3. Back up `.env` securely and separately from the encrypted data. Do not share the encryption key or gateway credentials. Losing the key loses access to encrypted records.
4. Run `docker compose --env-file .env -f deploy/compose.yaml up -d --build`. Caddy obtains TLS certificates; the app port is not publicly published. A named Docker volume retains encrypted data across container rebuilds. Do not run `down -v` unless intentionally deleting server data.
5. Check `https://YOUR-DOMAIN/api/health` and `/api/safety/capabilities`. Storage, enrollment and liveSharing should be true; contactAlerts stays false until the gateway exists. Health means the process is up, not that SMS delivery works.
6. In the APK open **SOS → Connected alert services**, save `https://YOUR-DOMAIN`, check connection, then enter the private enrollment code from `.env`. Share that code only with your test group, outside a public APK/link. Each device enrolls separately. Sessions expire after 30 days.
7. Start a journey and open **Trip details & sharing → Start live sharing**. Confirm consent and open the resulting link on another device. Verify fresh timestamps, revocation, expiration and the offline fallback.

## Enable automatic contact messages

Obtain an authorized SMS provider account with sufficient balance and a permitted sender for your recipients' countries. The existing backend expects a gateway with OTP verification, durable idempotency and signed delivery callbacks; a raw provider API URL cannot be substituted. The complete HTTP contract is in [EMERGENCY-SAFETY.md](../docs/EMERGENCY-SAFETY.md#contact-gateway-contract). Provider credentials and any provider-specific adapter remain required before this becomes a working SMS service.

Configure privately in `.env`: `SAFETY_GATEWAY_URL`, `SAFETY_GATEWAY_TOKEN`, `SAFETY_WEBHOOK_SECRET` and `SAFETY_GATEWAY_ENABLED=true`. The gateway must support the documented `verification/start`, `verification/check` and `messages` endpoints and preserve the same idempotency result for at least 24 hours. Forward authenticated, signed delivery events to `/api/safety/webhook`. Restart the app container after changing environment variables.

In the app explicitly upload contacts/profile, verify a consenting test contact by OTP, then enable automatic trusted-contact alerts. Use a provider sandbox first. Test a cancelled SOS, one activated SOS, delivery status and resolution with that consenting contact. Confirm exactly one provider submission per message ID despite retries. An accepted request is not proof of delivery or acknowledgement. Do not test with emergency numbers.

Automatic police/hospital/ambulance dispatch and vehicle airbag detection are not connected. Phone accident detection is experimental and foreground only. Server setup cannot make a powered-off phone track location or make unvalidated physical-device alert behavior reliable.

## Operating and checking

Use `docker compose --env-file .env -f deploy/compose.yaml logs --tail=100 app` for errors. Back up the `safety_data` volume and keep the encryption key separately. Keep Docker images and the host patched; monitor provider spend, failed jobs and disk space. This single-process private deployment is not a public account/registration platform. A shared proxy IP rate limit applies across the friend group.

Docker configuration must be validated on the target host. Physical-device background sound/GPS and actual gateway delivery remain separate test gates.
# Local deployment acceptance

Run `npm run test:container` from the repository root with Docker running. It builds the deployment image and checks local startup, public pages, non-root execution, private-volume writes and restart persistence, plus graceful shutdown. It uses a new synthetic container and volume, removes both after the run, and sends no email or provider requests. CI runs the same check. Passing this check does not configure or certify a live hosted service.

