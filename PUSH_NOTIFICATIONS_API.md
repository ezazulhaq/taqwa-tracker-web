# Background Prayer Push Notifications — Backend API Contract

The frontend uses Angular's `SwPush` service (`ngsw-worker.js`) to subscribe opted-in devices (guests and signed-in accounts) and keep prayer coordinates, timezone, and calculation mode synced.

To deliver notifications when the PWA is **closed or in the background**, implement the four endpoints and minute-level scheduler below on `https://api.thetaqwatracker.com`.

---

## 1. Environment Variables (Backend)

Generate a VAPID key pair once (e.g. `npx web-push generate-vapid-keys` or Python `py_vapid`):

```env
VAPID_PUBLIC_KEY=<base64url-public-key>
VAPID_PRIVATE_KEY=<base64url-private-key>
VAPID_SUBJECT=mailto:support@thetaqwatracker.com
```

---

## 2. Database Table (`push_subscriptions`)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | UUID / BIGSERIAL | Primary key |
| `endpoint` | TEXT (UNIQUE) | Push service endpoint URL |
| `p256dh` | TEXT | Client encryption public key |
| `auth` | TEXT | Client auth secret |
| `user_id` | UUID (NULLABLE) | Linked when `Authorization: Bearer <token>` is present |
| `latitude` | DOUBLE PRECISION | Rounded to 4 decimals |
| `longitude` | DOUBLE PRECISION | Rounded to 4 decimals |
| `timezone` | TEXT | IANA timezone (e.g., `America/Chicago`) |
| `is_hanafi` | BOOLEAN | `true` = MoonsightingCommittee / Hanafi / Shafaq Abyad |
| `prayers` | TEXT[] / JSONB | Default `["fajr", "dhuhr", "asr", "maghrib", "isha"]` |
| `enabled` | BOOLEAN | Default `true` |
| `last_sent_key` | TEXT (NULLABLE) | Deduplication guard e.g. `2026-12-26:maghrib` |
| `user_agent` | TEXT (NULLABLE) | Helpful for diagnostics |
| `updated_at` | TIMESTAMPTZ | Updated on each upsert |

---

## 3. REST Endpoints

> All endpoints should accept **both guests and authenticated users**. If an `Authorization: Bearer <token>` header is present, associate `user_id` with the subscription; do not return `401` for anonymous devices.

### `GET /push/vapid-public-key`
Returns the server's public VAPID key so the browser can create a `PushSubscription`.

```json
{
  "public_key": "<VAPID_PUBLIC_KEY>"
}
```

### `POST /push/subscriptions`
Upserts a device push subscription keyed by `endpoint`.

Request body:
```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/...",
  "keys": {
    "p256dh": "<base64url>",
    "auth": "<base64url>"
  },
  "latitude": 37.7749,
  "longitude": -122.4194,
  "timezone": "America/Los_Angeles",
  "is_hanafi": false,
  "prayers": ["fajr", "dhuhr", "asr", "maghrib", "isha"],
  "enabled": true,
  "user_agent": "Mozilla/5.0 ..."
}
```

Response (`200 OK` or `201 Created`):
```json
{ "ok": true }
```

### `DELETE /push/subscriptions`
Removes or disables a device subscription when the user turns Salah Alerts off.

Request body:
```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/..."
}
```

Response (`200 OK`):
```json
{ "ok": true }
```

### `POST /push/test`
Sends an immediate test push notification to the provided device endpoint.

Request body:
```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/..."
}
```

Response (`200 OK`):
```json
{
  "sent": true,
  "message": "Test push sent! It should arrive shortly."
}
```

---

## 4. Required Push Payload Format (Angular `ngsw-worker.js`)

Angular's built-in service worker displays notifications automatically when the decrypted JSON payload contains a top-level `notification` object. Including `data.onActionClick` lets `ngsw-worker.js` open or focus `/prayer-times` even when the PWA was completely closed.

```json
{
  "notification": {
    "title": "Maghrib Prayer Time",
    "body": "It is time for Maghrib prayer.",
    "icon": "/icons/icon-192x192.png",
    "badge": "/icons/icon-96x96.png",
    "tag": "prayer-maghrib-2026-12-26",
    "data": {
      "url": "/prayer-times",
      "onActionClick": {
        "default": {
          "operation": "navigateLastFocusedOrOpen",
          "url": "/prayer-times"
        }
      }
    }
  }
}
```

---

## 5. Scheduler Logic (Run Every Minute)

1. Load active rows where `enabled = true`.
2. For each subscription, compute today's prayer times for `(latitude, longitude, timezone)`:
   - `is_hanafi = true`: **MoonsightingCommittee**, **Madhab.Hanafi**, **Shafaq.Abyad**
   - `is_hanafi = false`: **MuslimWorldLeague**, **Madhab.Shafi**
3. For each prayer in `prayers` (`fajr`, `dhuhr`, `asr`, `maghrib`, `isha`):
   - If the prayer timestamp matches the current minute (e.g., `0 <= now - prayerTime < 60s`), compute `sentKey = "<YYYY-MM-DD>:<prayer>"`.
   - Skip if `last_sent_key === sentKey`.
   - Send encrypted Web Push payload above (`TTL: 300`, `urgency: "high"`).
   - On success, save `last_sent_key = sentKey`.
   - On `404 Not Found` or `410 Gone` from the push service, delete the expired row from `push_subscriptions`.
