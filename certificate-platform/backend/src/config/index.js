const path = require('path');
require('dotenv').config();

const config = {
  // Server
  port: process.env.PORT || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET || 'default-secret-change-me',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },

  // Fabric Network
  fabric: {
    channelName: process.env.CHANNEL_NAME || 'mychannel',
    chaincodeName: process.env.CHAINCODE_NAME || 'certificate',

    // Crypto material paths
    cryptoPath: path.resolve(__dirname, '../../../../test-network/organizations'),

    // Organization 1 (Org1)
    org1: {
      mspId: 'Org1MSP',
      caUrl: process.env.CA_ORG1_URL || 'http://localhost:7054',
      peerEndpoint: process.env.PEER_ORG1_URL || 'grpcs://127.0.0.1:7051',
      peerHostAlias: 'peer0.org1.example.com',
      caName: 'ca-org1',
      department: 'org1.department1',
      getCryptoPath: function() {
        return path.join(config.fabric.cryptoPath, 'peerOrganizations/org1.example.com');
      },
      getCertPath: function() {
        return path.join(this.getCryptoPath(), 'users/Admin@org1.example.com/msp/signcerts/cert.pem');
      },
      getKeyPath: function() {
        return path.join(this.getCryptoPath(), 'users/Admin@org1.example.com/msp/keystore');
      },
      getTlsCertPath: function() {
        return path.join(this.getCryptoPath(), 'peers/peer0.org1.example.com/tls/ca.crt');
      },
      getCaRootCertPath: function() {
        return path.join(this.getCryptoPath(), 'ca/ca.org1.example.com-cert.pem');
      },
    },

    // Organization 2 (Org2)
    org2: {
      mspId: 'Org2MSP',
      caUrl: process.env.CA_ORG2_URL || 'http://localhost:8054',
      peerEndpoint: process.env.PEER_ORG2_URL || 'grpc://localhost:9051',
      peerHostAlias: 'peer0.org2.example.com',
      caName: 'ca-org2',
      department: 'org2.department1',
      getCryptoPath: function() {
        return path.join(config.fabric.cryptoPath, 'peerOrganizations/org2.example.com');
      },
      getCertPath: function() {
        return path.join(this.getCryptoPath(), 'users/Admin@org2.example.com/msp/signcerts/cert.pem');
      },
      getKeyPath: function() {
        return path.join(this.getCryptoPath(), 'users/Admin@org2.example.com/msp/keystore');
      },
      getTlsCertPath: function() {
        return path.join(this.getCryptoPath(), 'peers/peer0.org2.example.com/tls/ca.crt');
      },
      getCaRootCertPath: function() {
        return path.join(this.getCryptoPath(), 'ca/ca.org2.example.com-cert.pem');
      },
    },
  },

  // Pinata IPFS
  pinata: {
    apiKey: process.env.PINATA_API_KEY,
    secretKey: process.env.PINATA_SECRET_KEY,
    jwt: process.env.PINATA_JWT,
  },

  // CORS
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  },
};

module.exports = config;
