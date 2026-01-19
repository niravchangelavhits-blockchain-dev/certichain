const fs = require('fs');
const path = require('path');
const logger = require('./logger');

// Placeholders for certificate template
const PLACEHOLDERS = {
  CERTIFICATE_ID: /\{\{CERTIFICATE_ID\}\}/g,
  CERTIFICATE_TYPE: /\{\{CERTIFICATE_TYPE\}\}/g,
  CERTIFICATE_TITLE: /\{\{CERTIFICATE_TITLE\}\}/g,
  CERTIFICATE_DESCRIPTION: /\{\{CERTIFICATE_DESCRIPTION\}\}/g,
  ISSUER_NAME: /\{\{ISSUER_NAME\}\}/g,
  ISSUER_ORGANIZATION: /\{\{ISSUER_ORGANIZATION\}\}/g,
  ISSUE_DATE: /\{\{ISSUE_DATE\}\}/g,
  CERTIFICATE_STATUS: /\{\{CERTIFICATE_STATUS\}\}/g,
  RECIPIENT_NAME: /\{\{RECIPIENT_NAME\}\}/g,
  RECIPIENT_EMAIL: /\{\{RECIPIENT_EMAIL\}\}/g,
};

// Escape XML special characters
const escapeXml = (text) => {
  if (typeof text !== 'string') return text || '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

// Wrap text into multiple lines based on max characters per line
const wrapText = (text, maxCharsPerLine = 55, maxLines = 2) => {
  if (!text) return [''];
  if (text.length <= maxCharsPerLine) return [text];

  const words = text.split(' ');
  const lines = [];
  let currentLine = '';

  for (const word of words) {
    if ((currentLine + ' ' + word).trim().length <= maxCharsPerLine) {
      currentLine = (currentLine + ' ' + word).trim();
    } else {
      if (currentLine) {
        lines.push(currentLine);
      }
      currentLine = word;

      // Stop if we've reached max lines
      if (lines.length >= maxLines) {
        break;
      }
    }
  }

  // Add last line if we haven't reached max
  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  }

  // Add ellipsis if text was truncated
  if (lines.length === maxLines && words.length > 0) {
    const lastLine = lines[maxLines - 1];
    // Check if there's more text remaining
    const processedWords = lines.join(' ').split(' ').length;
    if (processedWords < words.length) {
      // Truncate last line and add ellipsis
      if (lastLine.length > maxCharsPerLine - 3) {
        lines[maxLines - 1] = lastLine.substring(0, maxCharsPerLine - 3) + '...';
      } else {
        lines[maxLines - 1] = lastLine + '...';
      }
    }
  }

  return lines;
};

// Convert wrapped lines to SVG tspan elements
const createDescriptionTspans = (lines, x = 647, startY = 470, lineHeight = 28) => {
  return lines.map((line, index) => {
    const y = startY + (index * lineHeight);
    return `<tspan x="${x}" y="${y}">${escapeXml(line)}</tspan>`;
  }).join('');
};

// Generate certificate SVG from template
const generateCertificateSVG = (templateContent, data) => {
  try {
    // Use template content directly (either from IPFS or default)
    let svgContent = templateContent;

    // Log the data for debugging
    logger.info(`Certificate data for SVG: ${JSON.stringify(data)}`);
    logger.info(`Description value: "${data.description}"`);

    // Handle description wrapping specially
    if (data.description) {
      const lines = wrapText(data.description, 60);
      logger.info(`Description wrapped into ${lines.length} lines: ${JSON.stringify(lines)}`);
      const tspans = createDescriptionTspans(lines, 647, 470, 28);
      logger.info(`Generated tspans: ${tspans}`);
      svgContent = svgContent.replace(/\{\{CERTIFICATE_DESCRIPTION_LINES\}\}/g, tspans);
      // Also replace regular placeholder if exists
      svgContent = svgContent.replace(/\{\{CERTIFICATE_DESCRIPTION\}\}/g, escapeXml(lines[0] || ''));
    } else {
      logger.warn('No description found in certificate data');
      svgContent = svgContent.replace(/\{\{CERTIFICATE_DESCRIPTION_LINES\}\}/g, '');
      svgContent = svgContent.replace(/\{\{CERTIFICATE_DESCRIPTION\}\}/g, '');
    }

    // Replace all other placeholders with actual data
    svgContent = svgContent.replace(/\{\{CERTIFICATE_ID\}\}/g, escapeXml(data.certificateId || ''));
    svgContent = svgContent.replace(/\{\{CERTIFICATE_TYPE\}\}/g, escapeXml(data.type || ''));
    svgContent = svgContent.replace(/\{\{CERTIFICATE_TITLE\}\}/g, escapeXml(data.title || ''));

    // Issuer information
    svgContent = svgContent.replace(/\{\{ISSUER_NAME\}\}/g, escapeXml(data.issuerName || ''));
    svgContent = svgContent.replace(/\{\{ISSUER_ORGANIZATION\}\}/g, escapeXml(data.issuerOrganization || ''));

    // Dates and status
    svgContent = svgContent.replace(/\{\{ISSUE_DATE\}\}/g, escapeXml(data.issueDate || ''));
    svgContent = svgContent.replace(/\{\{CERTIFICATE_STATUS\}\}/g, escapeXml(data.status || ''));

    // Recipient information
    svgContent = svgContent.replace(/\{\{RECIPIENT_NAME\}\}/g, escapeXml(data.recipientName || ''));
    svgContent = svgContent.replace(/\{\{RECIPIENT_EMAIL\}\}/g, escapeXml(data.recipientEmail || ''));

    return svgContent;
  } catch (error) {
    logger.error(`Failed to generate certificate SVG: ${error.message}`);
    throw error;
  }
};

// Format certificate data from blockchain for template
const formatCertificateData = (certificate, nft = null) => {
  try {
    // Log raw certificate data from blockchain
    logger.info(`Raw certificate from blockchain: ${JSON.stringify(certificate)}`);

    // Extract certificate data
    const certData = certificate || {};

    // Extract issuer information
    const issuer = certData.issuer || {};
    const recipient = certData.recipient || {};

    // Format date
    const issueDate = certData.issuedAt ? new Date(certData.issuedAt).toLocaleDateString() : '';

    const formatted = {
      certificateId: certData.certificateId || '',
      type: certData.type || '',
      title: certData.title || '',
      description: certData.description || '',
      issuerName: issuer.name || '',
      issuerOrganization: issuer.organizationName || issuer.name || '',
      issueDate: issueDate,
      status: certData.status || '',
      recipientName: recipient.name || '',
      recipientEmail: recipient.email || '',
    };

    logger.info(`Formatted certificate data: ${JSON.stringify(formatted)}`);
    return formatted;
  } catch (error) {
    logger.error(`Failed to format certificate data: ${error.message}`);
    throw error;
  }
};

// Get default template path
const getDefaultTemplatePath = () => {
  const templatePath = '/home/vhits/hyperledger/fabric-operations-console/fabric-samples/certificate-platform/certificate-template/certificate-template.svg';
  console.log('Template path resolved to:', templatePath);
  console.log('Template exists:', fs.existsSync(templatePath));
  return templatePath;
};

// Save generated certificate to file
const saveCertificateSVG = (svgContent, filename) => {
  try {
    const outputPath = path.join(__dirname, '../../generated-certificates', filename);
    
    // Ensure directory exists
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    fs.writeFileSync(outputPath, svgContent, 'utf8');
    logger.info(`Certificate SVG saved to: ${outputPath}`);
    
    return outputPath;
  } catch (error) {
    logger.error(`Failed to save certificate SVG: ${error.message}`);
    throw error;
  }
};

module.exports = {
  generateCertificateSVG,
  formatCertificateData,
  getDefaultTemplatePath,
  saveCertificateSVG,
  PLACEHOLDERS
};