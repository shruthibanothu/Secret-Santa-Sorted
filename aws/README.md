# Secret Santa, Sorted — AWS Lambda & DynamoDB Backend

This folder contains a production-ready **Node.js 22 + AWS SDK for JavaScript v3** backend for **Secret Santa, Sorted**, designed to plug into the existing React frontend via `src/services/exchangeApi.ts`.

The frontend stays in **local demo mode** automatically whenever `VITE_API_BASE_URL` is empty.

---

## Architecture

- **Amazon API Gateway (HTTP API)** — Routes HTTPS requests and enforces CORS against `ALLOWED_ORIGINS`.
- **AWS Lambda (`nodejs22.x`, ARM64)** — Handles input validation, participant-specific token auth, host-only authorization, and server-side Secret Santa matching.
- **Amazon DynamoDB (single-table, `PAY_PER_REQUEST`, encrypted at rest + PITR)**:

| Entity | PK | SK | Notes |
| --- | --- | --- | --- |
| Event metadata | `EXCHANGE#{code}` | `META` | Event settings and `drawCompletedAt` |
| Participant + wishlist | `EXCHANGE#{code}` | `MEMBER#{userId}` | Profile, `isHost`, `wishlist`, and SHA-256 `accessTokenHash` |
| Exclusion rule | `EXCHANGE#{code}` | `EXCLUSION#{ruleId}` | Symmetric "cannot draw" pair |
| Secret assignment | `EXCHANGE#{code}` | `ASSIGNMENT#{giverId}` | Written atomically; never returned in bulk |
| Shopping checklist | `EXCHANGE#{code}` | `PURCHASED#{giverId}` | Private per giver |

---

## Required IAM Permissions

The Lambda execution role in `template.yaml` grants least-privilege access **only** to the provisioned DynamoDB table (no `Scan`, no wildcard resources):

- `dynamodb:GetItem`
- `dynamodb:PutItem`
- `dynamodb:UpdateItem`
- `dynamodb:DeleteItem`
- `dynamodb:Query`
- `dynamodb:BatchWriteItem`
- `dynamodb:TransactWriteItems`

For **deploying** via AWS SAM CLI, your deployment user/role needs permissions for CloudFormation, S3 (SAM artifact bucket), IAM (creating the Lambda execution role), Lambda, API Gateway v2, and DynamoDB.

---

## Security Design

- **No AWS credentials in frontend code.** The browser only receives `VITE_API_BASE_URL` (public HTTP API endpoint).
- **Participant-specific access tokens.** Each member gets a unique 256-bit invite token (only its SHA-256 hash is stored in DynamoDB). Exchanging it via `POST /exchanges/{code}/auth/token` returns a 7-day HMAC-SHA256 signed bearer session token bound to `{ exchangeCode, userId, isHost, tokenVersion }`.
- **In-memory session storage.** The frontend reads `#token=...` from the URL hash on load, stores it in JS memory only (never `localStorage`/`sessionStorage`), and strips it from the address bar.
- **Host-only mutations.** Event updates, adding/removing participants, managing exclusions, and running/clearing the draw require `isHost: true` verified against DynamoDB on every request.
- **Private assignment isolation.** `POST /exchanges/{code}/draw` executes the cryptographically shuffled backtracking derangement solver server-side (no self-assignment, no duplicate recipients, respects exclusions) and returns only `{ drawCompletedAt, participantCount }`. `GET /exchanges/{code}/my-assignment` returns only the caller's own match.
- **Input validation & safe URLs.** All payloads are size-limited (`64 KB`), strictly typed/bounded, and wishlist links are restricted to `http:` / `https:`.

---

## Build & Deploy (AWS SAM)

### Prerequisites
- Node.js 22+
- AWS CLI configured (`aws configure`)
- AWS SAM CLI installed

### 1. Build the Lambda handler

```bash
cd aws/lambda
npm install
npm run build
```

> Note: When deploying with `CodeUri: lambda/dist`, ensure runtime dependencies are available inside the package or switch `CodeUri` to `lambda` after installing production dependencies / bundling with `esbuild`:
>
> ```bash
> npx esbuild src/index.ts --bundle --platform=node --target=node22 --format=esm \
>   --external:@aws-sdk/* --outfile=dist/index.js
> ```
> Because Node.js 22 Lambda runtimes already include AWS SDK for JavaScript v3 (`@aws-sdk/*`), bundling `src/index.ts` into `dist/index.js` keeps deployment tiny and zero-dependency.

### 2. Generate strong secrets

```bash
TOKEN_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))")
BOOTSTRAP_SECRET=$(node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))")
```

### 3. Deploy with SAM

```bash
cd aws
sam deploy --guided \
  --parameter-overrides \
    AllowedOrigins="http://localhost:3000,https://your-frontend-domain.example.com" \
    TokenSecret="$TOKEN_SECRET" \
    BootstrapSecret="$BOOTSTRAP_SECRET"
```

Copy the `ApiBaseUrl` output value (e.g., `https://abc123.execute-api.us-east-1.amazonaws.com`).

---

## Create Your First Exchange & Invite Links

```bash
curl -X POST "$API_BASE_URL/exchanges" \
  -H "Content-Type: application/json" \
  -H "X-Bootstrap-Secret: $BOOTSTRAP_SECRET" \
  -d '{
    "code": "MAPLE-2026-84",
    "name": "Maple Street Friends 2026",
    "exchangeDate": "2026-12-24",
    "budgetMin": 25,
    "budgetMax": 50,
    "location": "418 Maple St",
    "notes": "Bring wrapped gifts with a two-line riddle on the tag.",
    "hostName": "Clara Vance",
    "hostEmail": "clara.vance@maplestreet.co"
  }'
```

The response includes:
- `hostAccessToken` — Save this privately (shown once).
- `sessionToken` — Ready-to-use 7-day Bearer token for the host.

Share each participant's link using the URL hash:

```
https://your-frontend-domain.example.com/#token=<PARTICIPANT_SESSION_TOKEN>
```

---

## Testing Both Modes

### Local Demo Mode (default)
1. Leave `VITE_API_BASE_URL=""` empty in `.env` (or omit it).
2. Run the app normally — it uses `src/services/localAdapter.ts` with `localStorage` and the sample **Maple Street Friends 2026** group.
3. All four views (`Secret Reveal`, `Dashboard`, `My Wishlist`, `Admin`) and the avatar participant switcher work offline with zero AWS setup.

### AWS Mode
1. Set `VITE_API_BASE_URL="https://<your-api-id>.execute-api.<region>.amazonaws.com"` and `VITE_DEFAULT_EXCHANGE_CODE="MAPLE-2026-84"` in your frontend `.env`.
2. Restart the dev server or rebuild.
3. Open the app with `#token=<SESSION_TOKEN>` appended to the URL (or call `exchangeApi.exchangeInviteToken(code, rawAccessToken)`).
4. Verify:
   - `GET /health` returns `{ "status": "ok" }`.
   - `GET /exchanges/{code}` omits secret assignments.
   - `POST /exchanges/{code}/draw` returns only `{ drawCompletedAt, participantCount }` (no pairings).
   - `GET /exchanges/{code}/my-assignment` returns only the signed-in participant's own match.
   - Wishlist updates fail with `403` if one participant attempts to edit another member's wishlist.
   - Admin routes fail with `403` for non-host tokens.
