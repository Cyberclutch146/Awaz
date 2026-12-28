# The server

`services/api`: FastAPI and one SQLite file. The app works without it; what it adds is the live page, questions from the other side, and calls and SMS to caregivers when the phone cannot.

| Who | Path | What |
|---|---|---|
| Phone, with the operator's code | `GET /v1/code` | 204 when a report with this code would be taken, 403 when not. The phone asks before it matters |
| Phone, with the operator's code | `POST /v1/incidents` | Creates one. Without a code that works: 403. `test` says that it comes from a test build. The phone makes the id and a secret key, so the link can be in the SMS before the server has answered. Sending it again is harmless |
| Phone, with its key | `POST /v1/incidents/{id}/events` | Answers, deliveries, a new position, the end. Each has a `ref`; the same one twice counts once |
| Phone, with its key | `GET /v1/incidents/{id}?after=&wait=` | News. Asking with the key also tells the others that the phone is there and has read everything up to `after` |
| Phone, with its key | `POST /v1/incidents/{id}/erase` | "Delete everything". Gone at once |
| Anyone with the link | `GET /v1/incidents/{id}?after=&wait=` | The incident. With `wait` the server holds the question until something changes, 25 s at most |
| Anyone with the link | `POST .../questions`, `.../going`, `.../close` | `going` takes a name and a `ref` that stays with one browser, so two helpers are two |
| Dispatcher | `POST /v1/dispatch/session`, `.../session/end` | Name and password for a session of 12 hours |
| Dispatcher, signed in | `GET /v1/dispatch`, `POST /v1/dispatch/{id}/take`, `/questions`, `/close` | All incidents. Closed (404) when there is no dispatcher and no key |
| Twilio, signed | `POST /v1/relay/{call}/script`, `/pressed`, `/ended` | |
| Whoever runs it | `GET /healthz`, `/readyz`, `/metrics` | |

## What it does by itself

- **Rings the contacts**, two rounds, until one presses 1. When the incident ends it hangs up the call that is going on, and whoever answers too late hears that it is over.
- **Writes to the contacts** whom the phone could not: when the phone says its SMS failed, or says nothing for 45 seconds. Without the medical card. They also get the end from the server.
- **Notices a quiet phone** after 75 seconds and says so on both pages, and notices when it is back.

## Codes

In production, or with `AWAZ_CODES=yes`, a report is taken only with a code that the operator made (`admin add-code NAME [--days N] [--per-day N]`). It has a name, may end on a day, and makes at most 10 reports in 24 hours unless told otherwise. `admin remove-code NAME` ends it at once; `admin codes` lists names and use, never the codes. It is kept only as a keyed hash. Reading, answering and ending a report that exists need no code. A phone without one still sends its own SMS and makes its own calls.

## Limits

240 requests a minute for each link, or for each address without a valid link. 12 questions a minute and 20 helpers for one incident. 6 calls and 6 SMS an hour to one number, 200 of each a day (`AWAZ_PER_NUMBER`, `AWAZ_PER_DAY`). 10 wrong passwords from one address in 15 minutes.

## What it holds, and for how long

- The report, which has the health details only if the person said yes to sharing them, the conversation, and the caregivers' first names and numbers.
- All of it is sealed on the disk (AES-GCM) with `AWAZ_DATA_KEY`. Links and call tokens are kept only as keyed hashes. Without that setting, as at home, a key file is made beside the database: enough to test, not to protect.
- Everything is deleted 24 hours after the end, after three days without any change, or when the person deletes it. The link then says "expired" for 30 days.
- Who among the dispatchers did what, for 90 days, without the words of any report. Passwords only as scrypt hashes.
- Links are 128 random bits. There is no list of them without signing in.
- Logs hold no names, answers, numbers or links. There is no access log, because the link is in the address.

## Not solved

Whoever has a code can still file a false report with it, until the operator withdraws it. Anyone with the link can see it, ask and close it: that is what the link is for. The map on the web pages asks the map service (OpenStreetMap unless set otherwise) for the picture tiles around the position, so that service can see roughly where. Putting it online: `docs/deploy.md`.
