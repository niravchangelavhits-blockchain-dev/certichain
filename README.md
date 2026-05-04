# Certichain — Certificate Platform (Hyperledger Fabric)

Enterprise certificate management + verification on Fabric 2.5 + CouchDB + Fabric CA, with Node/Express backend, React (Vite + Tailwind) frontend, and Go chaincode deployed as CCaaS. NFT-style soulbound records, IPFS (Pinata) for templates/images.

## Prerequisites

- Docker + docker compose
- Go 1.21+
- Node.js 18+
- `jq`, `curl`, `openssl`

## Install Fabric binaries + images

From repo root:

```bash
./install-fabric.sh docker binary
```

Pulls Fabric 2.5.x + Fabric CA 1.5.x images. Binaries land in `./bin/`. Config samples in `./config/`.

## Start network

```bash
cd test-network
./network.sh down && ./network.sh up createChannel -ca -s couchdb
```

Brings up: orderer, peer0.org1, peer0.org2, Fabric CA org1/org2, CouchDB. Creates default channel `mychannel`.

## Deploy chaincode (CCaaS)

```bash
cd test-network
./network.sh deployCCAAS -ccn certificate-platform -ccp ../certificate-platform/chaincode -ccl go
```

CCaaS mode = chaincode runs as separate container, not lifecycle-managed by peer. Connection params in `certificate-platform/chaincode/packaging/connection.json` (`{{.peername}}_certificate_ccaas:9999`, no TLS).

Chaincode label: `certificate_1.0`. Channel: `mychannel`.

## Backend setup

```bash
cd certificate-platform/backend
cp .env.example .env
# edit .env — set PINATA_* keys + JWT_SECRET
npm install
npm run dev   # nodemon, :3001
# or: npm start
```

Key `.env` vars:

| Var | Default | Purpose |
|-----|---------|---------|
| `PORT` | `3001` | API port |
| `JWT_SECRET` | — | rotate per env (`openssl rand -hex 32`) |
| `CHANNEL_NAME` | `mychannel` | Fabric channel |
| `CHAINCODE_NAME` | `certificate-platform` | must match `-ccn` above |
| `COUCHDB_DB` | `mychannel_certificate` | world state DB |
| `COUCHDB_PORT` | `5984` | check `test-network/compose/*` if remapped |
| `CA_ORG1_URL` | `https://localhost:7054` | Fabric CA org1 |
| `CA_ORG2_URL` | `https://localhost:8054` | Fabric CA org2 |
| `PEER_ORG1_URL` | `grpcs://127.0.0.1:7051` | peer org1 |
| `PEER_ORG2_URL` | `grpcs://localhost:9051` | peer org2 |
| `CRYPTO_PATH` | `../../test-network/organizations` | MSP root |
| `PINATA_JWT` | — | IPFS pinning |
| `FRONTEND_URL` | `http://localhost:5173` | CORS allow-origin |

## Frontend setup

```bash
cd certificate-platform/frontend
npm install
npm run dev   # Vite dev server, :5173
```

Optional `.env` in `frontend/`:
```
VITE_API_URL=http://localhost:3001/api
```

Open http://localhost:5173. Public verification: http://localhost:5173/verify (no login).

## Default credentials

App users (login `/api/auth/login`):

| Email | Password | Role | Org |
|-------|----------|------|-----|
| admin@org1.example.com | adminpw | ADMIN | Org1 |
| admin@org2.example.com | adminpw | ADMIN | Org2 |

CA-loaded users without persisted password fall back to their `fabricUserId` as password (rotate before prod).

Roles:

| Role | Permissions |
|------|-------------|
| ADMIN | create users, upload templates, issue/revoke records |
| ISSUER | issue records |
| OWNER | view + share own records |
| Verifier | public verify, no login |

Infra credentials:

| Component | User | Pass | Endpoint |
|-----------|------|------|----------|
| Fabric CA Org1 | admin | adminpw | https://localhost:7054 |
| Fabric CA Org2 | admin | adminpw | https://localhost:8054 |
| CouchDB | admin | adminpw | http://localhost:5984 |
| Orderer | — | — | localhost:7050 (TLS) |
| Peer0 Org1 | — | — | localhost:7051 (TLS) |
| Peer0 Org2 | — | — | localhost:9051 (TLS) |

## Network config

- Channel: `mychannel`
- Chaincode: `certificate-platform` v1.0 (Go, CCaaS, in `certificate-platform/chaincode`)
- MSPs: `Org1MSP`, `Org2MSP`
- World state: CouchDB (`mychannel_certificate`)
- Off-chain storage: IPFS via Pinata (SVG templates, generated PNG images)

## One-shot reset

```bash
cd test-network
./network.sh down
./network.sh up createChannel -ca -s couchdb
./network.sh deployCCAAS -ccn certificate-platform -ccp ../certificate-platform/chaincode -ccl go
```

`network.sh down` wipes containers, volumes, crypto, chaincode containers. Re-deploy chaincode after every `up`.

## Tear down

```bash
cd test-network && ./network.sh down
```

## Troubleshooting

- **CCaaS container not reachable** — verify `{{.peername}}_certificate_ccaas:9999` resolves on Fabric docker network; check `chaincode/packaging/connection.json` matches deployed container name.
- **`peer chaincode invoke` TLS error** — orderer/peer host ports drifted. Inspect `test-network/compose/compose-test-net.yaml`.
- **Chaincode build fails — Go version mismatch** — retag `fabric-ccenv:2.5.x` → `:2.5`, or pre-build Go binary and run CCaaS container manually.
- **Backend cannot reach CouchDB** — `COUCHDB_PORT` mismatch; compose may map `2010:5984`.
- **Old wallet / identity rejected after redeploy** — CA regenerates keys on every `network.sh up`. Wipe any cached identity store in `backend/` before re-login.
- **Pinata upload fails** — check `PINATA_JWT` not expired; key in `.env.example` is dev-only, rotate.
- **CORS blocked** — `FRONTEND_URL` in backend `.env` must match Vite origin exactly.
