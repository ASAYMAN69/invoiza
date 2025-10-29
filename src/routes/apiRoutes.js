import express from 'express';
import fs from 'fs/promises'; // Use fs.promises for async file operations
import path from 'path';
import { browser } from '../app.js'; // Import the shared browser instance
import cors from 'cors';

const router = express.Router();

// Define the templates directory path
const templatesDir = path.resolve(process.cwd(), 'templates');

router.post('/', cors({ origin: '*' }), async (req, res) => { // Made the route handler async
  const { template, company, address, phone, serialNumber, date, paymentMethod, additionalNotes, sendType, invoiceList, invoiceType, recipientEmail, paymentLink, billTo } = req.body;

  // ... (existing validation logic remains the same) ...
  if (!template || !company || !address || !phone || !paymentMethod || !invoiceList || !invoiceType || !billTo) {
    return res.status(400).json({ status: 'invalid', message: 'Missing required fields' });
  }

  if (!billTo || !billTo.company || !billTo.address || !billTo.phone) {
    return res.status(400).json({ status: 'invalid', message: 'Missing required fields in billTo' });
  }

  if (!['oneTimePayment', 'monthlyPayment'].includes(invoiceType)) {
    return res.status(400).json({ status: 'invalid', message: 'Invalid invoice type' });
  }

  if (!Array.isArray(invoiceList) || invoiceList.length === 0) {
    return res.status(400).json({ status: 'invalid', message: 'Invoice list must be a non-empty array' });
  }

  for (const item of invoiceList) {
    if (invoiceType === 'oneTimePayment') {
      if (!item.name || !item.quantity || !item.unitPrice) {
        return res.status(400).json({ status: 'invalid', message: 'Each one-time invoice item must have name, quantity, and unitPrice' });
      }
    } else if (invoiceType === 'monthlyPayment') {
      if (!item.name || !item.monthRange || !Array.isArray(item.monthRange) || item.monthRange.length === 0 || !item.perMonthCost) {
        return res.status(400).json({ status: 'invalid', message: 'Each monthly invoice item must have name, non-empty monthRange (array), and perMonthCost' });
      }
    }
  }

  const resolvedSendType = sendType || 'dl';
  if (!['ep', 'eh', 'dl'].includes(resolvedSendType)) {
    return res.status(400).json({ status: 'invalid', message: 'Invalid send type' });
  }

  // Validate recipient email if send type is email
  if ((resolvedSendType === 'ep' || resolvedSendType === 'eh') && (!recipientEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipientEmail))) {
    return res.status(400).json({ status: 'invalid', message: 'Recipient email is required and must be valid for email send types' });
  }

  const responseData = {
    template,
    company,
    address,
    phone,
    billTo,
    serialNumber: serialNumber || `INV${Math.floor(1000 + Math.random() * 9000)}`,
    date: date || new Date().toISOString().split('T')[0],
    paymentMethod,
    additionalNotes,
    sendType: resolvedSendType,
    invoiceList,
    invoiceType,
    recipientEmail,
    paymentLink
  };

  if (paymentMethod.type === 'pp') {
    if (!paymentMethod.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(paymentMethod.email)) {
      return res.status(400).json({ status: 'invalid', message: 'A valid PayPal email is required' });
    }
  } else if (paymentMethod.type === 'pl') {
    if (!paymentLink || !/^https?:\/\/.+/.test(paymentLink)) {
      return res.status(400).json({ status: 'invalid', message: 'A valid Payment Link is required' });
    }
  } else if (paymentMethod.type === 'bd') {
    if (!paymentMethod.bankName || !paymentMethod.swiftCode || !paymentMethod.accountNumber || !paymentMethod.routingNumber || !paymentMethod.branch) {
      return res.status(400).json({ status: 'invalid', message: 'Missing bank details (bankName, swiftCode, accountNumber, routingNumber, branch)' });
    }
    if (!/^[A-Za-z]{8,11}$/.test(paymentMethod.swiftCode)) {
      return res.status(400).json({ status: 'invalid', message: 'Swift Code must be 8-11 letters' });
    }
  } else if (paymentMethod.type === 'ot') {
    // No specific validation needed for 'ot' as details are in 'd'
  } else if (paymentMethod.type !== 'other') {
    return res.status(400).json({ status: 'invalid', message: 'Invalid payment method type' });
  }

  // PDF Generation Logic
  if (resolvedSendType === 'dl') {
    let page;
    try {
      // 1. Read the HTML template and the global JS file
      const templatePath = path.join(templatesDir, `${template}.html`);
      const globalJsPath = path.join(templatesDir, 'global.js');

      let htmlContent = await fs.readFile(templatePath, 'utf8');
      const globalJsContent = await fs.readFile(globalJsPath, 'utf8');

      // 2. Inject the full data payload and the global script into the HTML
      htmlContent = htmlContent.replace('{{INVOICE_DATA_JSON}}', JSON.stringify(responseData));
      htmlContent = htmlContent.replace('// {{GLOBAL_SCRIPT}}', globalJsContent);

      // 3. Use the shared browser instance to create a new page
      page = await browser.newPage();
      await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' });

      const pdf = await page.pdf({ format: 'A4', printBackground: true });

      // 4. Send the generated PDF as a response
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=${responseData.sn}.pdf`);
      return res.send(pdf);

    } catch (error) {
      console.error('Error generating PDF:', error);
      return res.status(500).json({ status: 'error', message: 'Failed to generate PDF', error: error.message });
    } finally {
      if (page) {
        await page.close();
      }
    }
  }

  // For other send types, just mirror the data (existing logic)
  res.status(200).json({ status: 'valid', data: responseData });
});

export default router;