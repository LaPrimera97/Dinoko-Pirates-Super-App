# SuperApp

A white-label fan and community app. Dinoko Pirates FC is the demo client.

- Backend: FastAPI, Supabase, Alembic
- App: React Native with Expo SDK 57 (Android and web)

## Quick look

You need Git and Node.js 22 (LTS) or newer.

```bash
git clone https://github.com/LaPrimera97/Dinoko-Pirates-Super-App.git
cd Dinoko-Pirates-Super-App/mobile
npm install
npx expo start --web
```

This connects to the hosted demo server, so anything you sign up for or post is stored there. Please do not use real personal information. Admin access is not included.

To use a phone, run `npx expo start --lan` and scan the QR code with Expo Go on the same Wi-Fi. Push notifications and the custom chat gallery need a full build, not Expo Go.

## Run your own backend

You need Python 3.12 and your own Supabase project with a public storage bucket named `post-media`.

From the repository root on Windows PowerShell:

```powershell
py -3.12 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

On macOS or Linux:

```bash
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Fill in `.env`:

| Variable | Needed for |
| --- | --- |
| `DATABASE_URL` | Required. Use the Session Pooler connection string |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Required |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Event Assistant only |
| `PAYSTACK_SECRET_KEY` | Shop payments only |
| `PUBLIC_BASE_URL` | The public address of your backend |

Create the tables, create an admin and start the server:

```bash
python -m alembic upgrade head
python scripts/create_admin.py --email you@example.com --username yourname
python -m uvicorn app.main:app --reload --reload-dir app
```

The API docs are at http://localhost:8000/docs.

Then set `API_BASE_URL` in `mobile/src/api/client.ts` to your server. Use `http://localhost:8000` for web. For a phone, use your computer's network address and add `--host 0.0.0.0` to the server command.

## Tests

The tests do not need a Supabase project.

```bash
pip install -r requirements-dev.txt
python -m pytest -q
```
