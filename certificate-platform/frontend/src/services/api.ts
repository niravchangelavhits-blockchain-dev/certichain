import axios, { AxiosError } from 'axios';
import {
  ApiResponse,
  AuthResponse,
  Certificate,
  CertificateWithNFT,
  LoginForm,
  RegisterUserForm,
  IssueCertificateForm,
  User,
  Organization,
  OrganizationStats,
  Template,
  SoulboundNFT,
  VerificationResult,
} from '../types';

const API_BASE_URL = '/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiResponse<unknown>>) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Helper to handle API responses
const handleResponse = <T>(response: { data: ApiResponse<T> }): ApiResponse<T> => {
  return response.data;
};

// Helper to handle errors
const handleError = <T>(error: AxiosError<ApiResponse<T>>): ApiResponse<T> => {
  return {
    success: false,
    message: error.response?.data?.message || error.message || 'An error occurred',
  };
};

// Auth Service
export const authService = {
  login: async (data: LoginForm): Promise<ApiResponse<AuthResponse>> => {
    try {
      const response = await api.post<ApiResponse<AuthResponse>>('/auth/login', data);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<AuthResponse>>);
    }
  },

  register: async (data: RegisterUserForm): Promise<ApiResponse<User>> => {
    try {
      const response = await api.post<ApiResponse<User>>('/auth/register', data);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<User>>);
    }
  },

  getProfile: async (): Promise<ApiResponse<User>> => {
    try {
      const response = await api.get<ApiResponse<User>>('/auth/profile');
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<User>>);
    }
  },

  changePassword: async (currentPassword: string, newPassword: string): Promise<ApiResponse<void>> => {
    try {
      const response = await api.put<ApiResponse<void>>('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<void>>);
    }
  },
};

// Certificate Service
export const certificateService = {
  issue: async (data: IssueCertificateForm): Promise<ApiResponse<{ certificate: Certificate; nft: SoulboundNFT }>> => {
    try {
      const response = await api.post<ApiResponse<{ certificate: Certificate; nft: SoulboundNFT }>>('/certificates', data);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<{ certificate: Certificate; nft: SoulboundNFT }>>);
    }
  },

  getById: async (id: string): Promise<ApiResponse<CertificateWithNFT>> => {
    try {
      const response = await api.get<ApiResponse<CertificateWithNFT>>(`/certificates/${id}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<CertificateWithNFT>>);
    }
  },

  getMyCertificates: async (): Promise<ApiResponse<CertificateWithNFT[]>> => {
    try {
      const response = await api.get<ApiResponse<CertificateWithNFT[]>>('/certificates/my');
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<CertificateWithNFT[]>>);
    }
  },

  getByOwner: async (ownerId: string): Promise<ApiResponse<CertificateWithNFT[]>> => {
    try {
      const response = await api.get<ApiResponse<CertificateWithNFT[]>>(`/certificates/owner/${ownerId}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<CertificateWithNFT[]>>);
    }
  },

  getByIssuer: async (issuerId?: string): Promise<ApiResponse<Certificate[]>> => {
    try {
      const url = issuerId ? `/certificates/issuer/${issuerId}` : '/certificates/issuer';
      const response = await api.get<ApiResponse<Certificate[]>>(url);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<Certificate[]>>);
    }
  },

  revoke: async (certificateId: string): Promise<ApiResponse<void>> => {
    try {
      const response = await api.post<ApiResponse<void>>(`/certificates/${certificateId}/revoke`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<void>>);
    }
  },

  getHistory: async (id: string): Promise<ApiResponse<unknown[]>> => {
    try {
      const response = await api.get<ApiResponse<unknown[]>>(`/certificates/${id}/history`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<unknown[]>>);
    }
  },
};

// NFT Service
export const nftService = {
  getById: async (id: string): Promise<ApiResponse<{ nft: SoulboundNFT; certificate: Certificate; imageUrl: string }>> => {
    try {
      const response = await api.get<ApiResponse<{ nft: SoulboundNFT; certificate: Certificate; imageUrl: string }>>(`/nfts/${id}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<{ nft: SoulboundNFT; certificate: Certificate; imageUrl: string }>>);
    }
  },

  getMyNFTs: async (): Promise<ApiResponse<CertificateWithNFT[]>> => {
    try {
      const response = await api.get<ApiResponse<CertificateWithNFT[]>>('/nfts/my');
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<CertificateWithNFT[]>>);
    }
  },

  getByOwner: async (ownerId: string): Promise<ApiResponse<CertificateWithNFT[]>> => {
    try {
      const response = await api.get<ApiResponse<CertificateWithNFT[]>>(`/nfts/owner/${ownerId}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<CertificateWithNFT[]>>);
    }
  },

  transfer: async (tokenId: string, newOwnerId: string, newOwnerName: string): Promise<ApiResponse<SoulboundNFT>> => {
    try {
      const response = await api.post<ApiResponse<SoulboundNFT>>(`/nfts/${tokenId}/transfer`, {
        newOwnerId,
        newOwnerName,
      });
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<SoulboundNFT>>);
    }
  },

  getTransferHistory: async (tokenId: string): Promise<ApiResponse<unknown>> => {
    try {
      const response = await api.get<ApiResponse<unknown>>(`/nfts/${tokenId}/history`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<unknown>>);
    }
  },

  getOwnershipChain: async (tokenId: string): Promise<ApiResponse<unknown>> => {
    try {
      const response = await api.get<ApiResponse<unknown>>(`/nfts/${tokenId}/ownership`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<unknown>>);
    }
  },
};

// Verification Service (Public)
export const verificationService = {
  verifyCertificate: async (id: string): Promise<ApiResponse<VerificationResult>> => {
    try {
      const response = await axios.get<ApiResponse<VerificationResult>>(`${API_BASE_URL}/verify/certificate/${id}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<VerificationResult>>);
    }
  },

  verifyNFT: async (id: string): Promise<ApiResponse<VerificationResult>> => {
    try {
      const response = await axios.get<ApiResponse<VerificationResult>>(`${API_BASE_URL}/verify/nft/${id}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<VerificationResult>>);
    }
  },

  verifyByTransactionHash: async (txHash: string): Promise<ApiResponse<VerificationResult>> => {
    try {
      const response = await axios.get<ApiResponse<VerificationResult>>(`${API_BASE_URL}/verify/transaction/${txHash}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<VerificationResult>>);
    }
  },

  universalVerify: async (identifier: string): Promise<ApiResponse<VerificationResult>> => {
    try {
      const response = await axios.get<ApiResponse<VerificationResult>>(`${API_BASE_URL}/verify/universal/${identifier}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<VerificationResult>>);
    }
  },

  getVerificationData: async (id: string, type?: string): Promise<ApiResponse<VerificationResult>> => {
    try {
      const url = type ? `${API_BASE_URL}/verify/${id}?type=${type}` : `${API_BASE_URL}/verify/${id}`;
      const response = await axios.get<ApiResponse<VerificationResult>>(url);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<VerificationResult>>);
    }
  },
};

// Template Service
export const templateService = {
  create: async (formData: FormData): Promise<ApiResponse<Template>> => {
    try {
      const response = await api.post<ApiResponse<Template>>('/templates', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<Template>>);
    }
  },

  getById: async (id: string): Promise<ApiResponse<Template>> => {
    try {
      const response = await api.get<ApiResponse<Template>>(`/templates/${id}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<Template>>);
    }
  },

  getMyTemplates: async (): Promise<ApiResponse<Template[]>> => {
    try {
      const response = await api.get<ApiResponse<Template[]>>('/templates/my');
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<Template[]>>);
    }
  },

  preview: async (id: string, sampleData?: Record<string, string>): Promise<ApiResponse<{ preview: string; fields: string[] }>> => {
    try {
      const response = await api.post<ApiResponse<{ preview: string; fields: string[] }>>(`/templates/${id}/preview`, { sampleData });
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<{ preview: string; fields: string[] }>>);
    }
  },
};

// Organization Service
export const organizationService = {
  getMyOrganization: async (): Promise<ApiResponse<Organization>> => {
    try {
      const response = await api.get<ApiResponse<Organization>>('/organizations/my');
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<Organization>>);
    }
  },

  getStats: async (orgId?: string): Promise<ApiResponse<OrganizationStats>> => {
    try {
      const url = orgId ? `/organizations/stats/${orgId}` : '/organizations/stats';
      const response = await api.get<ApiResponse<OrganizationStats>>(url);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<OrganizationStats>>);
    }
  },

  getAll: async (): Promise<ApiResponse<Organization[]>> => {
    try {
      const response = await api.get<ApiResponse<Organization[]>>('/organizations');
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<Organization[]>>);
    }
  },
};

// User Service
export const userService = {
  getOrgUsers: async (): Promise<ApiResponse<User[]>> => {
    try {
      const response = await api.get<ApiResponse<User[]>>('/users/org');
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<User[]>>);
    }
  },

  getOwnerUsers: async (): Promise<ApiResponse<User[]>> => {
    try {
      const response = await api.get<ApiResponse<User[]>>('/users/owners');
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<User[]>>);
    }
  },

  updateStatus: async (userId: string, isActive: boolean): Promise<ApiResponse<void>> => {
    try {
      const response = await api.patch<ApiResponse<void>>(`/users/${userId}/status`, { isActive });
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<void>>);
    }
  },
};

// Document Service (for 7/12 Satbara and other documents)
export interface DocumentNFTForm {
  title: string;
  description?: string;
  metadata: Record<string, unknown>;
  transferable?: boolean;
  recipientName: string;
  recipientEmail: string;
}

export interface DocumentNFTResponse {
  certificate: Certificate;
  nft: SoulboundNFT & { imageUrl: string };
  verification: {
    certificateId: string;
    tokenId: string;
    verifyUrl: string;
  };
}

export const documentService = {
  createNFT: async (data: DocumentNFTForm): Promise<ApiResponse<DocumentNFTResponse>> => {
    try {
      const response = await api.post<ApiResponse<DocumentNFTResponse>>('/documents/create-nft', data);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<DocumentNFTResponse>>);
    }
  },

  getTypes: async (): Promise<ApiResponse<{ value: string; label: string }[]>> => {
    try {
      const response = await api.get<ApiResponse<{ value: string; label: string }[]>>('/documents/types');
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<{ value: string; label: string }[]>>);
    }
  },

  getByType: async (documentType: string): Promise<ApiResponse<CertificateWithNFT[]>> => {
    try {
      const response = await api.get<ApiResponse<CertificateWithNFT[]>>(`/documents/by-type/${documentType}`);
      return handleResponse(response);
    } catch (error) {
      return handleError(error as AxiosError<ApiResponse<CertificateWithNFT[]>>);
    }
  },
};

export default api;
