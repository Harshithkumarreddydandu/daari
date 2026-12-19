# Branded Daari authentication mail

Paste each HTML file into Supabase → Authentication → Email templates:

| File | Template | Suggested subject |
| --- | --- | --- |
| `confirm-signup.html` | Confirm sign up | Verify your Daari email |
| `email-code.html` | Magic link / OTP | Your Daari sign-in code |
| `reset-password.html` | Reset password | Reset your Daari password |

Keep `{{ .Token }}` unchanged. Enable **Confirm email**. Set Authentication URL configuration → Site URL to the real HTTPS Daari companion origin (without a trailing slash), which must serve `/icons/icon-192.png`, `/privacy` and `/support`. The server already serves those resources. The image needs public HTTPS access; some email clients initially block remote images, so the visible wordmark and alt text are also present.

Configure a verified custom SMTP sender, sender name **Daari**, and the sender domain's required SPF/DKIM/DMARC records. Never put SMTP credentials in the app. Provider setup and delivery tests are still required: these files alone do not configure Supabase or send email.

Test new sign-up, existing-user OTP, expired/wrong code, resend throttling, password recovery, and inbox/spam rendering on real mail accounts. Set code lifetime and password requirements in Supabase. The app accepts 6–10 digit codes and passwords with 10–128 characters including uppercase, lowercase and digits; enforce matching or stronger rules at the provider.

Official references: [email templates](https://supabase.com/docs/guides/auth/auth-email-templates), [password authentication](https://supabase.com/docs/guides/auth/passwords).
