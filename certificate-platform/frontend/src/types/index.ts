// User types
export interface User {
  userId: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'ISSUER' | 'OWNER';
  orgId: string;
  orgName: string;
  mspId: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

// Certificate types
export interface Certificate {
  certificateId: string;
  type: CertificateType;
  title: string;
  description: string;
  issuer: IssuerInfo;
  recipient: RecipientInfo;
  issuedAt: string;
  metadata: Record<string, unknown>;
  documentHash: string;
  status: 'ACTIVE' | 'REVOKED';
  createdBy?: string;
  txId?: string;
}

export type CertificateType = 'COURSE' | 'DEGREE' | 'EVENT' | 'PARTICIPATION' | 'PROPERTY' | 'CONTRACT' | 'LEGAL' | 'IDENTITY' | 'OTHER';

export interface IssuerInfo {
  issuerId: string;
  name: string;
  mspId?: string;
}

export interface RecipientInfo {
  recipientId: string;
  name: string;
  email: string;
}

// NFT types
export interface SoulboundNFT {
  tokenId: string;
  certificateId: string;
  ownerId: string;
  ownerName: string;
  originalOwner?: OwnerInfo;
  currentOwner?: OwnerInfo;
  previousOwners?: OwnerInfo[];
  image: string;
  transferable: boolean;
  status: 'ACTIVE' | 'INVALID';
  mintedAt: string;
  mintedBy?: string;
  txId?: string;
  transferCount?: number;
  lastTransferAt?: string;
}

export interface OwnerInfo {
  ownerId: string;
  ownerName: string;
  ownedAt: string;
  transferTxId?: string;
}

// Combined certificate with NFT
export interface CertificateWithNFT {
  certificate: Certificate;
  nft: SoulboundNFT | null;
  imageUrl: string | null;
}

// Organization types
export interface Organization {
  orgId: string;
  name: string;
  mspId?: string;
  type?: string;
  country?: string;
  website?: string;
  logoUri?: string;
  isActive: boolean;
  createdAt?: string;
}

export interface OrganizationStats {
  totalCertificates: number;
  activeCertificates: number;
  revokedCertificates: number;
  totalUsers: number;
  totalTemplates: number;
}

// Template types
export interface Template {
  templateId: string;
  name: string;
  description: string;
  orgId: string;
  svgUri: string;
  svgUrl?: string;
  fields: string[];
  isActive: boolean;
  createdAt: string;
  createdBy?: string;
}

// Verification types
export interface VerificationResult {
  valid: boolean;
  message: string;
  verifiedAt: string;
  certificate?: Certificate;
  nft?: SoulboundNFT;
  imageUrl?: string;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: Array<{ field: string; message: string }>;
}

// Form types
export interface LoginForm {
  email: string;
  password: string;
  orgName: 'org1' | 'org2';
}

export interface RegisterUserForm {
  name: string;
  email: string;
  password: string;
  role: 'ADMIN' | 'ISSUER' | 'OWNER';
  orgId: string;
}

export interface IssueCertificateForm {
  type: CertificateType;
  customType?: string;
  title: string;
  description: string;
  recipientId: string;
  recipientName: string;
  recipientEmail: string;
  templateId?: string;
  transferable?: boolean;
  metadata?: Record<string, unknown>;
}

// Transfer History types
export interface TransferRecord {
  recordId: string;
  tokenId: string;
  fromOwnerId: string;
  fromOwnerName: string;
  toOwnerId: string;
  toOwnerName: string;
  transferAt: string;
  txId: string;
}

export interface NFTHistory {
  nft: SoulboundNFT;
  transferRecords: TransferRecord[];
  blockchainHistory: unknown[];
}
