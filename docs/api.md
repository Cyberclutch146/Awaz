# The server

`services/api`: FastAPI and one SQLite file. The app works without it; what it adds is the live page, questions from the other side, and the calls to caregivers.

| Who | Path | What |
|---|---|---|
| Phone | `POST /v1/incidents` | Creates one. The phone makes the id and a secret key, so the link can be in the SMS before the server has answered. Sending it again is harmless |
| Phone, with its key | `POST /v1/incidents/{id}/events` | Answers, deliveries, a new position, the end. Each has a `ref`; the same one twice counts once |
| Anyone with the link | `GET /v1/incidents/{id}?after=&wait=` | The incident. With `wait` the server holds the question until something changes, 25 s at most |
| Anyone with the link | `POST .../questions`, `.../going`, `.../close` | |
| Dispatcher, with the key | `GET /v1/dispatch`, `POST /v1/dispatch/{id}/questions` | All incidents. Closed (404) when no key is set |
| Twilio, signed | `POST /v1/relay/{call}/script`, `/pressed`, `/ended` | |

## What it holds, and for how long

- The report, which has the health details only if the person said yes to sharing them, the conversation, and the caregivers' first names and numbers for the call.
- Everything is deleted 24 hours after the end, or after three days without any change. The link then says "expired".
- Links are 128 random bits. There is no list of them without the console's key.
- Logs hold no names, answers, numbers or links. There is no access log, because the link is in the address.

## Before real use

It is a prototype for one machine. It has no accounts, so anyone can create an incident; it limits each address to 240 requests a minute. It needs https in front of it, a disk that is encrypted, and one shared console key replaced by real sign-in.
The map on the web pages asks OpenStreetMap for the picture tiles around the position, so that service can see roughly where.
