# The Executive — Guest Arrival Guide

Static, mobile-friendly, print-to-PDF guest arrival dossier for **The Executive** (London W3), paired with a lightweight Cloudflare Worker for automatic **48-hour pre-check-in** lockbox unlocking via Airbnb's iCal feed.

## Automatic 48-Hour Lockbox Unlock

- The physical lockbox code and private Airbnb iCal URL are **never stored in this public repository** — they live as encrypted Cloudflare Worker secrets (`AIRBNB_ICAL_URL` and `LOCKBOX_CODE`) in `worker/index.js` (deployed at `https://the-executive-unlock.mavrommatis.workers.dev`).
- Guests open https://cynicalthought.github.io/airbnb/ and enter either their **Airbnb Confirmation Code** (e.g., `HMXXXXXXXX`) or the **last 4 digits of their phone number**.
- The Worker verifies the booking live against the Airbnb iCal calendar and only releases the lockbox code within **48 hours before check-in (16:00 Europe/London)** through **11:00 Europe/London on checkout day**.
- Direct `#code=LOCKBOX_CODE` hash links also continue to work as an instant host override.

## Instant Personalized PDF Download

PDF downloads are locked until a guest verifies their booking (or opens a `#code=...` override link). Once unlocked, clicking **Download PDF** immediately downloads a formatted 4-page A4 arrival dossier (`The-Executive-Arrival-Guide.pdf`) containing the verified lockbox code, Wi-Fi credentials, stay dates, photos, and clickable links—without opening a print dialog.
