import React, { useEffect, useState } from 'react';
import { certificateService, userService, templateService } from '../services/api';
import { CertificateWithNFT, User, Template, IssueCertificateForm, CertificateType } from '../types';
import { Award, Plus, Search, X, Loader, FileText, ChevronLeft, ChevronRight, Check, Eye } from 'lucide-react';
import CertificateCard from '../components/CertificateCard';
import toast from 'react-hot-toast';

const ITEMS_PER_PAGE = 9;

const Certificates: React.FC = () => {
  const [certificates, setCertificates] = useState<CertificateWithNFT[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'revoked'>('all');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchCertificates();
  }, []);

  const fetchCertificates = async () => {
    try {
      const response = await certificateService.getByIssuer();
      if (response.success && response.data) {
        console.log('Certificates Page - Certs from API:', response.data);
        // Convert to CertificateWithNFT format and fetch NFT data for each certificate
        const certsWithNFT: CertificateWithNFT[] = await Promise.all(
          response.data.map(async (cert: any) => {
            let nft = null;
            let imageUrl = null;
            
            try {
              console.log('Fetching NFT for certificate:', cert.certificateId);
              // Try to get NFT for this certificate
              const nftResponse = await fetch(`/api/nfts/certificate/${cert.certificateId}`, {
                headers: {
                  'Authorization': `Bearer ${localStorage.getItem('token')}`,
                },
              });
              
              if (nftResponse.ok) {
                const nftData = await nftResponse.json();
                console.log('NFT Response for', cert.certificateId, ':', nftData);
                if (nftData.success && nftData.data) {
                  nft = nftData.data.nft;
                  imageUrl = nftData.data.imageUrl;
                  console.log('Set imageUrl for', cert.certificateId, ':', imageUrl);
                }
              }
            } catch (error) {
              console.error('Failed to fetch NFT for', cert.certificateId, ':', error);
            }
            
            const result = {
              certificate: cert,
              nft,
              imageUrl,
            };
            console.log('Final result for', cert.certificateId, ':', result);
            return result;
          })
        );
        console.log('Final certsWithNFT array:', certsWithNFT);
        setCertificates(certsWithNFT);
      }
    } catch (error) {
      toast.error('Failed to load certificates');
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async (certificateId: string) => {
    if (!confirm('Are you sure you want to revoke this certificate? This action cannot be undone.')) {
      return;
    }

    try {
      const response = await certificateService.revoke(certificateId);
      if (response.success) {
        toast.success('Certificate revoked successfully');
        fetchCertificates();
      } else {
        toast.error(response.message || 'Failed to revoke certificate');
      }
    } catch (error) {
      toast.error('Failed to revoke certificate');
    }
  };

  const filteredCertificates = certificates.filter(cert => {
    const matchesSearch = cert.certificate.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      cert.certificate.recipient.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filter === 'all' ||
      (filter === 'active' && cert.certificate.status === 'ACTIVE') ||
      (filter === 'revoked' && cert.certificate.status === 'REVOKED');
    return matchesSearch && matchesFilter;
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredCertificates.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedCertificates = filteredCertificates.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filter]);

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
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Certificates</h2>
          <p className="text-gray-400">Manage and issue blockchain-verified certificates</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors"
        >
          <Plus className="w-5 h-5 mr-2" />
          Issue Certificate
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-500" />
          <input
            type="text"
            placeholder="Search certificates..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-dark-200 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
          />
        </div>
        <div className="flex gap-2">
          {(['all', 'active', 'revoked'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg capitalize ${
                filter === f
                  ? 'bg-primary-600 text-white'
                  : 'bg-dark-200 text-gray-400 hover:bg-dark-100'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Certificates Grid */}
      {filteredCertificates.length > 0 ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedCertificates.map((cert) => (
              <CertificateCard
                key={cert.certificate.certificateId}
                data={cert}
                onRevoke={() => handleRevoke(cert.certificate.certificateId)}
              />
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

                {/* Page Numbers */}
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter(page => {
                      // Show first, last, and pages around current
                      return page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1;
                    })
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
          <p className="text-gray-400">No certificates found</p>
        </div>
      )}

      {/* Issue Certificate Modal */}
      {showModal && (
        <IssueCertificateModal
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            setShowModal(false);
            fetchCertificates();
          }}
        />
      )}
    </div>
  );
};

// Issue Certificate Modal
interface IssueCertificateModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

const IssueCertificateModal: React.FC<IssueCertificateModalProps> = ({ onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [owners, setOwners] = useState<User[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [recipientMode, setRecipientMode] = useState<'select' | 'manual'>('select');
  const [formData, setFormData] = useState<IssueCertificateForm>({
    type: 'COURSE',
    customType: '',
    title: '',
    description: '',
    recipientId: '',
    recipientName: '',
    recipientEmail: '',
    templateId: '',
    transferable: false,
    metadata: {},
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [ownersRes, templatesRes] = await Promise.all([
        userService.getOwnerUsers(),
        templateService.getMyTemplates(),
      ]);

      if (ownersRes.success && ownersRes.data) {
        setOwners(ownersRes.data);
      }
      if (templatesRes.success && templatesRes.data) {
        setTemplates(templatesRes.data);
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  };

  const handleRecipientChange = (userId: string) => {
    const owner = owners.find(o => o.userId === userId);
    if (owner) {
      setFormData({
        ...formData,
        recipientId: owner.userId,
        recipientName: owner.name,
        recipientEmail: owner.email,
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await certificateService.issue(formData);
      if (response.success) {
        toast.success('Certificate issued successfully!');
        onSuccess();
      } else {
        toast.error(response.message || 'Failed to issue certificate');
      }
    } catch (error) {
      toast.error('Failed to issue certificate');
    } finally {
      setLoading(false);
    }
  };

  const certificateTypes: CertificateType[] = [
    'DEGREE', 'COURSE', 'EVENT', 'PARTICIPATION',
    'PROPERTY', 'CONTRACT', 'LEGAL', 'IDENTITY', 'OTHER'
  ];

  const typeLabels: Record<CertificateType, string> = {
    DEGREE: 'Academic Degree',
    COURSE: 'Course Completion',
    EVENT: 'Event Attendance',
    PARTICIPATION: 'Participation',
    PROPERTY: 'Property Document',
    CONTRACT: 'Contract',
    LEGAL: 'Legal Document',
    IDENTITY: 'Identity Document',
    OTHER: 'Other (Custom)',
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-dark-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <h3 className="text-xl font-semibold text-white">Issue New Certificate</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Type */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Document Type
            </label>
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as CertificateType, customType: '' })}
              className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-primary-500"
            >
              {certificateTypes.map((type) => (
                <option key={type} value={type}>{typeLabels[type]}</option>
              ))}
            </select>
          </div>

          {/* Custom Type Input - Only shown when OTHER is selected */}
          {formData.type === 'OTHER' && (
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">
                Custom Type Name
              </label>
              <input
                type="text"
                value={formData.customType || ''}
                onChange={(e) => setFormData({ ...formData, customType: e.target.value })}
                required
                placeholder="e.g., Employment Verification, Medical Record, etc."
                className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
              />
            </div>
          )}

          {/* Transferable Option */}
          <div className="bg-dark-100 rounded-lg p-4 border border-gray-600">
            <div className="flex items-start space-x-3">
              <input
                type="checkbox"
                id="transferable"
                checked={formData.transferable || false}
                onChange={(e) => setFormData({ ...formData, transferable: e.target.checked })}
                className="mt-1 w-5 h-5 rounded border-gray-600 bg-dark-200 text-primary-600 focus:ring-primary-500"
              />
              <div>
                <label htmlFor="transferable" className="text-white font-medium cursor-pointer">
                  Transferable NFT
                </label>
                <p className="text-sm text-gray-400 mt-1">
                  {formData.transferable
                    ? 'The recipient can transfer this certificate/document to others. Recipient name will NOT be embedded in the image.'
                    : 'This is a Soulbound NFT - it cannot be transferred and is permanently bound to the recipient.'}
                </p>
              </div>
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Title
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              placeholder="e.g., Blockchain Fundamentals Course"
              className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              required
              rows={3}
              placeholder="Describe what this certificate represents..."
              className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
            />
          </div>

          {/* Recipient */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-gray-400">
                Recipient
              </label>
              {owners.length > 0 && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRecipientMode('select');
                      setFormData({ ...formData, recipientId: '', recipientName: '', recipientEmail: '' });
                    }}
                    className={`text-xs px-3 py-1 rounded ${
                      recipientMode === 'select'
                        ? 'bg-primary-600 text-white'
                        : 'bg-dark-100 text-gray-400 hover:bg-dark-100/80'
                    }`}
                  >
                    Select User
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRecipientMode('manual');
                      setFormData({ ...formData, recipientId: '', recipientName: '', recipientEmail: '' });
                    }}
                    className={`text-xs px-3 py-1 rounded ${
                      recipientMode === 'manual'
                        ? 'bg-primary-600 text-white'
                        : 'bg-dark-100 text-gray-400 hover:bg-dark-100/80'
                    }`}
                  >
                    Enter Manually
                  </button>
                </div>
              )}
            </div>

            {recipientMode === 'select' && owners.length > 0 ? (
              <select
                value={formData.recipientId}
                onChange={(e) => handleRecipientChange(e.target.value)}
                required
                className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white focus:outline-none focus:border-primary-500"
              >
                <option value="">Select a recipient...</option>
                {owners.map((owner) => (
                  <option key={owner.userId} value={owner.userId}>
                    {owner.name} ({owner.email})
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-3">
                <input
                  type="text"
                  value={formData.recipientName}
                  onChange={(e) => setFormData({ ...formData, recipientName: e.target.value })}
                  required
                  placeholder="Recipient Name"
                  className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
                />
                <input
                  type="email"
                  value={formData.recipientEmail}
                  onChange={(e) => setFormData({ ...formData, recipientEmail: e.target.value })}
                  required
                  placeholder="Recipient Email"
                  className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
                />
                <p className="text-xs text-gray-500">
                  Entering email manually will link the certificate to the user when they register with this email.
                </p>
              </div>
            )}
          </div>

          {/* Template Selection Grid */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">
              Select Template
            </label>
            <div className="grid grid-cols-2 gap-3 max-h-64 overflow-y-auto p-1">
              {/* Default Template Option */}
              <div
                onClick={() => setFormData({ ...formData, templateId: '' })}
                className={`relative cursor-pointer rounded-lg border-2 transition-all ${
                  !formData.templateId
                    ? 'border-primary-500 bg-primary-500/10'
                    : 'border-gray-600 hover:border-gray-500'
                }`}
              >
                <div className="aspect-[4/3] bg-gradient-to-br from-gray-100 to-gray-200 rounded-t flex items-center justify-center">
                  <div className="text-center">
                    <FileText className="w-10 h-10 mx-auto text-gray-500 mb-1" />
                    <span className="text-xs text-gray-600">Default</span>
                  </div>
                </div>
                <div className="p-2 bg-dark-100 rounded-b">
                  <p className="text-xs text-white font-medium truncate">Default Template</p>
                  <p className="text-xs text-gray-500">Built-in professional design</p>
                </div>
                {!formData.templateId && (
                  <div className="absolute top-2 right-2 w-6 h-6 bg-primary-500 rounded-full flex items-center justify-center">
                    <Check className="w-4 h-4 text-white" />
                  </div>
                )}
              </div>

              {/* Custom Templates */}
              {templates.map((template) => (
                <div
                  key={template.templateId}
                  onClick={() => setFormData({ ...formData, templateId: template.templateId })}
                  className={`relative cursor-pointer rounded-lg border-2 transition-all ${
                    formData.templateId === template.templateId
                      ? 'border-primary-500 bg-primary-500/10'
                      : 'border-gray-600 hover:border-gray-500'
                  }`}
                >
                  <div className="aspect-[4/3] bg-white rounded-t overflow-hidden">
                    {template.svgUrl ? (
                      <img
                        src={template.svgUrl}
                        alt={template.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gray-100">
                        <FileText className="w-10 h-10 text-gray-400" />
                      </div>
                    )}
                  </div>
                  <div className="p-2 bg-dark-100 rounded-b">
                    <p className="text-xs text-white font-medium truncate">{template.name}</p>
                    <p className="text-xs text-gray-500 truncate">{template.description || 'Custom template'}</p>
                  </div>
                  {formData.templateId === template.templateId && (
                    <div className="absolute top-2 right-2 w-6 h-6 bg-primary-500 rounded-full flex items-center justify-center">
                      <Check className="w-4 h-4 text-white" />
                    </div>
                  )}
                  {/* Preview button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (template.svgUrl) {
                        window.open(template.svgUrl, '_blank');
                      }
                    }}
                    className="absolute top-2 left-2 w-6 h-6 bg-dark-200/80 hover:bg-dark-200 rounded-full flex items-center justify-center transition-colors"
                    title="Preview full size"
                  >
                    <Eye className="w-3 h-3 text-white" />
                  </button>
                </div>
              ))}
            </div>

            {/* Selected Template Info */}
            {formData.templateId && (
              <div className="mt-3 p-3 bg-dark-100 rounded-lg border border-gray-600">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-primary-400" />
                  <span className="text-sm text-white">
                    Selected: {templates.find(t => t.templateId === formData.templateId)?.name || 'Custom Template'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 bg-primary-600 hover:bg-primary-700 disabled:bg-primary-800 text-white rounded-lg transition-colors flex items-center"
            >
              {loading ? (
                <>
                  <Loader className="w-5 h-5 mr-2 animate-spin" />
                  Issuing...
                </>
              ) : (
                'Issue Certificate'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Certificates;
