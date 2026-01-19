# Certificate Platform

Enterprise Certificate Management & Verification Platform using Hyperledger Fabric + Soulbound NFT

## Architecture

- **Blockchain**: Hyperledger Fabric (single channel, multiple orgs)
- **NFT**: Soulbound (non-transferable), minted at certificate issuance
- **Storage**:
  - Fabric Ledger: certificate metadata, NFT metadata, hashes, status
  - IPFS (Pinata): SVG templates, generated PNG images
  - Application DB: users, roles, login credentials
- **Backend**: Node.js + Express
- **Frontend**: React + Vite + Tailwind

## Prerequisites

- Docker & Docker Compose
- Node.js 18+
- Go 1.21+
- Hyperledger Fabric binaries and test-network

## Quick Start

### 1. Start Fabric Test Network

```bash
cd ../test-network
./network.sh up createChannel -c mychannel -ca -s couchdb
```

### 2. Deploy Chaincode

**Option A: Chaincode-as-a-Service (CCaaS) - Recommended**
```bash
cd scripts
./deploy-ccaas.sh
```

**Option B: Traditional Deployment**
```bash
cd scripts
./deploy-chaincode.sh
```

### 3. Configure Environment

```bash
cd backend
cp .env.example .env
# Edit .env with your Pinata API keys if using IPFS
```

### 4. Start Application

```bash
cd scripts
./start-app.sh
```

Or manually:

```bash
# Terminal 1 - Backend
cd backend
npm install
npm run dev

# Terminal 2 - Frontend
cd frontend
npm install
npm run dev
```

### 5. Access Application

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3001/api
- **Verification** (Public): http://localhost:5173/verify

## Default Credentials

| Organization | Email | Password | Role |
|--------------|-------|----------|------|
| Org1 | admin@org1.example.com | adminpw | ADMIN |
| Org2 | admin@org2.example.com | adminpw | ADMIN |

## User Roles

| Role | Permissions |
|------|-------------|
| ADMIN | Create users, upload templates, issue/revoke certificates |
| ISSUER | Issue certificates |
| OWNER | View and share own certificates |
| Verifier | Public verification (no login required) |

## API Endpoints

### Authentication
- `POST /api/auth/login` - Login
- `POST /api/auth/register` - Register new user (Admin only)
- `GET /api/auth/profile` - Get current user profile

### Certificates
- `POST /api/certificates` - Issue certificate
- `GET /api/certificates/:id` - Get certificate by ID
- `GET /api/certificates/my` - Get my certificates (Owner)
- `GET /api/certificates/issuer/:id` - Get certificates by issuer
- `POST /api/certificates/:id/revoke` - Revoke certificate

### NFTs
- `GET /api/nfts/:id` - Get NFT by ID
- `GET /api/nfts/my` - Get my NFTs
- `GET /api/nfts/owner/:id` - Get NFTs by owner

### Verification (Public)
- `GET /api/verify/certificate/:id` - Verify certificate
- `GET /api/verify/nft/:id` - Verify NFT
- `GET /api/verify/:id` - Get verification data

### Templates
- `POST /api/templates` - Upload template
- `GET /api/templates/my` - Get organization templates
- `GET /api/templates/:id` - Get template by ID

### Users
- `GET /api/users/org` - Get organization users
- `GET /api/users/owners` - Get users with OWNER role

## Chaincode Functions

| Function | Description |
|----------|-------------|
| CreateCertificate | Issue certificate + mint NFT |
| GetCertificate | Get certificate by ID |
| GetNFT | Get NFT by token ID |
| RevokeCertificate | Revoke certificate + invalidate NFT |
| VerifyCertificate | Public verification |
| GetCertificatesByOwner | Get all certificates for owner |
| GetCertificatesByIssuer | Get all certificates by issuer |
| CreateUser | Create user on blockchain |
| CreateOrganization | Create organization |
| CreateTemplate | Create certificate template |

## Certificate Flow

1. Admin creates users (enrolled via Fabric CA)
2. Admin uploads SVG certificate templates
3. Admin/Issuer issues certificate:
   - Select template
   - Select recipient
   - Enter certificate details
   - System generates certificate image
   - Image uploaded to IPFS
   - Certificate + NFT created on blockchain
4. Owner views certificates via dashboard
5. Anyone can verify using certificate ID or QR code

## Project Structure

```
certificate-platform/
├── chaincode/
│   ├── main.go                    # Chaincode with CCaaS support
│   ├── go.mod
│   ├── Dockerfile                 # For CCaaS deployment
│   ├── docker-compose-ccaas.yaml  # Container orchestration
│   ├── packaging/                 # CCaaS packaging files
│   │   ├── connection.json
│   │   └── metadata.json
│   └── META-INF/
│       └── statedb/couchdb/indexes/  # CouchDB indexes
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── fabric/      # Gateway & CA client
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   └── types/
│   └── package.json
└── scripts/
    ├── deploy-ccaas.sh      # CCaaS deployment
    ├── deploy-chaincode.sh  # Traditional deployment
    ├── manage-ccaas.sh      # Manage CCaaS containers
    └── start-app.sh
```

## Chaincode-as-a-Service (CCaaS)

The chaincode is deployed as an external service running in Docker containers.

### Benefits
- Independent scaling of chaincode instances
- Easier debugging and log access
- Hot-reload capability for development
- Better resource isolation

### Managing CCaaS Containers

```bash
# Check status
./scripts/manage-ccaas.sh status

# View logs
./scripts/manage-ccaas.sh logs peer0org1_certificate_ccaas

# Restart containers
./scripts/manage-ccaas.sh restart

# Stop containers
./scripts/manage-ccaas.sh stop

# Remove containers (for redeployment)
./scripts/manage-ccaas.sh remove
```

## CouchDB Indexes

The chaincode includes optimized CouchDB indexes for fast queries:

| Index | Fields | Purpose |
|-------|--------|---------|
| indexCertificateDocType | docType | Filter by document type |
| indexCertificateByIssuer | docType, issuer.issuerId | Query certificates by issuer |
| indexCertificateByStatus | docType, status | Filter by certificate status |
| indexCertificateCompound | docType, issuer.issuerId, status, issuedAt | Complex queries |
| indexNFTByOwner | docType, ownerId | Query NFTs by owner |
| indexNFTByCertificate | docType, certificateId | Link NFT to certificate |
| indexUserByOrg | docType, orgId | Query users by organization |
| indexUserByEmail | docType, email | User lookup by email |
| indexTemplateByOrg | docType, orgId, isActive | Query templates |

### Viewing CouchDB

Access CouchDB Fauxton UI at:
- **Org1**: http://localhost:5984/_utils (admin:adminpw)
- **Org2**: http://localhost:7984/_utils (admin:adminpw)

## Troubleshooting

### Network not starting
```bash
cd ../test-network
./network.sh down
./network.sh up createChannel -c mychannel -ca -s couchdb
```

### Chaincode deployment fails
- Ensure Go modules are installed: `cd chaincode && go mod tidy`
- Check Fabric binaries are in PATH

### Backend connection errors
- Verify test-network is running
- Check crypto material paths in `.env`
- Ensure CouchDB is running (required for rich queries)

### CORS errors
- Verify `FRONTEND_URL` in backend `.env` matches frontend URL
