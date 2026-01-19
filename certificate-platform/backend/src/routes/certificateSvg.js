const express = require('express');
const router = express.Router();
const { generateCertificateSVG, formatCertificateData } = require('../utils/certificateTemplate');
const gateway = require('../fabric/gateway');
const imageService = require('../services/imageService');
const logger = require('../utils/logger');

/**
 * Generate certificate SVG
 * GET /api/certificates/:id/svg
 */
router.get('/:id/svg', async (req, res) => {
  try {
    const { id } = req.params;
    const { orgName } = req.query;

    if (!orgName) {
      return res.status(400).json({
        success: false,
        message: 'Organization name is required'
      });
    }

    // Get certificate from blockchain
    const certificate = await gateway.evaluateTransaction(orgName, 'GetCertificate', id);
    
    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: 'Certificate not found'
      });
    }

    // Get associated NFT
    const nftResult = await gateway.evaluateTransaction(orgName, 'GetNFTByCertificate', id);
    
    // Format data for template
    const templateData = formatCertificateData(
      certificate,
      nftResult || null
    );

    // Try to get template from certificate creation
    let templateSvg = null;
    try {
      // Check if certificate was created with a template
      logger.info(`Certificate templateId: ${certificate.templateId}`);
      
      if (certificate.templateId) {
        logger.info(`Fetching template: ${certificate.templateId}`);
        const template = await gateway.evaluateTransaction(orgName, 'GetTemplate', certificate.templateId);
        logger.info(`Template data: ${JSON.stringify(template)}`);
        
        if (template && template.svgUri) {
          logger.info(`Loading template from IPFS: ${template.svgUri}`);
          templateSvg = await imageService.loadTemplate(template.svgUri);
          logger.info(`Template loaded successfully, length: ${templateSvg.length}`);
          logger.info(`Template preview: ${templateSvg.substring(0, 200)}...`);
        } else {
          logger.warn(`Template found but no svgUri: ${JSON.stringify(template)}`);
        }
      } else {
        logger.warn('Certificate has no templateId');
      }
    } catch (error) {
      logger.error(`Failed to load template from IPFS: ${error.message}`);
    }

    // Use default template if no IPFS template found
    if (!templateSvg) {
      templateSvg = imageService.defaultTemplate;
      logger.info('Using default template');
    } else {
      logger.info('Using IPFS template');
    }

    // Generate SVG
    const svgContent = generateCertificateSVG(templateSvg, templateData);
    
    logger.info(`SVG generated, length: ${svgContent.length}`);
    logger.info(`SVG preview: ${svgContent.substring(0, 200)}...`);

    // Set response headers for SVG
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Content-Disposition', `inline; filename="certificate-${id}.svg"`);
    
    res.send(svgContent);
  } catch (error) {
    logger.error(`Error generating certificate SVG: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to generate certificate SVG',
      details: error.message
    });
  }
});

/**
 * Download certificate as PNG (requires additional conversion library)
 * GET /api/certificates/:id/download
 */
router.get('/:id/download', async (req, res) => {
  try {
    const { id } = req.params;
    const { orgName, format = 'svg' } = req.query;

    if (!orgName) {
      return res.status(400).json({
        success: false,
        message: 'Organization name is required'
      });
    }

    // Get certificate from blockchain
    const certificate = await gateway.evaluateTransaction(orgName, 'GetCertificate', id);
    
    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: 'Certificate not found'
      });
    }

    // Get associated NFT
    const nftResult = await gateway.evaluateTransaction(orgName, 'GetNFTByCertificate', id);
    
    // Format data for template
    const templateData = formatCertificateData(
      certificate,
      nftResult || null
    );

    // Generate SVG
    const templatePath = getDefaultTemplatePath();
    const svgContent = generateCertificateSVG(templatePath, templateData);

    if (format === 'svg') {
      // Return SVG file
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Content-Disposition', `attachment; filename="certificate-${id}.svg"`);
      res.send(svgContent);
    } else {
      // For PNG/PDF, you would need additional libraries like sharp or puppeteer
      res.status(400).json({
        success: false,
        message: 'Only SVG format is currently supported'
      });
    }
  } catch (error) {
    logger.error(`Error downloading certificate: ${error.message}`);
    res.status(500).json({
      success: false,
      message: 'Failed to download certificate',
      details: error.message
    });
  }
});

module.exports = router;
