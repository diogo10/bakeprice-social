# BakePrice Social

Private content-planning and Instagram publishing workspace for BakePrice.

## Current status

Version 0.1.0 is a secure starter scaffold:
- Express + TypeScript backend.
- Minimal Portuguese content-draft interface.
- Draft validation endpoint.
- Composio SDK integration isolated on the server.
- Instagram publishing is intentionally **not enabled yet**.

No Instagram content is published by this version.

## Requirements

- Node.js 20+
- A Composio project API key
- The Composio user/entity ID that owns the existing Instagram connected account

## Local setup

```bash
npm install
cp .env.example .env
```

Set the values in `.env` locally:

- `COMPOSIO_API_KEY`: your rotated Composio project key.
- `COMPOSIO_USER_ID`: exact Composio user/entity ID linked to the connected Instagram account.
- `DASHBOARD_PASSWORD`: a long, unique password for the private dashboard.
- `PORT`: optional, defaults to 3000.

Never commit `.env` or paste secrets into chat, issues, or source files.

Run in development:

```bash
npm run dev
```

Open http://localhost:3000.

Check the service:

```bash
curl http://localhost:3000/api/health
```

The draft validation endpoint requires the `x-dashboard-password` header. The Instagram tools endpoint also requires it.

## Instagram integration safety

The connected Instagram account was created in Composio's dashboard. Before executing any action, confirm that `COMPOSIO_USER_ID` maps to that same connection and inspect the current input schemas for:

- `INSTAGRAM_POST_IG_USER_MEDIA`
- `INSTAGRAM_PUBLISH_IG_USER_MEDIA`
- `INSTAGRAM_CREATE_CAROUSEL_CONTAINER`

The dashboard labels for the first two actions are not sufficient to infer their exact argument names. Do not use deprecated actions. Publishing must remain a two-step, approval-gated operation: create container, verify readiness, then publish only after explicit user approval.

## Deployment

Deploy only after local verification. Configure all environment variables in the hosting provider's secret manager. Do not expose the Composio API key to browser code. Use HTTPS and a strong dashboard password.
