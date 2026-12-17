# TableTurn – Phase 1

Backend starter for the TableTurn Ordering and Kitchen Core project.

## Stack
- Node.js 22 + TypeScript + Express
- Docker
- Render staging

## Run locally
```bash
npm install
npm run dev
```

Health check: `GET /api/v1/health`

## Build
```bash
npm run build
npm start
```

## Docker
```bash
docker build -t tableturn-api .
docker run --rm -p 10000:10000 tableturn-api
```

Open `http://localhost:10000/api/v1/health`.

## Render
The `render.yaml` Blueprint configures a free Singapore-region staging web service and uses `/api/v1/health` as its health check. This starter currently provides the health endpoint only; login, database, orders, and kitchen workflows are not implemented yet.
