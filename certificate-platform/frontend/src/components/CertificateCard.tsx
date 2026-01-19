import React from 'react';
import { CertificateWithNFT } from '../types';
import { Calendar, User, Building, ExternalLink, AlertCircle, Link as LinkIcon, Send, History, Share2 } from 'lucide-react';
import IPFSImage from './IPFSImage';

interface CertificateCardProps {
  data: CertificateWithNFT;
  onView?: () => void;
  onRevoke?: () => void;
  showActions?: boolean;
  nftActions?: {
    transferable: boolean;
    onTransfer?: () => void;
    onHistory?: () => void;
    onShare?: () => void;
  };
}

const CertificateCard: React.FC<CertificateCardProps> = ({
  data,
  onView,
  onRevoke,
  showActions = true,
  nftActions,
}) => {
  const { certificate, nft, imageUrl } = data;
  const isRevoked = certificate.status === 'REVOKED';

  console.log('CertificateCard - imageUrl:', imageUrl);
  console.log('CertificateCard - certificate:', certificate);

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      COURSE: 'bg-blue-500',
      DEGREE: 'bg-purple-500',
      EVENT: 'bg-green-500',
      PARTICIPATION: 'bg-yellow-500',
      CUSTOM: 'bg-gray-500',
    };
    return colors[type] || colors.CUSTOM;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div
      className={`bg-dark-200 rounded-xl overflow-hidden border ${
        isRevoked ? 'border-red-500/50' : 'border-gray-700'
      } hover:border-primary-500/50 transition-colors`}
    >
      {/* Certificate Image */}
      <div className="relative aspect-[4/3] bg-dark-100">
        <IPFSImage
          key={`${certificate.certificateId}-${imageUrl}`}
          src={imageUrl || undefined}
          alt={certificate.title}
          className={`w-full h-full object-cover ${isRevoked ? 'opacity-50 grayscale' : ''}`}
          fallbackClassName="w-full h-full flex items-center justify-center"
        />

        {/* Status badge */}
        <div className="absolute top-3 right-3">
          <span
            className={`px-3 py-1 text-xs font-medium rounded-full ${
              isRevoked ? 'bg-red-500 text-white' : 'bg-green-500 text-white'
            }`}
          >
            {certificate.status}
          </span>
        </div>

        {/* Type badge */}
        <div className="absolute top-3 left-3">
          <span className={`px-3 py-1 text-xs font-medium rounded-full text-white ${getTypeColor(certificate.type)}`}>
            {certificate.type}
          </span>
        </div>

        {/* Revoked overlay */}
        {isRevoked && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <div className="flex items-center space-x-2 text-red-500">
              <AlertCircle className="w-8 h-8" />
              <span className="text-xl font-bold">REVOKED</span>
            </div>
          </div>
        )}
      </div>

      {/* Certificate Details */}
      <div className="p-4 space-y-3">
        <h3 className="text-lg font-semibold text-white truncate">{certificate.title}</h3>
        <p className="text-sm text-gray-400 line-clamp-2">{certificate.description}</p>

        <div className="space-y-2 text-sm">
          <div className="flex items-center text-gray-400">
            <User className="w-4 h-4 mr-2" />
            <span className="truncate">{certificate.recipient.name}</span>
          </div>
          <div className="flex items-center text-gray-400">
            <Building className="w-4 h-4 mr-2" />
            <span className="truncate">{certificate.issuer.name}</span>
          </div>
          <div className="flex items-center text-gray-400">
            <Calendar className="w-4 h-4 mr-2" />
            <span>{formatDate(certificate.issuedAt)}</span>
          </div>
        </div>

        {/* NFT Info */}
        {nft && (
          <div className="pt-3 border-t border-gray-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500">NFT Token</p>
                <p className="text-sm text-primary-400 font-mono truncate" style={{ maxWidth: '150px' }}>
                  {nft.tokenId}
                </p>
              </div>
              <div className="flex items-center text-gray-400">
                <LinkIcon className="w-4 h-4 mr-1" />
                <span className="text-xs">Verify</span>
              </div>
            </div>
            <div className="flex items-center justify-between mt-2">
              <div>
                <p className="text-xs text-gray-500">Current Owner</p>
                <p className="text-sm text-white font-medium truncate">{nft.ownerName || 'Unknown'}</p>
              </div>
              <div className="flex items-center text-gray-400">
                <User className="w-4 h-4 mr-1" />
                <span className="text-xs">Owner</span>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        {showActions && (
          <div className="flex space-x-2 pt-3">
            {onView && (
              <button
                onClick={onView}
                className="flex-1 flex items-center justify-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors"
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                View
              </button>
            )}
            {onRevoke && !isRevoked && (
              <button
                onClick={onRevoke}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors"
              >
                Revoke
              </button>
            )}
          </div>
        )}

        {/* NFT Actions */}
        {nftActions && (
          <div className="flex gap-2 pt-3 border-t border-gray-700">
            {nftActions.transferable && nftActions.onTransfer && (
              <button
                onClick={nftActions.onTransfer}
                className="flex-1 flex items-center justify-center px-3 py-2 bg-dark-100 hover:bg-dark-50 rounded-lg transition-colors text-xs"
                title="Transfer NFT"
              >
                <Send className="w-3 h-3 mr-1" />
                Transfer
              </button>
            )}
            {nftActions.onHistory && (
              <button
                onClick={nftActions.onHistory}
                className="flex-1 flex items-center justify-center px-3 py-2 bg-dark-100 hover:bg-dark-50 rounded-lg transition-colors text-xs"
                title="View NFT history"
              >
                <History className="w-3 h-3 mr-1" />
                History
              </button>
            )}
            {nftActions.onShare && (
              <button
                onClick={nftActions.onShare}
                className="flex-1 flex items-center justify-center px-3 py-2 bg-dark-100 hover:bg-dark-50 rounded-lg transition-colors text-xs"
                title="Share verification link"
              >
                <Share2 className="w-3 h-3 mr-1" />
                Share
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default CertificateCard;
