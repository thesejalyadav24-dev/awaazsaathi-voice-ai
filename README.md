# AwaazSaathi Vyapar

A voice-first daily sales and expense notebook for small shopkeepers and vendors.

## The one core flow

1. A shopkeeper taps the microphone.
2. They say a sale or expense (Hindi or Indian English).
3. The browser transcribes the speech.
4. The app saves the amount and updates today's sales, expenses and balance.

Examples:
- "Aaj 500 rupaye ki sale hui"
- "200 rupaye ka kharcha"
- "sale 500"
- "expense 200"

## Run with Docker Compose

Prerequisite: Docker Desktop.

```bash
docker compose up --build
```

Open http://localhost:8000

Stop with:

```bash
docker compose down
```

Data is stored in the named Docker volume `awaazsaathi_data`.

## No API keys required

The prototype uses the browser's Web Speech API for speech recognition. It is designed for Google Chrome. Browser speech recognition support and language accuracy vary by browser, device, network and accent. The text-entry field is included as a fallback and for testing.

## API

- `GET /api/health`
- `GET /api/transactions`
- `POST /api/transactions` with `{ "kind": "sale", "amount": 500, "note": "..." }`
- `GET /api/summary`

## Current prototype limits

This is a hackathon prototype, not accounting or tax software. It supports a narrow sale/expense command flow. Review entries before relying on them for business decisions. Speech recognition may send audio to the browser provider's speech service; do not speak private customer or financial details during demos.

## Suggested next improvements

- Confirm parsed amount and transaction type before saving.
- Add undo/delete for mistaken entries.
- Improve Hindi/Hinglish number and phrase parsing.
- Add daily summary by voice.
- Add tests and a short demo script.
