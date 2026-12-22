# Secret Santa, Sorted

A gift exchange app: a host adds participants and exclusion rules, runs a secret draw, and each person sees only their own match. Participants can keep wishlists and a shopping checklist.

## Demo (no AWS account needed)

You need Node.js 22.12 or later.

```bash
git clone https://github.com/shruthibanothu/Secret-Santa-Sorted.git
cd Secret-Santa-Sorted
npm install
npm run dev
```

Open http://localhost:3000. With `VITE_API_BASE_URL` unset, the app runs in demo mode with sample data stored in your browser.

Try this:

1. Use the participant switcher to view the app as different people.
2. In **Admin**, add an exclusion pair and run the draw.
3. Open **Secret Reveal** to see the current person's match.
4. Edit a list in **My Wishlist**.

## Architecture

```mermaid
flowchart LR
  A[React + TypeScript frontend] -->|HTTPS| B[API Gateway HTTP API]
  B --> C[Lambda, Node.js 22]
  C --> D[(DynamoDB single table)]
  A -.demo mode.-> E[(Browser localStorage)]
```

| Path | Contents |
| --- | --- |
| `src/components` | Dashboard, reveal, wishlist and admin views |
| `src/services` | AWS API client and local demo adapter |
| `aws/lambda/src` | Routing, authentication, validation, draw and data access |
| `aws/template.yaml` | AWS SAM infrastructure definition |

## How the draw works

The draw uses backtracking, trying the most constrained givers first. Nobody can draw themselves or an excluded person, and everyone receives exactly one gift. In AWS mode it runs on the server with cryptographic shuffling, then checks the result against these rules before accepting it. At least three participants are required.

## Security

- Invite tokens are random, and only their SHA-256 hashes are stored.
- Sessions are HMAC-signed and expire after 7 days.
- Host actions are restricted to the host.
- Each participant can request only their own assignment.

## Deploying to AWS

See [aws/README.md](aws/README.md).

## Checks

```bash
npm run lint    # type check
npm run build   # production build
```
