import React, { useEffect, useState } from 'react';
import { templateService } from '../services/api';
import { Template } from '../types';
import { FileText, Plus, Search, X, Upload, Loader, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';

const Templates: React.FC = () => {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await templateService.getMyTemplates();
      if (response.success && response.data) {
        setTemplates(response.data);
      }
    } catch (error) {
      toast.error('Failed to load templates');
    } finally {
      setLoading(false);
    }
  };

  const filteredTemplates = templates.filter(template =>
    template.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
          <h2 className="text-2xl font-bold text-white">Certificate Templates</h2>
          <p className="text-gray-400">Manage certificate templates for your organization</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors"
        >
          <Plus className="w-5 h-5 mr-2" />
          Upload Template
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-500" />
        <input
          type="text"
          placeholder="Search templates..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-dark-200 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
        />
      </div>

      {/* Templates Grid */}
      {filteredTemplates.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.map((template) => (
            <TemplateCard key={template.templateId} template={template} />
          ))}
        </div>
      ) : (
        <div className="bg-dark-200 rounded-xl p-8 text-center border border-gray-700">
          <FileText className="w-16 h-16 mx-auto text-gray-600 mb-4" />
          <p className="text-gray-400">No templates found</p>
          <p className="text-gray-500 text-sm mt-2">Upload your first template to get started</p>
        </div>
      )}

      {/* Upload Template Modal */}
      {showModal && (
        <UploadTemplateModal
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            setShowModal(false);
            fetchTemplates();
          }}
        />
      )}
    </div>
  );
};

// Template Card
interface TemplateCardProps {
  template: Template;
}

const TemplateCard: React.FC<TemplateCardProps> = ({ template }) => {
  const [isHovered, setIsHovered] = useState(false);
  
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div 
      className="bg-dark-200 rounded-xl overflow-hidden border border-gray-700 hover:border-primary-500/50 transition-all duration-300 relative group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Preview */}
      <div className="aspect-[4/3] bg-dark-100 flex items-center justify-center relative">
        {template.svgUrl ? (
          <img
            src={template.svgUrl}
            alt={template.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <FileText className="w-16 h-16 text-gray-600" />
        )}
        <div className="absolute top-3 right-3">
          <span className={`px-3 py-1 text-xs font-medium rounded-full ${
            template.isActive ? 'bg-green-500 text-white' : 'bg-gray-500 text-white'
          }`}>
            {template.isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
        
        {/* Hover Overlay */}
        {isHovered && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center transition-opacity duration-300">
            <div className="text-center text-white p-4">
              <ExternalLink className="w-8 h-8 mx-auto mb-2" />
              <p className="text-sm font-medium">Click to view details</p>
            </div>
          </div>
        )}
      </div>

      {/* Details */}
      <div className="p-4 space-y-3">
        <h3 className="text-lg font-semibold text-white truncate">{template.name}</h3>
        {template.description && (
          <p className="text-sm text-gray-400 line-clamp-2">{template.description}</p>
        )}

        {/* Fields */}
        <div>
          <p className="text-xs text-gray-500 mb-2">Dynamic Fields:</p>
          <div className="flex flex-wrap gap-1">
            {template.fields.slice(0, 5).map((field) => (
              <span
                key={field}
                className="px-2 py-1 text-xs bg-dark-100 text-gray-400 rounded"
              >
                {field}
              </span>
            ))}
            {template.fields.length > 5 && (
              <span className="px-2 py-1 text-xs bg-dark-100 text-gray-400 rounded">
                +{template.fields.length - 5} more
              </span>
            )}
          </div>
        </div>

        {/* Sample Preview Button */}
        <div className="pt-3 border-t border-gray-700">
          <button
            onClick={() => {
              // Create a sample preview with dummy data
              const previewData = {
                type: 'COURSE',
                title: 'Sample Certificate',
                description: 'This is a sample certificate to show how the template looks with actual data.',
                issuerName: 'Sample Organization',
                issuerOrganization: 'Sample Org',
                issueDate: new Date().toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                }),
                certificateStatus: 'ACTIVE',
                recipientName: 'John Doe',
                recipientEmail: 'john.doe@example.com',
                certificateId: 'CERT-CRS-00001',
              };
              
              // Open preview in new window with template
              const previewWindow = window.open('', '_blank', 'width=800,height=600');
              if (previewWindow && template.svgUrl) {
                previewWindow.document.write(`
                  <html>
                    <head><title>Template Preview - ${template.name}</title></head>
                    <body style="margin:0;padding:20px;background:#f5f5f5;">
                      <h2>Template Preview: ${template.name}</h2>
                      <p style="color:#666;margin-bottom:20px;">This is how the template will look with sample data:</p>
                      <div style="background:white;padding:20px;border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,0.1);">
                        <img src="${template.svgUrl}" style="width:100%;height:auto;" alt="Template Preview" />
                      </div>
                      <p style="margin-top:20px;color:#666;font-size:14px;">
                        <strong>Sample Data:</strong><br>
                        Recipient: John Doe<br>
                        Issuer: Sample Organization<br>
                        Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}<br>
                        Certificate ID: CERT-CRS-00001
                      </p>
                    </body>
                  </html>
                `);
                previewWindow.document.close();
              }
            }}
            className="w-full px-3 py-2 bg-primary-600 hover:bg-primary-700 text-white text-sm rounded-lg transition-colors flex items-center justify-center"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            Preview with Sample Data
          </button>
        </div>

        <div className="pt-3 border-t border-gray-700 flex items-center justify-between">
          <span className="text-xs text-gray-500">Created {formatDate(template.createdAt)}</span>
          {template.svgUrl && (
            <a
              href={template.svgUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary-400 hover:text-primary-300"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};

// Upload Template Modal
interface UploadTemplateModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

const UploadTemplateModal: React.FC<UploadTemplateModalProps> = ({ onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !name) return;

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('template', file);
      formData.append('name', name);
      formData.append('description', description);

      const response = await templateService.create(formData);
      if (response.success) {
        toast.success('Template uploaded successfully!');
        onSuccess();
      } else {
        toast.error(response.message || 'Failed to upload template');
      }
    } catch (error) {
      toast.error('Failed to upload template');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-dark-200 rounded-xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-gray-700">
          <h3 className="text-xl font-semibold text-white">Upload Template</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* File Upload */}
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive ? 'border-primary-500 bg-primary-500/10' : 'border-gray-600'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            {file ? (
              <div className="space-y-2">
                <FileText className="w-12 h-12 mx-auto text-primary-500" />
                <p className="text-white font-medium">{file.name}</p>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="text-red-400 text-sm hover:text-red-300"
                >
                  Remove file
                </button>
              </div>
            ) : (
              <>
                <Upload className="w-12 h-12 mx-auto text-gray-500 mb-4" />
                <p className="text-gray-400 mb-2">Drag and drop your template file here</p>
                <p className="text-gray-500 text-sm mb-4">Supports SVG Only(max 5MB)</p>
                <label className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg cursor-pointer inline-block">
                  Browse Files
                  <input
                    type="file"
                    accept=".svg,.png,.jpg,.jpeg"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </>
            )}
          </div>

          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">Template Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g., Course Completion Certificate"
              className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-400 mb-2">Description (Optional)</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Describe this template..."
              className="w-full px-4 py-3 bg-dark-100 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-primary-500"
            />
          </div>

          {/* Info */}
          <div className="p-3 bg-dark-100 rounded-lg">
            <p className="text-xs text-gray-400">
              <span className="text-primary-400 font-medium">Tip:</span> Use placeholders like{' '}
              <code className="bg-dark-200 px-1 rounded">{'{{NAME}}'}</code>,{' '}
              <code className="bg-dark-200 px-1 rounded">{'{{TITLE}}'}</code>,{' '}
              <code className="bg-dark-200 px-1 rounded">{'{{DATE}}'}</code> in your SVG template for dynamic content.
            </p>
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
              disabled={loading || !file || !name}
              className="px-6 py-2 bg-primary-600 hover:bg-primary-700 disabled:bg-primary-800 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center"
            >
              {loading ? (
                <>
                  <Loader className="w-5 h-5 mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                'Upload Template'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Templates;
