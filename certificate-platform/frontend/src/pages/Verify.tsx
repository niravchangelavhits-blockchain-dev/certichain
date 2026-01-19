import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { verificationService } from '../services/api';
import { VerificationResult } from '../types';
import { Shield, Search, CheckCircle, XCircle, Award, Calendar, User, Building, Loader, ArrowLeft, Hash, Copy, ArrowRight, Clock } from 'lucide-react';
import IPFSImage from '../components/IPFSImage';
import toast from 'react-hot-toast';

const Verify: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchId, setSearchId] = useState(id || '');
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [verifyType, setVerifyType] = useState<'auto' | 'certificate' | 'nft' | 'transaction'>('auto');

  useEffect(() => {
    if (id) {
      handleVerify(id);
    }
  }, [id]);

  const handleVerify = async (identifier: string) => {
    if (!identifier.trim()) return;

    setLoading(true);
    setSearched(true);

    try {
      let response;

      // Auto-detect verification type based on ID format
      if (verifyType === 'auto') {
        // Try universal verification that auto-detects the type
        response = await verificationService.universalVerify(identifier);
      } else if (verifyType === 'certificate') {
        response = await verificationService.verifyCertificate(identifier);
      } else if (verifyType === 'nft') {
        response = await verificationService.verifyNFT(identifier);
      } else if (verifyType === 'transaction') {
        response = await verificationService.verifyByTransactionHash(identifier);
      } else {
        response = await verificationService.verifyCertificate(identifier);
      }

      if (response.success && response.data) {
        setResult(response.data);
      } else {
        setResult({
          valid: false,
          message: response.message || 'Verification failed',
          verifiedAt: new Date().toISOString(),
        });
      }
    } catch (error) {
      setResult({
        valid: false,
        message: 'Unable to verify. Please check the identifier and try again.',
        verifiedAt: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied!`);
    } catch (error) {
      toast.error('Failed to copy');
    }
  };

  const truncateHash = (hash: string | undefined) => {
    if (!hash || hash.length <= 20) return hash || 'N/A';
    return `${hash.substring(0, 10)}...${hash.substring(hash.length - 10)}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleVerify(searchId);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="min-h-screen bg-dark-300 py-12 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center text-gray-400 hover:text-white mb-6">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Home
          </Link>
          <div className="inline-flex items-center justify-center w-16 h-16 bg-primary-600 rounded-full mb-4">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">Certificate Verification</h1>
          <p className="text-gray-400 mt-2">Verify the authenticity of blockchain certificates</p>
        </div>

        {/* Search Box */}
        <div className="bg-dark-200 rounded-xl p-6 border border-gray-700 mb-8">
          {/* Verification Type Tabs */}
          <div className="flex flex-wrap gap-2 mb-4">
            {[
              { key: 'auto', label: 'Auto-detect' },
              { key: 'certificate', label: 'Certificate ID' },
              { key: 'nft', label: 'NFT Token ID' },
              { key: 'transaction', label: 'Transaction Hash' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setVerifyType(tab.key as typeof verifyType)}
                className={`px-4 py-2 text-sm rounded-lg transition-colors ${
                  verifyType === tab.key
                    ? 'bg-primary-600 text-white'
                    : 'bg-dark-100 text-gray-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type="text"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder={
                  verifyType === 'certificate' ? 'Enter Certificate ID (e.g., CERT-DEG-00001)' :
                  verifyType === 'nft' ? 'Enter NFT Token ID (e.g., NFT-DEG-00001)' :
                  verifyType === 'transaction' ? 'Enter Transaction Hash' :
                  'Enter Certificate ID, NFT Token ID, or Transaction Hash'
                }
                className="w-full pl-10 pr-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !searchId.trim()}
              className="px-6 py-3 bg-primary-600 hover:bg-primary-700 disabled:bg-primary-800 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center"
            >
              {loading ? (
                <Loader className="w-5 h-5 animate-spin" />
              ) : (
                'Verify'
              )}
            </button>
          </form>
        </div>

        {/* Results */}
        {searched && !loading && result && (
          <div className="bg-dark-200 rounded-xl overflow-hidden border border-gray-700">
            {/* Status Banner */}
            <div
              className={`p-6 ${
                result.valid ? 'bg-green-600/20' : 'bg-red-600/20'
              }`}
            >
              <div className="flex items-center justify-center space-x-3">
                {result.valid ? (
                  <>
                    <CheckCircle className="w-10 h-10 text-green-500" />
                    <div>
                      <h2 className="text-2xl font-bold text-green-500">VERIFIED</h2>
                      <p className="text-green-400 text-sm">{result.message}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <XCircle className="w-10 h-10 text-red-500" />
                    <div>
                      <h2 className="text-2xl font-bold text-red-500">NOT VERIFIED</h2>
                      <p className="text-red-400 text-sm">{result.message}</p>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Certificate Details */}
            {result.certificate && (
              <div className="p-6">
                {/* Certificate Image */}
                <IPFSImage
                  src={result.imageUrl}
                  alt={result.certificate.title}
                  className="w-full rounded-lg border border-gray-700"
                  fallbackClassName="w-full aspect-[4/3] bg-dark-100 flex items-center justify-center rounded-lg border border-gray-700"
                />

                <div className="space-y-6">
                  {/* Title & Type */}
                  <div>
                    <span
                      className={`inline-block px-3 py-1 text-xs font-medium rounded-full text-white mb-3 ${
                        result.certificate.type === 'COURSE'
                          ? 'bg-blue-500'
                          : result.certificate.type === 'DEGREE'
                          ? 'bg-purple-500'
                          : result.certificate.type === 'EVENT'
                          ? 'bg-green-500'
                          : 'bg-gray-500'
                      }`}
                    >
                      {result.certificate.type}
                    </span>
                    <h3 className="text-2xl font-bold text-white">{result.certificate.title}</h3>
                    <p className="text-gray-400 mt-2">{result.certificate.description}</p>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Recipient */}
                    <div className="bg-dark-100 rounded-lg p-4">
                      <div className="flex items-center text-gray-400 mb-2">
                        <User className="w-5 h-5 mr-2" />
                        <span className="text-sm">Recipient</span>
                      </div>
                      <p className="text-white font-medium">{result.certificate.recipient.name}</p>
                      <p className="text-gray-400 text-sm">{result.certificate.recipient.email}</p>
                    </div>

                    {/* Issuer */}
                    <div className="bg-dark-100 rounded-lg p-4">
                      <div className="flex items-center text-gray-400 mb-2">
                        <Building className="w-5 h-5 mr-2" />
                        <span className="text-sm">Issuing Organization</span>
                      </div>
                      <p className="text-white font-medium">{result.certificate.issuer.name}</p>
                    </div>

                    {/* Issue Date */}
                    <div className="bg-dark-100 rounded-lg p-4">
                      <div className="flex items-center text-gray-400 mb-2">
                        <Calendar className="w-5 h-5 mr-2" />
                        <span className="text-sm">Issue Date</span>
                      </div>
                      <p className="text-white font-medium">{formatDate(result.certificate.issuedAt)}</p>
                    </div>

                    {/* Status */}
                    <div className="bg-dark-100 rounded-lg p-4">
                      <div className="flex items-center text-gray-400 mb-2">
                        <Award className="w-5 h-5 mr-2" />
                        <span className="text-sm">Status</span>
                      </div>
                      <span
                        className={`inline-block px-3 py-1 text-sm font-medium rounded-full ${
                          result.certificate.status === 'ACTIVE'
                            ? 'bg-green-500/20 text-green-500'
                            : 'bg-red-500/20 text-red-500'
                        }`}
                      >
                        {result.certificate.status}
                      </span>
                    </div>
                  </div>

                  {/* Transaction Hash */}
                  {result.certificate.txId && (
                    <div className="bg-dark-100 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm text-gray-400">Transaction Hash</p>
                        <button
                          onClick={() => copyToClipboard(result.certificate!.txId!, 'Transaction Hash')}
                          className="text-primary-400 hover:text-primary-300 text-sm flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          Copy
                        </button>
                      </div>
                      <p className="text-white font-mono text-sm break-all">{result.certificate.txId!}</p>
                    </div>
                  )}

                  {/* Document Metadata */}
                  {result.certificate.metadata && (
                    <div className="bg-dark-100 rounded-lg p-4">
                      <h4 className="text-white font-medium mb-4 flex items-center gap-2">
                        <Award className="w-5 h-5 text-primary-400" />
                        Document Metadata
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {Object.entries(result.certificate.metadata).map(([key, value]) => {
                          // Skip certain fields that are already displayed above
                          if (key === 'documentType') return null;
                          
                          // Format field names for better readability
                          const formatFieldName = (fieldName: string) => {
                            const fieldNames: Record<string, string> = {
                              docImageURL: 'Document Image',
                              districtName: 'District Name',
                              talukaName: 'Taluka Name', 
                              villageName: 'Village Name',
                              villageCode: 'Village Code',
                              GatNumber: 'Gat Number',
                              khatedar: 'Khatedar',
                              occupancyType: 'Occupancy Type',
                              khataNumber: 'Khata Number',
                              Ferfar: 'Ferfar',
                              totalArea: 'Total Area',
                              landClassification: 'Land Classification',
                              encumbrances: 'Encumbrances',
                              pendingLitigations: 'Pending Litigations',
                              lastMutationNumber: 'Last Mutation Number',
                              digitalSignature: 'Digital Signature',
                              originalImageUrl: 'Original Image URL',
                              ipfsImageUrl: 'IPFS Image URL'
                            };
                            return fieldNames[fieldName] || fieldName;
                          };
                          
                          return (
                            <div key={key} className="bg-dark-200 rounded-lg p-3 border border-gray-600">
                              <div className="flex flex-col space-y-1">
                                <span className="text-gray-400 text-xs font-semibold uppercase tracking-wide">
                                  {formatFieldName(key)}
                                </span>
                                <span className="text-white text-sm font-medium">
                                  {key === 'docImageURL' || key === 'originalImageUrl' || key === 'ipfsImageUrl' ? (
                                    <a 
                                      href={String(value)} 
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                      className="text-primary-400 hover:text-primary-300 underline break-all"
                                    >
                                      {String(value).length > 40 ? `${String(value).substring(0, 40)}...` : String(value)}
                                    </a>
                                  ) : (
                                    typeof value === 'object' ? JSON.stringify(value) : String(value)
                                  )}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* NFT Ownership Information */}
                  {result.nft && (
                    <div className="bg-dark-100 rounded-lg p-4">
                      <h4 className="text-white font-medium mb-4 flex items-center gap-2">
                        <User className="w-5 h-5 text-primary-400" />
                        NFT Ownership Details
                      </h4>
                      <div className="space-y-4">
                        <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                          <span className="text-gray-400 text-sm">Type</span>
                          <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                            result.nft.transferable
                              ? 'bg-blue-500/20 text-blue-400'
                              : 'bg-purple-500/20 text-purple-400'
                          }`}>
                            {result.nft.transferable ? 'Transferable' : 'Soulbound (Non-transferable)'}
                          </span>
                        </div>

                        {result.nft.originalOwner && (
                          <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                            <div>
                              <p className="text-xs text-gray-500">Original Owner</p>
                              <p className="text-white font-medium">{result.nft.originalOwner.ownerName}</p>
                            </div>
                            <Shield className="w-5 h-5 text-green-500" />
                          </div>
                        )}

                        {result.nft.currentOwner && result.nft.currentOwner.ownerId !== result.nft.originalOwner?.ownerId && (
                          <div className="flex items-center justify-center">
                            <ArrowRight className="w-5 h-5 text-gray-500 rotate-90" />
                          </div>
                        )}

                        {result.nft.currentOwner && result.nft.currentOwner.ownerId !== result.nft.originalOwner?.ownerId && (
                          <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg border border-primary-500/50">
                            <div>
                              <p className="text-xs text-gray-500">Current Owner</p>
                              <p className="text-white font-medium">{result.nft.currentOwner.ownerName}</p>
                            </div>
                            <User className="w-5 h-5 text-primary-500" />
                          </div>
                        )}

                        {(result.nft.transferCount || 0) > 0 && (
                          <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                            <span className="text-gray-400 text-sm">Total Transfers</span>
                            <span className="text-white font-medium">{result.nft.transferCount}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Blockchain Verification Details */}
                  <div className="bg-dark-100 rounded-lg p-4">
                    <h4 className="text-white font-medium mb-4 flex items-center gap-2">
                      <Hash className="w-5 h-5 text-primary-400" />
                      Blockchain Verification Details
                    </h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-gray-500">Certificate ID</p>
                          <p className="text-white font-mono text-sm truncate">{result.certificate.certificateId}</p>
                        </div>
                        <button
                          onClick={() => copyToClipboard(result.certificate!.certificateId, 'Certificate ID')}
                          className="ml-2 p-2 hover:bg-dark-100 rounded transition-colors"
                        >
                          <Copy className="w-4 h-4 text-gray-400 hover:text-white" />
                        </button>
                      </div>

                      {result.nft && (
                        <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-gray-500">NFT Token ID</p>
                            <p className="text-white font-mono text-sm truncate">{result.nft.tokenId}</p>
                          </div>
                          <button
                            onClick={() => copyToClipboard(result.nft!.tokenId, 'NFT Token ID')}
                            className="ml-2 p-2 hover:bg-dark-100 rounded transition-colors"
                          >
                            <Copy className="w-4 h-4 text-gray-400 hover:text-white" />
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                        <div className="flex-1 min-w-0">
                          <p className="text-xs text-gray-500">Document Hash (SHA-256)</p>
                          <p className="text-white font-mono text-xs truncate">{result.certificate.documentHash}</p>
                        </div>
                        <button
                          onClick={() => copyToClipboard(result.certificate!.documentHash, 'Document Hash')}
                          className="ml-2 p-2 hover:bg-dark-100 rounded transition-colors"
                        >
                          <Copy className="w-4 h-4 text-gray-400 hover:text-white" />
                        </button>
                      </div>

                      {result.certificate.txId && (
                        <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-gray-500">Transaction Hash</p>
                            <p className="text-white font-mono text-xs truncate">{truncateHash(result.certificate.txId)}</p>
                          </div>
                          <button
                            onClick={() => copyToClipboard(result.certificate!.txId!, 'Transaction Hash')}
                            className="ml-2 p-2 hover:bg-dark-100 rounded transition-colors"
                          >
                            <Copy className="w-4 h-4 text-gray-400 hover:text-white" />
                          </button>
                        </div>
                      )}

                      {result.nft?.mintedAt && (
                        <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                          <div>
                            <p className="text-xs text-gray-500">Minted At</p>
                            <p className="text-white text-sm">{formatDate(result.nft.mintedAt)}</p>
                          </div>
                          <Clock className="w-5 h-5 text-gray-500" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Verification Timestamp */}
                  <div className="text-center pt-4 border-t border-gray-700">
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-500/10 rounded-lg">
                      <Shield className="w-4 h-4 text-green-500" />
                      <p className="text-sm text-green-400">
                        Verified on Hyperledger Fabric at{' '}
                        <span className="text-white font-medium">{formatDate(result.verifiedAt)}</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Info Box */}
        {!searched && (
          <div className="bg-dark-200 rounded-xl p-6 border border-gray-700">
            <h3 className="text-lg font-semibold text-white mb-4">How to verify a certificate</h3>
            <ol className="list-decimal list-inside space-y-3 text-gray-400">
              <li>Enter the Certificate ID, NFT Token ID, or Transaction Hash</li>
              <li>Click "Verify" to check the certificate's authenticity</li>
              <li>View the certificate details and blockchain verification status</li>
            </ol>
            <div className="mt-6 p-4 bg-dark-100 rounded-lg">
              <p className="text-sm text-gray-400">
                <span className="text-primary-400 font-medium">Note:</span> This verification is performed
                directly on the Hyperledger Fabric blockchain. The certificate's hash and status are
                cryptographically verified to ensure authenticity.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Verify;
