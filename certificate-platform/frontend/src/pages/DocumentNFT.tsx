import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileJson, Code, Eye, Check, Loader, AlertCircle, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import { documentService, userService } from '../services/api';
import { User } from '../types';

interface DocumentMetadata {
  docImageURL: string;
  docPDFURL?: string;
  [key: string]: unknown;
}

// Suggested fields for 7/12 Satbara document
const SATBARA_FIELDS = [
  'docImageURL',
  'docPDFURL',
  'districtName',
  'talukaName',
  'villageName',
  'villageCode',
  'GatNumber',
  'khatedar',
  'occupancyType',
  'khataNumber',
  'Ferfar',
  'totalArea',
  'landClassification',
  'encumbrances',
  'pendingLitigations',
  'lastMutationNumber',
  'digitalSignature',
];

const DocumentNFT: React.FC = () => {
  const [inputMode, setInputMode] = useState<'upload' | 'manual'>('upload');
  const [jsonContent, setJsonContent] = useState<string>('');
  const [parsedMetadata, setParsedMetadata] = useState<DocumentMetadata | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentDescription, setDocumentDescription] = useState('');
  const [transferable, setTransferable] = useState(false);

  // Recipient state
  const [owners, setOwners] = useState<User[]>([]);
  const [recipientMode, setRecipientMode] = useState<'select' | 'manual'>('select');
  const [selectedRecipientId, setSelectedRecipientId] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch users on component mount
  useEffect(() => {
    fetchOwners();
  }, []);

  const fetchOwners = async () => {
    try {
      const response = await userService.getOwnerUsers();
      if (response.success && response.data) {
        setOwners(response.data);
      }
    } catch (error) {
      console.error('Failed to fetch owners:', error);
    }
  };

  // Helper function to convert Google Drive URL to direct download URL
  const getDirectPDFUrl = (url: string): string => {
    if (url.includes('drive.google.com')) {
      const fileId = url.match(/\/d\/([a-zA-Z0-9_-]+)/)?.[1];
      if (fileId) {
        return `https://drive.google.com/uc?export=download&id=${fileId}`;
      }
    }
    return url;
  };

  // Helper function to generate PDF thumbnail URL
  const getPDFThumbnailUrl = (url: string): string => {
    const directUrl = getDirectPDFUrl(url);
    // Use a PDF thumbnail service (you can replace with your own service)
    return `https://r.jina.ai/http://${directUrl.replace(/^https?:\/\//, '')}`;
  };

  // Handle recipient selection from dropdown
  const handleRecipientChange = (userId: string) => {
    const owner = owners.find(o => o.userId === userId);
    if (owner) {
      setSelectedRecipientId(owner.userId);
      setRecipientName(owner.name);
      setRecipientEmail(owner.email);
    }
  };

  // Sample JSON template
  const sampleJson = JSON.stringify({
    docImageURL: 'https://example.com/document.png',
    docPDFURL: 'https://example.com/document.pdf',
    districtName: 'Pune',
    talukaName: 'Haveli',
    villageName: 'Kothrud',
    villageCode: '123456',
    GatNumber: '45',
    khatedar: 'John Doe',
    occupancyType: 'Owner',
    khataNumber: 'KH-2024-001',
    Ferfar: 'FR-2024-001',
    totalArea: '2.5 Acres',
    landClassification: 'Agricultural',
    encumbrances: 'None',
    pendingLitigations: 'None',
    lastMutationNumber: 'MUT-2024-100',
    digitalSignature: 'DS-VALID-2024',
  }, null, 2);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      toast.error('Please upload a JSON file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      setJsonContent(content);
      parseJson(content);
    };
    reader.onerror = () => {
      toast.error('Failed to read file');
    };
    reader.readAsText(file);
  };

  const parseJson = (content: string) => {
    setParseError(null);
    setParsedMetadata(null);

    if (!content.trim()) {
      return;
    }

    try {
      const parsed = JSON.parse(content);

      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        setParseError('JSON must be an object with key-value pairs');
        return;
      }

      // Validate docImageURL is present
      if (!parsed.docImageURL) {
        setParseError('docImageURL is required in the metadata');
        return;
      }

      setParsedMetadata(parsed as DocumentMetadata);
      setIsPreviewOpen(true);
    } catch (error) {
      setParseError(`Invalid JSON: ${(error as Error).message}`);
    }
  };

  const handleManualInputChange = (value: string) => {
    setJsonContent(value);
    // Debounce parsing
    const timeoutId = setTimeout(() => {
      parseJson(value);
    }, 500);
    return () => clearTimeout(timeoutId);
  };

  const handleSubmit = async () => {
    if (!parsedMetadata) {
      toast.error('Please provide valid metadata');
      return;
    }

    if (!documentTitle.trim()) {
      toast.error('Document title is required');
      return;
    }

    if (!recipientName.trim() || !recipientEmail.trim()) {
      toast.error('Recipient details are required');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await documentService.createNFT({
        title: documentTitle,
        description: documentDescription || `NFT for ${documentTitle}`,
        metadata: parsedMetadata,
        transferable,
        recipientName,
        recipientEmail,
      });

      if (response.success) {
        toast.success('Document NFT created successfully!');
        // Show verification info
        if (response.data?.verification) {
          const certId = response.data.verification.certificateId;
          const tokenId = response.data.verification.tokenId;
          const verifyUrl = response.data.verification.verifyUrl;
          
          // Get transaction hash from certificate or NFT data
          const txHash = response.data?.certificate?.txId || response.data?.nft?.txId;
          
          // Show Certificate ID
          toast.success(`Certificate ID: ${certId}`, {
            duration: 5000,
          });
          
          // Show NFT Token ID
          toast.success(`NFT Token ID: ${tokenId}`, {
            duration: 5000,
          });
          
          // Show Transaction Hash if available
          if (txHash) {
            toast.success(`Transaction Hash: ${txHash}`, {
              duration: 5000,
            });
            
            // Copy transaction hash to clipboard
            navigator.clipboard.writeText(txHash);
            toast.success('Transaction hash copied to clipboard!', {
              duration: 3000,
            });
          }
          
          // Show verification URL
          toast.success(`Verification URL: ${verifyUrl}`, {
            duration: 5000,
          });
        }
        // Reset form
        setJsonContent('');
        setParsedMetadata(null);
        setDocumentTitle('');
        setDocumentDescription('');
        setSelectedRecipientId('');
        setRecipientName('');
        setRecipientEmail('');
        setTransferable(false);
        setIsPreviewOpen(false);
      } else {
        toast.error(response.message || 'Failed to create document NFT');
      }
    } catch (error) {
      toast.error('Failed to create document NFT');
      console.error('Error:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const loadSampleJson = () => {
    setJsonContent(sampleJson);
    parseJson(sampleJson);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white">Document</h2>
        <p className="text-gray-400">Create NFT for land records (7/12 Satbara) and other documents using JSON metadata</p>
      </div>

      {/* Input Mode Toggle */}
      <div className="flex gap-4">
        <button
          onClick={() => setInputMode('upload')}
          className={`flex items-center px-4 py-2 rounded-lg transition-colors ${
            inputMode === 'upload'
              ? 'bg-primary-600 text-white'
              : 'bg-dark-200 text-gray-400 hover:bg-dark-100'
          }`}
        >
          <Upload className="w-5 h-5 mr-2" />
          Upload JSON File
        </button>
        <button
          onClick={() => setInputMode('manual')}
          className={`flex items-center px-4 py-2 rounded-lg transition-colors ${
            inputMode === 'manual'
              ? 'bg-primary-600 text-white'
              : 'bg-dark-200 text-gray-400 hover:bg-dark-100'
          }`}
        >
          <Code className="w-5 h-5 mr-2" />
          Write JSON Manually
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column - Input */}
        <div className="space-y-6">
          {/* Document Details Card */}
          <div className="bg-dark-200 rounded-xl p-6 border border-gray-700">
            <h3 className="text-lg font-semibold text-white mb-4">Document Details</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Document Title *
                </label>
                <input
                  type="text"
                  value={documentTitle}
                  onChange={(e) => setDocumentTitle(e.target.value)}
                  placeholder="e.g., 7/12 Satbara Extract - Kothrud"
                  className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-2">
                  Description (Optional)
                </label>
                <textarea
                  value={documentDescription}
                  onChange={(e) => setDocumentDescription(e.target.value)}
                  rows={2}
                  placeholder="Brief description of the document..."
                  className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
                />
              </div>

              {/* Recipient Selection */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-400">
                    Recipient *
                  </label>
                  {owners.length > 0 && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRecipientMode('select');
                          setSelectedRecipientId('');
                          setRecipientName('');
                          setRecipientEmail('');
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
                          setSelectedRecipientId('');
                          setRecipientName('');
                          setRecipientEmail('');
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
                    value={selectedRecipientId}
                    onChange={(e) => handleRecipientChange(e.target.value)}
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
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Recipient Name"
                      className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
                    />
                    <input
                      type="email"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      placeholder="Recipient Email"
                      className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
                    />
                    <p className="text-xs text-gray-500">
                      Entering email manually will link the document to the user when they register with this email.
                    </p>
                  </div>
                )}
              </div>

              {/* Transferable Option */}
              <div className="bg-dark-100 rounded-lg p-4 border border-gray-600">
                <div className="flex items-start space-x-3">
                  <input
                    type="checkbox"
                    id="transferable"
                    checked={transferable}
                    onChange={(e) => setTransferable(e.target.checked)}
                    className="mt-1 w-5 h-5 rounded border-gray-600 bg-dark-200 text-primary-600 focus:ring-primary-500"
                  />
                  <div>
                    <label htmlFor="transferable" className="text-white font-medium cursor-pointer">
                      Transferable NFT
                    </label>
                    <p className="text-sm text-gray-400 mt-1">
                      {transferable
                        ? 'This document NFT can be transferred to others.'
                        : 'This is a Soulbound NFT - permanently bound to the owner.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* JSON Input Card */}
          <div className="bg-dark-200 rounded-xl p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">
                {inputMode === 'upload' ? 'Upload JSON Metadata' : 'Enter JSON Metadata'}
              </h3>
              <button
                onClick={loadSampleJson}
                className="text-sm text-primary-400 hover:text-primary-300"
              >
                Load Sample
              </button>
            </div>

            {inputMode === 'upload' ? (
              <div className="space-y-4">
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center cursor-pointer hover:border-primary-500 transition-colors"
                >
                  <FileJson className="w-12 h-12 mx-auto text-gray-500 mb-3" />
                  <p className="text-gray-400">Click to upload JSON file</p>
                  <p className="text-sm text-gray-500 mt-1">or drag and drop</p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleFileUpload}
                  className="hidden"
                />

                {jsonContent && (
                  <div className="mt-4">
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      Uploaded Content:
                    </label>
                    <pre className="bg-dark-100 p-4 rounded-lg text-sm text-gray-300 overflow-auto max-h-64 font-mono">
                      {jsonContent}
                    </pre>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <textarea
                  value={jsonContent}
                  onChange={(e) => handleManualInputChange(e.target.value)}
                  rows={12}
                  placeholder={`Enter JSON metadata here...\n\nExample:\n${sampleJson.slice(0, 200)}...`}
                  className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500 font-mono text-sm"
                />
              </div>
            )}

            {/* Parse Status */}
            {parseError && (
              <div className="mt-4 p-3 bg-red-900/20 border border-red-700 rounded-lg flex items-start gap-2">
                <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
                <span className="text-red-400 text-sm">{parseError}</span>
              </div>
            )}

            {parsedMetadata && !parseError && (
              <div className="mt-4 p-3 bg-green-900/20 border border-green-700 rounded-lg flex items-center gap-2">
                <Check className="w-5 h-5 text-green-400" />
                <span className="text-green-400 text-sm">Valid JSON with {Object.keys(parsedMetadata).length} fields</span>
              </div>
            )}
          </div>

          {/* Suggested Fields */}
          <div className="bg-dark-200 rounded-xl p-6 border border-gray-700">
            <h3 className="text-lg font-semibold text-white mb-4">Suggested Fields for 7/12 Satbara</h3>
            <div className="flex flex-wrap gap-2">
              {SATBARA_FIELDS.map((field) => (
                <span
                  key={field}
                  className={`px-3 py-1 rounded-full text-sm ${
                    parsedMetadata && field in parsedMetadata
                      ? 'bg-green-900/30 text-green-400 border border-green-700'
                      : 'bg-dark-100 text-gray-400 border border-gray-600'
                  }`}
                >
                  {field}
                  {parsedMetadata && field in parsedMetadata && (
                    <Check className="w-3 h-3 inline ml-1" />
                  )}
                </span>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-3">
              These are suggested fields. You can add any custom fields in your JSON.
            </p>
          </div>
        </div>

        {/* Right Column - Preview */}
        <div className="space-y-6">
          {/* Metadata Preview Card */}
          <div className="bg-dark-200 rounded-xl p-6 border border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white">Metadata Preview</h3>
              {parsedMetadata && (
                <button
                  onClick={() => setIsPreviewOpen(!isPreviewOpen)}
                  className="text-sm text-primary-400 hover:text-primary-300 flex items-center"
                >
                  <Eye className="w-4 h-4 mr-1" />
                  {isPreviewOpen ? 'Hide' : 'Show'}
                </button>
              )}
            </div>

            {!parsedMetadata ? (
              <div className="text-center py-12">
                <FileText className="w-16 h-16 mx-auto text-gray-600 mb-4" />
                <p className="text-gray-400">Upload or enter JSON metadata to preview</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Document Image Preview */}
                {(parsedMetadata.docImageURL || parsedMetadata.docPDFURL) && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      Document Preview
                    </label>
                    <div className="relative">
                      {parsedMetadata.docImageURL ? (
                        <>
                          <img
                            src={parsedMetadata.docImageURL as string}
                            alt="Document"
                            className="w-full h-48 object-cover rounded-lg border border-gray-600"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="%23374151" width="100" height="100"/><text fill="%239CA3AF" font-size="12" x="50%" y="50%" dominant-baseline="middle" text-anchor="middle">Image Error</text></svg>';
                            }}
                          />
                          <a
                            href={parsedMetadata.docImageURL as string}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute top-2 right-2 px-2 py-1 bg-dark-200/80 rounded text-xs text-primary-400 hover:text-primary-300"
                          >
                            Open Original
                          </a>
                        </>
                      ) : parsedMetadata.docPDFURL ? (
                        <>
                          <img
                            src={getPDFThumbnailUrl(parsedMetadata.docPDFURL)}
                            alt="PDF Preview"
                            className="w-full h-48 object-cover rounded-lg border border-gray-600"
                            onError={(e) => {
                              // Fallback to PDF icon if thumbnail fails
                              (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="%23374151" width="100" height="100"/><text fill="%239CA3AF" font-size="12" x="50%" y="50%" dominant-baseline="middle" text-anchor="middle">PDF Preview</text></svg>';
                            }}
                          />
                          <a
                            href={parsedMetadata.docPDFURL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="absolute top-2 right-2 px-2 py-1 bg-dark-200/80 rounded text-xs text-primary-400 hover:text-primary-300"
                          >
                            Open PDF
                          </a>
                        </>
                      ) : null}
                    </div>
                  </div>
                )}

                {/* Document PDF Preview */}
                {parsedMetadata.docPDFURL && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      Document PDF
                    </label>
                    <div className="relative">
                      {/* Try iframe first */}
                      <iframe
                        src={parsedMetadata.docPDFURL}
                        className="w-full h-96 rounded-lg border border-gray-600 bg-white"
                        title="Document PDF Preview"
                        onError={(e) => {
                          console.error('PDF iframe error:', e);
                          // Show fallback if iframe fails
                          const target = e.target as HTMLIFrameElement;
                          target.style.display = 'none';
                        }}
                        onLoad={() => {
                          console.log('PDF loaded successfully');
                        }}
                      />
                      
                      {/* Fallback link if iframe doesn't work */}
                      <a
                        href={parsedMetadata.docPDFURL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute top-2 right-2 px-2 py-1 bg-dark-200/80 rounded text-xs text-primary-400 hover:text-primary-300"
                        title="Open PDF in new tab if preview doesn't work"
                      >
                        Open PDF
                      </a>
                    </div>
                  </div>
                )}

                {/* Metadata Fields */}
                {isPreviewOpen && (
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {Object.entries(parsedMetadata)
                      .filter(([key]) => key !== 'docImageURL' && key !== 'docPDFURL')
                      .map(([key, value]) => (
                        <div key={key} className="flex justify-between items-start py-2 border-b border-gray-700">
                          <span className="text-gray-400 text-sm font-medium">{key}</span>
                          <span className="text-white text-sm text-right max-w-[60%] break-words">
                            {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                          </span>
                        </div>
                      ))}
                  </div>
                )}

                <div className="pt-4 text-sm text-gray-500">
                  Total fields: {Object.keys(parsedMetadata).length}
                </div>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <button
            onClick={handleSubmit}
            disabled={!parsedMetadata || !documentTitle || !recipientName || !recipientEmail || isSubmitting}
            className="w-full py-4 bg-primary-600 hover:bg-primary-700 disabled:bg-gray-700 disabled:cursor-not-allowed text-white rounded-xl font-semibold transition-colors flex items-center justify-center"
          >
            {isSubmitting ? (
              <>
                <Loader className="w-5 h-5 mr-2 animate-spin" />
                Creating Document NFT...
              </>
            ) : (
              <>
                <Check className="w-5 h-5 mr-2" />
                Create Document NFT
              </>
            )}
          </button>

          {/* Info Box */}
          <div className="bg-blue-900/20 border border-blue-700 rounded-xl p-4">
            <h4 className="text-blue-400 font-medium mb-2">How it works:</h4>
            <ul className="text-sm text-blue-300 space-y-1">
              <li>1. Upload or paste your document metadata in JSON format</li>
              <li>2. Ensure `docImageURL` points to your document image</li>
              <li>3. Select recipient from registered users or enter manually</li>
              <li>4. Choose if the NFT should be transferable</li>
              <li>5. Click "Create Document NFT" to mint on blockchain</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DocumentNFT;
