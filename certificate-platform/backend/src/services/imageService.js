const sharp = require('sharp');
const fs = require('fs');
const path = require('path');
const logger = require('../utils/logger');

// Default SVG template - clean, professional design that's always available
const defaultTemplate = `
<svg xmlns="http://www.w3.org/2000/svg" width="1294" height="898" viewBox="0 0 1294 898">
  <defs>
    <style type="text/css">
      .certificate-title {
        font-family: 'Georgia', serif;
        font-size: 48px;
        font-weight: bold;
        letter-spacing: 8px;
        fill: #1a365d;
        text-transform: uppercase;
      }
      .certificate-type {
        font-family: 'Georgia', serif;
        font-size: 24px;
        font-weight: normal;
        letter-spacing: 4px;
        fill: #2c5282;
        text-transform: uppercase;
      }
      .presented-label {
        font-family: 'Georgia', serif;
        font-size: 16px;
        font-weight: normal;
        letter-spacing: 3px;
        fill: #4a5568;
        text-transform: uppercase;
      }
      .recipient-name {
        font-family: 'Georgia', serif;
        font-size: 56px;
        font-weight: normal;
        font-style: italic;
        fill: #1a365d;
      }
      .certificate-description {
        font-family: 'Arial', sans-serif;
        font-size: 18px;
        font-weight: normal;
        fill: #4a5568;
        line-height: 1.5;
      }
      .signature-label {
        font-family: 'Arial', sans-serif;
        font-size: 12px;
        font-weight: normal;
        letter-spacing: 2px;
        fill: #718096;
        text-transform: uppercase;
      }
      .signature-name {
        font-family: 'Georgia', serif;
        font-size: 20px;
        font-weight: normal;
        fill: #1a365d;
      }
      .certificate-id {
        font-family: 'Courier New', monospace;
        font-size: 14px;
        font-weight: normal;
        fill: #a0aec0;
      }
      .status-badge {
        font-family: 'Arial', sans-serif;
        font-size: 12px;
        font-weight: bold;
        letter-spacing: 2px;
        fill: #38a169;
        text-transform: uppercase;
      }
    </style>

    <linearGradient id="bgGradient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#f7fafc"/>
      <stop offset="100%" style="stop-color:#edf2f7"/>
    </linearGradient>

    <linearGradient id="borderGradient" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" style="stop-color:#2c5282"/>
      <stop offset="50%" style="stop-color:#3182ce"/>
      <stop offset="100%" style="stop-color:#2c5282"/>
    </linearGradient>
  </defs>

  <!-- Background -->
  <rect width="1294" height="898" fill="url(#bgGradient)"/>

  <!-- Outer Border -->
  <rect x="30" y="30" width="1234" height="838" fill="none" stroke="url(#borderGradient)" stroke-width="3"/>

  <!-- Inner Border -->
  <rect x="50" y="50" width="1194" height="798" fill="none" stroke="#cbd5e0" stroke-width="1"/>

  <!-- Corner Decorations -->
  <g fill="#2c5282" opacity="0.3">
    <!-- Top Left -->
    <rect x="50" y="50" width="60" height="3"/>
    <rect x="50" y="50" width="3" height="60"/>
    <!-- Top Right -->
    <rect x="1184" y="50" width="60" height="3"/>
    <rect x="1241" y="50" width="3" height="60"/>
    <!-- Bottom Left -->
    <rect x="50" y="845" width="60" height="3"/>
    <rect x="50" y="788" width="3" height="60"/>
    <!-- Bottom Right -->
    <rect x="1184" y="845" width="60" height="3"/>
    <rect x="1241" y="788" width="3" height="60"/>
  </g>

  <!-- Certificate Content -->

  <!-- Title -->
  <text x="647" y="140" class="certificate-title" text-anchor="middle">CERTIFICATE</text>

  <!-- Type -->
  <text x="647" y="185" class="certificate-type" text-anchor="middle">{{TYPE}}</text>

  <!-- Decorative Line -->
  <line x1="400" y1="210" x2="894" y2="210" stroke="#cbd5e0" stroke-width="1"/>

  <!-- Presented To Label -->
  <text x="647" y="280" class="presented-label" text-anchor="middle">This is to certify that</text>

  <!-- Recipient Name -->
  <text x="647" y="370" class="recipient-name" text-anchor="middle">{{NAME}}</text>

  <!-- Name Underline -->
  <line x1="300" y1="390" x2="994" y2="390" stroke="#2c5282" stroke-width="1" opacity="0.5"/>

  <!-- Description -->
  <text x="647" y="460" class="certificate-description" text-anchor="middle">
    {{DESCRIPTION_LINES}}
  </text>

  <!-- Title of Certificate -->
  <text x="647" y="530" class="certificate-type" text-anchor="middle" style="font-size: 22px;">{{TITLE}}</text>

  <!-- Certificate ID -->
  <text x="647" y="590" class="certificate-id" text-anchor="middle">Certificate ID: {{CERTIFICATE_ID}}</text>

  <!-- Separator Line -->
  <line x1="350" y1="620" x2="944" y2="620" stroke="#cbd5e0" stroke-width="1"/>

  <!-- Footer Section -->

  <!-- Left: Issuer -->
  <g transform="translate(350, 680)">
    <text x="0" y="0" class="signature-name" text-anchor="middle">{{ISSUER}}</text>
    <line x1="-100" y1="10" x2="100" y2="10" stroke="#2c5282" stroke-width="1"/>
    <text x="0" y="30" class="signature-label" text-anchor="middle">{{ISSUER_ORGANIZATION}}</text>
  </g>

  <!-- Center: Seal/Logo Placeholder -->
  <g transform="translate(647, 680)">
    <circle cx="0" cy="0" r="35" fill="none" stroke="#2c5282" stroke-width="2" opacity="0.5"/>
    <text x="0" y="5" font-family="Georgia, serif" font-size="12" fill="#2c5282" text-anchor="middle" font-weight="bold">VERIFIED</text>
  </g>

  <!-- Right: Date -->
  <g transform="translate(944, 680)">
    <text x="0" y="0" class="signature-name" text-anchor="middle">{{DATE}}</text>
    <line x1="-100" y1="10" x2="100" y2="10" stroke="#2c5282" stroke-width="1"/>
    <text x="0" y="30" class="signature-label" text-anchor="middle">Issue Date</text>
  </g>

  <!-- Status Badge -->
  <g transform="translate(647, 780)">
    <rect x="-60" y="-15" width="120" height="30" fill="none" stroke="#38a169" stroke-width="1" rx="15"/>
    <text x="0" y="5" class="status-badge" text-anchor="middle">{{CERTIFICATE_STATUS}}</text>
  </g>

  <!-- Blockchain Verified Text -->
  <text x="647" y="830" font-family="Arial, sans-serif" font-size="10" fill="#a0aec0" text-anchor="middle">
    Blockchain Verified on Hyperledger Fabric
  </text>
</svg>
`;

// Wrap text into multiple lines based on max characters per line
const wrapText = (text, maxCharsPerLine = 70, maxLines = 3) => {
  if (!text || text.length <= maxCharsPerLine) {
    return [text || ''];
  }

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

      if (lines.length >= maxLines) {
        break;
      }
    }
  }

  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  }

  // Add ellipsis if truncated
  if (lines.length === maxLines) {
    const processedWords = lines.join(' ').split(' ').length;
    if (processedWords < words.length) {
      const lastLine = lines[maxLines - 1];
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
const createTspanElements = (lines, x = 647, startY = 460, lineHeight = 24) => {
  return lines.map((line, index) => {
    const y = startY + (index * lineHeight);
    return `<tspan x="${x}" y="${y}">${escapeXml(line)}</tspan>`;
  }).join('\n    ');
};

// Inject dynamic values into SVG template
const injectValues = (svgTemplate, values) => {
  let result = svgTemplate;

  // Get description from either DESCRIPTION or CERTIFICATE_DESCRIPTION
  const description = values.DESCRIPTION || values.CERTIFICATE_DESCRIPTION;

  // Handle description wrapping specially
  if (description) {
    const lines = wrapText(description, 70, 2);

    // Create tspans for default template
    const defaultTspans = createTspanElements(lines, 647, 460, 24);
    result = result.replace(/\{\{DESCRIPTION_LINES\}\}/g, defaultTspans);
    result = result.replace(/\{\{DESCRIPTION\}\}/g, escapeXml(lines[0] || ''));

    // Create tspans for certificate template (different positioning)
    const certTspans = createTspanElements(lines, 647, 470, 28);
    result = result.replace(/\{\{CERTIFICATE_DESCRIPTION_LINES\}\}/g, certTspans);
    result = result.replace(/\{\{CERTIFICATE_DESCRIPTION\}\}/g, escapeXml(lines[0] || ''));
  } else {
    // Clear all description placeholders if no description
    result = result.replace(/\{\{DESCRIPTION_LINES\}\}/g, '');
    result = result.replace(/\{\{DESCRIPTION\}\}/g, '');
    result = result.replace(/\{\{CERTIFICATE_DESCRIPTION_LINES\}\}/g, '');
    result = result.replace(/\{\{CERTIFICATE_DESCRIPTION\}\}/g, '');
  }

  // Replace all other placeholders with provided values
  for (const [key, value] of Object.entries(values)) {
    if (key === 'DESCRIPTION' || key === 'CERTIFICATE_DESCRIPTION') continue; // Already handled
    const placeholder = new RegExp(`{{${key}}}`, 'g');
    result = result.replace(placeholder, escapeXml(value || ''));
  }

  // Remove any remaining unfilled placeholders
  result = result.replace(/\{\{[A-Z_]+\}\}/g, '');

  return result;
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

// Generate certificate image from template
const generateCertificateImage = async (templateSvg, values, outputFormat = 'png') => {
  try {
    // Use provided template or default
    const svgTemplate = templateSvg || defaultTemplate;

    // Inject values into template
    const finalSvg = injectValues(svgTemplate, values);

    // For SVG output, just return the SVG
    if (outputFormat === 'svg') {
      logger.info('Certificate SVG generated successfully');
      return {
        buffer: Buffer.from(finalSvg),
        svg: finalSvg,
        format: 'svg',
      };
    }

    // For PNG output, convert SVG to PNG using sharp
    logger.info('Converting SVG to PNG');

    const svgBuffer = Buffer.from(finalSvg);
    const imageBuffer = await sharp(svgBuffer)
      .png()
      .toBuffer();

    logger.info('Certificate image generated successfully');

    return {
      buffer: imageBuffer,
      svg: finalSvg,
      format: outputFormat,
    };
  } catch (error) {
    logger.error(`Failed to generate certificate image: ${error.message}`);
    throw error;
  }
};

// Convert PNG/JPG to SVG wrapper
const imageToSvgWrapper = async (imageBuffer, width = 1294, height = 898) => {
  try {
    // Convert image to base64
    const base64 = imageBuffer.toString('base64');

    // Detect format
    const metadata = await sharp(imageBuffer).metadata();
    const mimeType = `image/${metadata.format}`;

    // Create SVG wrapper
    const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <image href="data:${mimeType};base64,${base64}" width="${width}" height="${height}"/>
  <text x="${width / 2}" y="50" font-family="Georgia, serif" font-size="24" fill="#ffffff" text-anchor="middle">{{NAME}}</text>
  <text x="${width / 2}" y="${height - 30}" font-family="monospace" font-size="10" fill="#ffffff" text-anchor="middle">Certificate ID: {{CERTIFICATE_ID}}</text>
</svg>
    `.trim();

    return svg;
  } catch (error) {
    logger.error(`Failed to convert image to SVG: ${error.message}`);
    throw error;
  }
};

// Load template from IPFS or file
const loadTemplate = async (templateUri) => {
  try {
    if (templateUri.startsWith('ipfs://')) {
      // Load from IPFS
      const ipfsService = require('./ipfsService');
      const cid = templateUri.replace('ipfs://', '');
      const data = await ipfsService.getFile(cid);

      // Handle if data is a Blob
      if (data instanceof Blob) {
        const arrayBuffer = await data.arrayBuffer();
        return Buffer.from(arrayBuffer).toString('utf8');
      }

      return data.toString();
    } else if (fs.existsSync(templateUri)) {
      // Load from filesystem
      return fs.readFileSync(templateUri, 'utf8');
    } else {
      throw new Error('Invalid template URI');
    }
  } catch (error) {
    logger.error(`Failed to load template: ${error.message}`);
    return defaultTemplate;
  }
};

// Resize image
const resizeImage = async (imageBuffer, width, height) => {
  return sharp(imageBuffer)
    .resize(width, height, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .toBuffer();
};

// Get default template SVG
const getDefaultTemplate = () => {
  return defaultTemplate;
};

module.exports = {
  generateCertificateImage,
  injectValues,
  imageToSvgWrapper,
  loadTemplate,
  resizeImage,
  defaultTemplate,
  getDefaultTemplate,
};
