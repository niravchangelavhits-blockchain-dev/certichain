import React, { useEffect, useState } from 'react';
import { certificateService, nftService } from '../services/api';
import { CertificateWithNFT, NFTHistory } from '../types';
import { Award, Search, Share2, ExternalLink, Copy, Link as LinkIcon, History, ArrowRight, Clock, User, Shield, ChevronLeft, ChevronRight, Hash, Loader  } from 'lucide-react';
import CertificateCard from '../components/CertificateCard';
import IPFSImage from '../components/IPFSImage';
import toast from 'react-hot-toast';

const ITEMS_PER_PAGE = 9;

const MyCertificates: React.FC = () => {
  const [certificates, setCertificates] = useState<CertificateWithNFT[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCert, setSelectedCert] = useState<CertificateWithNFT | null>(null);
  const [historyModalData, setHistoryModalData] = useState<{ cert: CertificateWithNFT; tokenId: string } | null>(null);
  const [transferModalData, setTransferModalData] = useState<{ cert: CertificateWithNFT; tokenId: string } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchMyCertificates();
  }, []);

  const fetchMyCertificates = async () => {
    try {
      const response = await certificateService.getMyCertificates();
      console.log('API Response:', response);
      if (response.success && response.data) {
        console.log('Certificates data:', response.data);
        setCertificates(response.data);
      }
    } catch (error: any) {
      console.error('Failed to fetch certificates:', error);
      toast.error(error.message || 'Failed to fetch certificates');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async (cert: CertificateWithNFT) => {
    const verifyUrl = `${window.location.origin}/verify/${cert.certificate.certificateId}`;

    try {
      await navigator.clipboard.writeText(verifyUrl);
      toast.success('Verification link copied to clipboard!');
    } catch {
      toast.error('Failed to copy link');
    }
  };

  const filteredCertificates = certificates.filter(cert =>
    cert.certificate.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    cert.certificate.issuer.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Pagination
  const totalPages = Math.ceil(filteredCertificates.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedCertificates = filteredCertificates.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  // Reset page on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white">My Certificates</h2>
        <p className="text-gray-400">View and share your blockchain-verified certificates</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-500" />
        <input
          type="text"
          placeholder="Search your certificates..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-dark-200 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
        />
      </div>

      {/* Certificates Grid */}
      {filteredCertificates.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedCertificates.map((cert) => (
              <div key={cert.certificate.certificateId} className="relative">
                <CertificateCard
                  data={cert}
                  onView={() => setSelectedCert(cert)}
                  showActions={true}
                  nftActions={{
                    transferable: cert.nft?.transferable || false,
                    onTransfer: cert.nft?.transferable ? () => setTransferModalData({ cert, tokenId: cert.nft!.tokenId }) : undefined,
                    onHistory: cert.nft ? () => setHistoryModalData({ cert, tokenId: cert.nft!.tokenId }) : undefined,
                    onShare: () => handleShare(cert)
                  }}
                />
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 bg-dark-200 rounded-lg p-4 border border-gray-700">
              <div className="text-sm text-gray-400">
                Showing {startIndex + 1}-{Math.min(startIndex + ITEMS_PER_PAGE, filteredCertificates.length)} of {filteredCertificates.length} certificates
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-2 bg-dark-100 hover:bg-dark-100/80 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(page => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1)
                    .map((page, index, arr) => (
                      <React.Fragment key={page}>
                        {index > 0 && arr[index - 1] !== page - 1 && (
                          <span className="text-gray-500 px-1">...</span>
                        )}
                        <button
                          onClick={() => setCurrentPage(page)}
                          className={`w-10 h-10 rounded-lg text-sm font-medium transition-colors ${
                            currentPage === page
                              ? 'bg-primary-600 text-white'
                              : 'bg-dark-100 text-gray-400 hover:bg-dark-100/80'
                          }`}
                        >
                          {page}
                        </button>
                      </React.Fragment>
                    ))}
                </div>
                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-2 bg-dark-100 hover:bg-dark-100/80 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="bg-dark-200 rounded-xl p-8 text-center border border-gray-700">
          <Award className="w-16 h-16 mx-auto text-gray-600 mb-4" />
          <p className="text-gray-400">
            {searchTerm ? 'No certificates match your search.' : "You don't have any certificates yet."}
          </p>
        </div>
      )}

      {/* Certificate Detail Modal */}
      {selectedCert && (
        <CertificateDetailModal
          certificate={selectedCert}
          onClose={() => setSelectedCert(null)}
        />
      )}

      {/* NFT History Modal */}
      {historyModalData && (
        <NFTHistoryModal
          tokenId={historyModalData.tokenId}
          certificate={historyModalData.cert}
          onClose={() => setHistoryModalData(null)}
        />
      )}

      {/* NFT Transfer Modal */}
      {transferModalData && (
        <NFTTransferModal
          tokenId={transferModalData.tokenId}
          certificate={transferModalData.cert}
          onClose={() => setTransferModalData(null)}
        />
      )}
    </div>
  );
};

// Certificate Detail Modal
interface CertificateDetailModalProps {
  certificate: CertificateWithNFT;
  onClose: () => void;
}

const CertificateDetailModal: React.FC<CertificateDetailModalProps> = ({ certificate, onClose }) => {
  const { certificate: cert, nft, imageUrl } = certificate;
  const verifyUrl = `${window.location.origin}/verify/${cert.certificateId}`;

  // Debug: Log certificate data to see available fields
  console.log('Certificate data in modal:', cert);
  console.log('Certificate txId:', cert.txId);
  console.log('NFT data:', nft);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-dark-200 rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        {/* Image */}
        <div className="relative">
          <IPFSImage
            src={imageUrl || undefined}
            alt={cert.title}
            className="w-full rounded-t-xl"
            fallbackClassName="w-full aspect-[4/3] bg-dark-100 flex items-center justify-center rounded-t-xl"
          />
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 bg-dark-200/80 hover:bg-dark-200 rounded-lg text-white"
          >
            ×
          </button>
        </div>

        {/* Details */}
        <div className="p-6 space-y-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <span className="inline-block px-3 py-1 text-xs font-medium rounded-full bg-primary-600 text-white mb-2">
                {cert.type}
              </span>
              <h3 className="text-2xl font-bold text-white">{cert.title}</h3>
              <p className="text-gray-400 mt-2">{cert.description}</p>
            </div>
            <div className="ml-4 flex flex-col items-center">
              <div className="bg-dark-100 p-3 rounded-lg border border-gray-600">
                <LinkIcon className="w-8 h-8 text-primary-400" />
              </div>
              <button
                onClick={async () => {
                  await navigator.clipboard.writeText(verifyUrl);
                  toast.success('Verification link copied!');
                }}
                className="mt-2 text-xs text-primary-400 hover:text-primary-300 flex items-center"
              >
                <Copy className="w-3 h-3 mr-1" />
                Copy Link
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-dark-100 rounded-lg p-4">
              <p className="text-sm text-gray-400">Issued By</p>
              <p className="text-white font-medium">{cert.issuer.name}</p>
            </div>
            <div className="bg-dark-100 rounded-lg p-4">
              <p className="text-sm text-gray-400">Issue Date</p>
              <p className="text-white font-medium">{formatDate(cert.issuedAt)}</p>
            </div>
            <div className="bg-dark-100 rounded-lg p-4">
              <p className="text-sm text-gray-400">Status</p>
              <span className={`inline-block px-3 py-1 text-sm font-medium rounded-full ${
                cert.status === 'ACTIVE' ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'
              }`}>
                {cert.status}
              </span>
            </div>
            {nft && (
              <div className="bg-dark-100 rounded-lg p-4">
                <p className="text-sm text-gray-400">NFT Token</p>
                <p className="text-white font-mono text-sm truncate">{nft.tokenId}</p>
              </div>
            )}
          </div>

          <div className="bg-dark-100 rounded-lg p-4">
            <p className="text-sm text-gray-400 mb-2">Certificate ID</p>
            <p className="text-white font-mono text-sm break-all">{cert.certificateId}</p>
          </div>

          {/* Transaction Hash */}
          {(cert.txId || nft?.txId) && (
            <div className="bg-dark-100 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-gray-400">Transaction Hash</p>
                <button
                  onClick={async () => {
                    const txHash = cert.txId || nft?.txId;
                    await navigator.clipboard.writeText(txHash!);
                    toast.success('Transaction hash copied!');
                  }}
                  className="text-primary-400 hover:text-primary-300 text-sm flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>
              <p className="text-white font-mono text-sm break-all">{cert.txId || nft?.txId}</p>
            </div>
          )}

          {/* Document Metadata */}
          {cert.metadata && (
            <div className="bg-dark-100 rounded-lg p-4">
              <h4 className="text-white font-medium mb-4 flex items-center gap-2">
                <Award className="w-5 h-5 text-primary-400" />
                Document Metadata
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.entries(cert.metadata).map(([key, value]) => {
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
          {nft && (
            <div className="bg-dark-100 rounded-lg p-4">
              <h4 className="text-white font-medium mb-4 flex items-center gap-2">
                <User className="w-5 h-5 text-primary-400" />
                NFT Ownership Details
              </h4>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                  <span className="text-gray-400 text-sm">Type</span>
                  <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                    nft.transferable
                      ? 'bg-blue-500/20 text-blue-400'
                      : 'bg-purple-500/20 text-purple-400'
                  }`}>
                    {nft.transferable ? 'Transferable' : 'Soulbound (Non-transferable)'}
                  </span>
                </div>

                <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                  <div>
                    <p className="text-xs text-gray-500 uppercase tracking-wide">Current Owner</p>
                    <p className="text-white font-medium">{nft.ownerName || 'Unknown'}</p>
                  </div>
                  <User className="w-8 h-8 text-primary-500" />
                </div>

                <div className="flex items-center justify-between p-3 bg-dark-200 rounded-lg">
                  <span className="text-gray-400 text-sm">NFT Token ID</span>
                  <p className="text-white font-mono text-sm truncate">{nft.tokenId}</p>
                </div>
              </div>
            </div>
          )}

          <div className="flex space-x-3">
            <a
              href={verifyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 flex items-center justify-center px-4 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors"
            >
              <ExternalLink className="w-5 h-5 mr-2" />
              View Verification Page
            </a>
            <button
              onClick={async () => {
                await navigator.clipboard.writeText(verifyUrl);
                toast.success('Link copied!');
              }}
              className="px-4 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// NFT History Modal
interface NFTHistoryModalProps {
  tokenId: string;
  certificate: CertificateWithNFT;
  onClose: () => void;
}

const NFTHistoryModal: React.FC<NFTHistoryModalProps> = ({ tokenId, certificate, onClose }) => {
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<NFTHistory | null>(null);
  const [ownershipChain, setOwnershipChain] = useState<any>(null);

  useEffect(() => {
    fetchHistory();
  }, [tokenId]);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const [historyRes, chainRes] = await Promise.all([
        nftService.getTransferHistory(tokenId),
        nftService.getOwnershipChain(tokenId),
      ]);

      if (historyRes.success && historyRes.data) {
        setHistory(historyRes.data as NFTHistory);
      }
      if (chainRes.success && chainRes.data) {
        setOwnershipChain(chainRes.data);
      }
    } catch (error) {
      toast.error('Failed to load NFT history');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const truncateTxId = (txId: string) => {
    if (!txId || txId.length <= 20) return txId;
    return `${txId.substring(0, 10)}...${txId.substring(txId.length - 10)}`;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-dark-200 rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div>
            <h3 className="text-xl font-semibold text-white">NFT Transaction History</h3>
            <p className="text-sm text-gray-400 font-mono mt-1">{tokenId}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl">
            ×
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center p-12">
            <Loader className="w-8 h-8 animate-spin text-primary-500" />
          </div>
        ) : (
          <div className="p-6 space-y-6">
            {/* NFT Info */}
            <div className="bg-dark-100 rounded-lg p-4">
              <div className="flex items-start gap-4">
                {certificate.imageUrl && (
                  <img
                    src={certificate.imageUrl}
                    alt="Certificate"
                    className="w-24 h-24 object-cover rounded-lg"
                  />
                )}
                <div className="flex-1">
                  <h4 className="text-white font-medium">{certificate.certificate.title}</h4>
                  <p className="text-sm text-gray-400">{certificate.certificate.type}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      certificate.nft?.transferable
                        ? 'bg-blue-500/20 text-blue-400'
                        : 'bg-purple-500/20 text-purple-400'
                    }`}>
                      {certificate.nft?.transferable ? 'Transferable' : 'Soulbound (Non-transferable)'}
                    </span>
                    <span className="text-xs text-gray-500">
                      Transfers: {certificate.nft?.transferCount || 0}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Ownership Chain */}
            {ownershipChain && (
              <div>
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <User className="w-5 h-5 text-primary-400" />
                  Ownership Chain
                </h4>
                <div className="space-y-3">
                  {/* Current Owner */}
                  <div className="bg-dark-100 rounded-lg p-4 border-l-4 border-primary-500">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide">Current Owner</p>
                        <p className="text-white font-medium">{ownershipChain.currentOwner?.ownerName || 'Unknown'}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          <Clock className="w-3 h-3 inline mr-1" />
                          {ownershipChain.currentOwner?.ownedAt ? formatDate(ownershipChain.currentOwner.ownedAt) : 'N/A'}
                        </p>
                      </div>
                      <User className="w-8 h-8 text-primary-500" />
                    </div>
                  </div>

                  {/* Transfer Arrow if there were transfers */}
                  {(ownershipChain.transferCount || 0) > 0 && (
                    <div className="flex justify-center">
                      <ArrowRight className="w-6 h-6 text-gray-500 rotate-90" />
                    </div>
                  )}

                  {/* Original Owner (as subtitle) */}
                  <div className="bg-dark-100 rounded-lg p-4 border-l-4 border-green-500">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-gray-500 uppercase tracking-wide">Original Owner (Recipient)</p>
                        <p className="text-white font-medium">{ownershipChain.originalOwner?.ownerName || 'Unknown'}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          <Clock className="w-3 h-3 inline mr-1" />
                          {ownershipChain.originalOwner?.ownedAt ? formatDate(ownershipChain.originalOwner.ownedAt) : 'N/A'}
                        </p>
                      </div>
                      <Shield className="w-8 h-8 text-green-500" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Transfer Records */}
            {history?.transferRecords && history.transferRecords.length > 0 && (
              <div>
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <History className="w-5 h-5 text-primary-400" />
                  Transfer History
                </h4>
                <div className="space-y-2">
                  {history.transferRecords.map((record, index) => (
                    <div key={record.recordId} className="bg-dark-100 rounded-lg p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 bg-dark-200 rounded-full flex items-center justify-center text-xs text-gray-400">
                            #{index + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2 text-sm">
                              <span className="text-gray-400">{record.fromOwnerName}</span>
                              <ArrowRight className="w-4 h-4 text-primary-400" />
                              <span className="text-white font-medium">{record.toOwnerName}</span>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">
                              <Clock className="w-3 h-3 inline mr-1" />
                              {formatDate(record.transferAt)}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={async () => {
                            await navigator.clipboard.writeText(record.txId);
                            toast.success('Transaction ID copied!');
                          }}
                          className="text-xs text-gray-500 hover:text-white flex items-center gap-1"
                          title="Copy Transaction ID"
                        >
                          <Hash className="w-3 h-3" />
                          {truncateTxId(record.txId)}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Blockchain History */}
            {history?.blockchainHistory && history.blockchainHistory.length > 0 && (
              <div>
                <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-primary-400" />
                  Blockchain Audit Trail
                </h4>
                <div className="space-y-2">
                  {history.blockchainHistory.map((entry: any, index: number) => (
                    <div key={index} className="bg-dark-100 rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${
                            entry.isDelete ? 'bg-red-500' : 'bg-green-500'
                          }`}></span>
                          <span className="text-xs text-gray-400">
                            {entry.isDelete ? 'Deleted' : 'Updated'}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatDate(entry.timestamp)}
                          </span>
                        </div>
                        <button
                          onClick={async () => {
                            await navigator.clipboard.writeText(entry.txId);
                            toast.success('Transaction ID copied!');
                          }}
                          className="text-xs text-gray-500 hover:text-primary-400 flex items-center gap-1"
                        >
                          <Hash className="w-3 h-3" />
                          {truncateTxId(entry.txId)}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Certificate Info */}
            <div>
              <h4 className="text-white font-medium mb-3 flex items-center gap-2">
                <Award className="w-5 h-5 text-primary-400" />
                Certificate Details
              </h4>
              <div className="bg-dark-100 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-400 text-sm">Certificate ID:</span>
                  <span className="text-white text-sm font-mono">{certificate.certificate.certificateId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400 text-sm">NFT Token ID:</span>
                  <span className="text-white text-sm font-mono">{tokenId}</span>
                </div>
                {certificate.certificate.txId && (
                  <div className="flex justify-between">
                    <span className="text-gray-400 text-sm">Mint Transaction:</span>
                    <button
                      onClick={async () => {
                        await navigator.clipboard.writeText(certificate.certificate.txId!);
                        toast.success('Transaction ID copied!');
                      }}
                      className="text-primary-400 text-sm font-mono hover:text-primary-300"
                    >
                      {truncateTxId(certificate.certificate.txId)}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// NFT Transfer Modal
interface NFTTransferModalProps {
  tokenId: string;
  certificate: CertificateWithNFT;
  onClose: () => void;
}

const NFTTransferModal: React.FC<NFTTransferModalProps> = ({ tokenId, certificate, onClose }) => {
  const [loading, setLoading] = useState(false);
  const [newOwnerId, setNewOwnerId] = useState('');
  const [newOwnerName, setNewOwnerName] = useState('');
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  // Fetch available users when modal opens
  useEffect(() => {
    if (tokenId) {
      fetchAvailableUsers();
    }
  }, [tokenId]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.user-dropdown-container')) {
        setShowUserDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchAvailableUsers = async () => {
    console.log('Fetching available users...');
    setLoadingUsers(true);
    try {
      const response = await fetch('/api/users/available', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      
      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers);
      
      if (response.ok) {
        const data = await response.json();
        console.log('Response data:', data);
        setAvailableUsers(data.success ? data.data : []);
      } else {
        console.error('Failed to fetch users:', response.statusText);
        console.error('Response body:', await response.text());
        setAvailableUsers([]);
      }
    } catch (error) {
      console.error('Failed to fetch users:', error);
      setAvailableUsers([]);
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleUserSelect = (user: any) => {
    console.log('User selected:', user);
    setNewOwnerId(user.userId);
    setNewOwnerName(user.name);
    setShowUserDropdown(false);
  };

  const handleTransfer = async () => {
    if (!newOwnerId.trim() || !newOwnerName.trim()) {
      toast.error('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      const response = await nftService.transfer(tokenId, newOwnerId.trim(), newOwnerName.trim());
      
      if (response.success) {
        toast.success('NFT transferred successfully!');
        onClose();
        // Refresh certificates to show updated ownership
        window.location.reload();
      } else {
        toast.error(response.message || 'Transfer failed');
      }
    } catch (error: any) {
      toast.error(error.message || 'Transfer failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-dark-200 rounded-xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <div>
            <h3 className="text-xl font-semibold text-white">Transfer NFT</h3>
            <p className="text-sm text-gray-400 font-mono mt-1">{tokenId}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl">
            ×
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Certificate Info */}
          <div className="bg-dark-100 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <IPFSImage
                src={certificate.imageUrl || undefined}
                alt="Certificate"
                className="w-16 h-16 object-cover rounded-lg"
                fallbackClassName="w-16 h-16 bg-dark-200 flex items-center justify-center rounded-lg"
              />
              <div className="flex-1">
                <h4 className="text-white font-medium">{certificate.certificate.title}</h4>
                <p className="text-sm text-gray-400">{certificate.certificate.type}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="px-2 py-1 text-xs font-medium rounded-full bg-blue-500/20 text-blue-400">
                    Transferable
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Transfer Form */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">
                New Owner ID
              </label>
              <div className="relative user-dropdown-container">
                <input
                  type="text"
                  value={newOwnerId}
                  onChange={(e) => {
                    setNewOwnerId(e.target.value);
                    setShowUserDropdown(true);
                  }}
                  onFocus={() => setShowUserDropdown(true)}
                  placeholder="Enter new owner's user ID or select from list"
                  className="w-full px-4 py-2 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
                />
                                
                {/* User Dropdown */}
                {showUserDropdown && (
                  <div className="absolute z-10 w-full mt-1 bg-dark-200 border border-gray-600 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                    {loadingUsers ? (
                      <div className="p-3 text-center text-gray-400">
                        <Loader className="w-4 h-4 animate-spin mx-auto" />
                        Loading users...
                      </div>
                    ) : availableUsers.length > 0 ? (
                      availableUsers.map((user, index) => (
                        <button
                          key={index}
                          onClick={() => handleUserSelect(user)}
                          className="w-full px-4 py-2 text-left hover:bg-dark-100 transition-colors flex items-center justify-between group"
                        >
                          <div>
                            <div className="text-white font-medium">{user.name}</div>
                            <div className="text-sm text-gray-400">{user.userId}</div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-gray-400 group-hover:text-primary-500" />
                        </button>
                      ))
                    ) : (
                      <div className="p-3 text-center text-gray-400">
                        No users found
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">
                New Owner Name
              </label>
              <input
                type="text"
                value={newOwnerName}
                onChange={(e) => setNewOwnerName(e.target.value)}
                placeholder="Enter new owner's full name"
                className="w-full px-4 py-2 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
              />
            </div>
          </div>

          {/* Warning */}
          <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
            <p className="text-sm text-yellow-400">
              ⚠️ This action is irreversible. Once transferred, you will no longer own this NFT.
            </p>
          </div>

          {/* Actions */}
          <div className="flex space-x-3 pt-4">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              onClick={handleTransfer}
              className="flex-1 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={loading || !newOwnerId.trim() || !newOwnerName.trim()}
            >
              {loading ? (
                <div className="flex items-center justify-center">
                  <Loader className="w-4 h-4 animate-spin mr-2" />
                  Transferring...
                </div>
              ) : (
                'Transfer NFT'
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MyCertificates;
