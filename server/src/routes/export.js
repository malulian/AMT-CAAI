const express = require('express');
const PDFDocument = require('pdfkit');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ImageRun, PageOrientation } = require('docx');
const path = require('path');
const fs = require('fs');
const supabase = require('../supabase');
const { authenticateApiKey } = require('../middleware/auth');

const router = express.Router();

const FONT_PATH = path.join(__dirname, '..', '..', 'fonts');

// Helper: register Hebrew font if available
function getFont() {
  const regularPath = path.join(FONT_PATH, 'NotoSansHebrew-Regular.ttf');
  const boldPath = path.join(FONT_PATH, 'NotoSansHebrew-Bold.ttf');
  return {
    regular: fs.existsSync(regularPath) ? regularPath : null,
    bold: fs.existsSync(boldPath) ? boldPath : null
  };
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('he-IL');
}

function getWorkTypeLabel(type) {
  const labels = {
    'installation': 'התקנה',
    'maintenance': 'תחזוקה',
    'repair': 'תיקון',
    'inspection': 'בדיקה',
    'consultation': 'ייעוץ',
    'emergency': 'חירום',
    'other': 'אחר'
  };
  return labels[type] || type || '';
}

// Export records as PDF
router.post('/pdf', authenticateApiKey, async (req, res) => {
  const { record_ids, orientation = 'portrait', page_size = 'A4' } = req.body;

  if (!record_ids || !Array.isArray(record_ids) || record_ids.length === 0) {
    return res.status(400).json({ error: 'נדרשת רשימת מזהי רשומות' });
  }

  const { data: records, error: recordsError } = await supabase
    .from('records')
    .select('*')
    .in('id', record_ids)
    .eq('user_id', req.user.id)
    .order('record_date', { ascending: false });

  if (recordsError || !records || records.length === 0) {
    return res.status(404).json({ error: 'לא נמצאו רשומות' });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', req.user.id)
    .single();

  const pageSizes = {
    'A4': [595.28, 841.89],
    'A3': [841.89, 1190.55],
    'Letter': [612, 792],
    'Legal': [612, 1008]
  };

  let [width, height] = pageSizes[page_size] || pageSizes['A4'];
  if (orientation === 'landscape') {
    [width, height] = [height, width];
  }

  const doc = new PDFDocument({
    size: [width, height],
    margins: { top: 40, bottom: 40, left: 40, right: 40 },
    bufferPages: true,
    info: {
      Title: 'לוגבוק טכנאים',
      Author: profile ? profile.full_name : '',
      Creator: 'Technician Logbook App'
    }
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename=logbook.pdf');
  doc.pipe(res);

  const fonts = getFont();
  if (fonts.regular) {
    doc.registerFont('Hebrew', fonts.regular);
    if (fonts.bold) {
      doc.registerFont('Hebrew-Bold', fonts.bold);
    }
  }

  const useHebrew = !!fonts.regular;
  const mainFont = useHebrew ? 'Hebrew' : 'Helvetica';
  const boldFont = useHebrew ? (fonts.bold ? 'Hebrew-Bold' : 'Hebrew') : 'Helvetica-Bold';

  // Title page
  doc.font(boldFont).fontSize(24);
  doc.text('Technician Logbook', { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(18);
  doc.font(mainFont).text('logbook', { align: 'center' });
  doc.moveDown(2);

  if (profile) {
    doc.font(boldFont).fontSize(14);
    const profileLines = [
      profile.full_name ? `Name: ${profile.full_name}` : '',
      profile.license_number ? `License: ${profile.license_number}` : '',
      profile.license_type ? `Type: ${profile.license_type}` : '',
      profile.company_name ? `Company: ${profile.company_name}` : '',
      profile.phone ? `Phone: ${profile.phone}` : '',
      profile.email ? `Email: ${profile.email}` : '',
    ].filter(Boolean);

    doc.font(mainFont).fontSize(11);
    profileLines.forEach(line => {
      doc.text(line, { align: 'center' });
    });

    // Add signature to title page
    if (profile.signature_image) {
      doc.moveDown(1);
      try {
        if (profile.signature_image.startsWith('data:image')) {
          const base64Data = profile.signature_image.split(',')[1];
          const imgBuffer = Buffer.from(base64Data, 'base64');
          doc.image(imgBuffer, doc.page.width / 2 - 75, doc.y, { width: 150 });
        } else if (profile.signature_image.startsWith('/uploads/')) {
          const imgPath = path.join(__dirname, '..', '..', 'data', profile.signature_image);
          if (fs.existsSync(imgPath)) {
            doc.image(imgPath, doc.page.width / 2 - 75, doc.y, { width: 150 });
          }
        }
      } catch (e) {
        // Skip signature if it can't be rendered
      }
    }
  }

  // Record pages
  records.forEach((record, index) => {
    doc.addPage();

    // Header
    doc.font(boldFont).fontSize(14);
    doc.text(`Record #${record.id} - ${formatDate(record.record_date)}`, { align: 'center' });
    doc.moveDown(0.5);

    doc.font(boldFont).fontSize(11);
    doc.text(`Work Type: ${getWorkTypeLabel(record.work_type)}`, { align: 'center' });
    doc.moveDown(1);

    // Draw a line
    doc.moveTo(40, doc.y).lineTo(width - 40, doc.y).stroke();
    doc.moveDown(0.5);

    // Two-column layout
    const col1X = 50;
    const col2X = width / 2 + 10;

    doc.font(mainFont).fontSize(10);

    // Client info
    doc.font(boldFont).text('Client Details:', col1X);
    doc.font(mainFont);
    doc.text(`Name: ${record.client_name || '-'}`, col1X);
    doc.text(`Phone: ${record.client_phone || '-'}`, col1X);
    doc.text(`Address: ${record.client_address || '-'} ${record.client_city || ''}`, col1X);
    doc.text(`Site: ${record.site_name || '-'}`, col1X);
    doc.moveDown(0.5);

    // Equipment info
    doc.font(boldFont).text('Equipment Details:', col1X);
    doc.font(mainFont);
    doc.text(`Type: ${record.equipment_type || '-'}`, col1X);
    doc.text(`Manufacturer: ${record.equipment_manufacturer || '-'}`, col1X);
    doc.text(`Model: ${record.equipment_model || '-'}`, col1X);
    doc.text(`Serial: ${record.equipment_serial || '-'}`, col1X);
    doc.moveDown(0.5);

    // Work details
    doc.font(boldFont).text('Work Details:', col1X);
    doc.font(mainFont);
    doc.text(`Time: ${record.start_time || '-'} - ${record.end_time || '-'}`, col1X);
    doc.text(`Status: ${record.status || '-'}`, col1X);
    doc.moveDown(0.3);
    doc.text(`Description:`, col1X);
    doc.text(record.work_description || '-', col1X, undefined, { width: width - 100 });
    doc.moveDown(0.3);
    doc.text(`Parts Used:`, col1X);
    doc.text(record.parts_used || '-', col1X, undefined, { width: width - 100 });
    doc.moveDown(0.5);

    // Refrigerant
    if (record.refrigerant_type || record.refrigerant_amount) {
      doc.font(boldFont).text('Refrigerant:', col1X);
      doc.font(mainFont);
      doc.text(`Type: ${record.refrigerant_type || '-'}`, col1X);
      doc.text(`Amount: ${record.refrigerant_amount || 0} kg`, col1X);
      doc.text(`Action: ${record.refrigerant_action || '-'}`, col1X);
      doc.moveDown(0.5);
    }

    // Findings and recommendations
    if (record.findings) {
      doc.font(boldFont).text('Findings:', col1X);
      doc.font(mainFont).text(record.findings, col1X, undefined, { width: width - 100 });
      doc.moveDown(0.3);
    }

    if (record.recommendations) {
      doc.font(boldFont).text('Recommendations:', col1X);
      doc.font(mainFont).text(record.recommendations, col1X, undefined, { width: width - 100 });
      doc.moveDown(0.3);
    }

    if (record.next_service_date) {
      doc.text(`Next Service: ${formatDate(record.next_service_date)}`, col1X);
      doc.moveDown(0.5);
    }

    // Signatures
    doc.moveDown(1);
    doc.moveTo(40, doc.y).lineTo(width - 40, doc.y).stroke();
    doc.moveDown(0.5);

    const sigY = doc.y;
    doc.font(boldFont).fontSize(10);
    doc.text('Technician Signature:', col1X, sigY);
    doc.text('Client Signature:', col2X, sigY);

    // Render technician signature
    if (record.signature_image) {
      try {
        if (record.signature_image.startsWith('data:image')) {
          const base64Data = record.signature_image.split(',')[1];
          const imgBuffer = Buffer.from(base64Data, 'base64');
          doc.image(imgBuffer, col1X, sigY + 15, { width: 120, height: 60 });
        }
      } catch (e) { /* skip */ }
    }

    // Render client signature
    if (record.client_signature) {
      try {
        if (record.client_signature.startsWith('data:image')) {
          const base64Data = record.client_signature.split(',')[1];
          const imgBuffer = Buffer.from(base64Data, 'base64');
          doc.image(imgBuffer, col2X, sigY + 15, { width: 120, height: 60 });
        }
      } catch (e) { /* skip */ }
    }

    // Footer
    doc.font(mainFont).fontSize(8);
    doc.text(
      `Page ${index + 2} | Generated: ${new Date().toLocaleDateString('he-IL')}`,
      40, height - 30, { align: 'center', width: width - 80 }
    );
  });

  doc.end();
});

// Export as Word (DOCX)
router.post('/word', authenticateApiKey, async (req, res) => {
  const { record_ids, orientation = 'portrait', page_size = 'A4' } = req.body;

  if (!record_ids || !Array.isArray(record_ids) || record_ids.length === 0) {
    return res.status(400).json({ error: 'נדרשת רשימת מזהי רשומות' });
  }

  const { data: records, error: recordsError } = await supabase
    .from('records')
    .select('*')
    .in('id', record_ids)
    .eq('user_id', req.user.id)
    .order('record_date', { ascending: false });

  if (recordsError || !records || records.length === 0) {
    return res.status(404).json({ error: 'לא נמצאו רשומות' });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', req.user.id)
    .single();

  const pageWidth = page_size === 'A3' ? 16838 : 11906;
  const pageHeight = page_size === 'A3' ? 23811 : 16838;

  const sections = [];

  // Title section
  const titleChildren = [
    new Paragraph({
      children: [new TextRun({ text: 'Technician Logbook', bold: true, size: 48, font: 'Arial' })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 }
    })
  ];

  if (profile) {
    const profileData = [
      profile.full_name ? `Name: ${profile.full_name}` : null,
      profile.license_number ? `License #: ${profile.license_number}` : null,
      profile.license_type ? `License Type: ${profile.license_type}` : null,
      profile.company_name ? `Company: ${profile.company_name}` : null,
      profile.phone ? `Phone: ${profile.phone}` : null,
      profile.email ? `Email: ${profile.email}` : null,
    ].filter(Boolean);

    profileData.forEach(line => {
      titleChildren.push(new Paragraph({
        children: [new TextRun({ text: line, size: 22, font: 'Arial' })],
        alignment: AlignmentType.CENTER,
        spacing: { after: 100 }
      }));
    });
  }

  sections.push({
    properties: {
      page: {
        size: {
          width: orientation === 'landscape' ? pageHeight : pageWidth,
          height: orientation === 'landscape' ? pageWidth : pageHeight,
          orientation: orientation === 'landscape' ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT
        }
      }
    },
    children: titleChildren
  });

  // Record sections
  records.forEach(record => {
    const children = [];

    children.push(new Paragraph({
      children: [new TextRun({
        text: `Record #${record.id} - ${formatDate(record.record_date)}`,
        bold: true, size: 28, font: 'Arial'
      })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 }
    }));

    children.push(new Paragraph({
      children: [new TextRun({
        text: `Work Type: ${getWorkTypeLabel(record.work_type)}`,
        bold: true, size: 22, font: 'Arial'
      })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 300 }
    }));

    // Helper to add field
    const addField = (label, value) => {
      if (!value) return;
      children.push(new Paragraph({
        children: [
          new TextRun({ text: `${label}: `, bold: true, size: 20, font: 'Arial' }),
          new TextRun({ text: value, size: 20, font: 'Arial' })
        ],
        spacing: { after: 80 }
      }));
    };

    const addHeader = (text) => {
      children.push(new Paragraph({
        children: [new TextRun({ text, bold: true, size: 24, font: 'Arial', underline: {} })],
        spacing: { before: 200, after: 100 }
      }));
    };

    addHeader('Client Details');
    addField('Name', record.client_name);
    addField('Phone', record.client_phone);
    addField('Address', `${record.client_address || ''} ${record.client_city || ''}`);
    addField('Site', record.site_name);

    addHeader('Equipment Details');
    addField('Type', record.equipment_type);
    addField('Manufacturer', record.equipment_manufacturer);
    addField('Model', record.equipment_model);
    addField('Serial', record.equipment_serial);

    addHeader('Work Details');
    addField('Time', `${record.start_time || '-'} - ${record.end_time || '-'}`);
    addField('Status', record.status);
    addField('Description', record.work_description);
    addField('Parts Used', record.parts_used);

    if (record.refrigerant_type || record.refrigerant_amount) {
      addHeader('Refrigerant');
      addField('Type', record.refrigerant_type);
      addField('Amount', `${record.refrigerant_amount || 0} kg`);
      addField('Action', record.refrigerant_action);
    }

    if (record.findings) {
      addHeader('Findings');
      children.push(new Paragraph({
        children: [new TextRun({ text: record.findings, size: 20, font: 'Arial' })],
        spacing: { after: 100 }
      }));
    }

    if (record.recommendations) {
      addHeader('Recommendations');
      children.push(new Paragraph({
        children: [new TextRun({ text: record.recommendations, size: 20, font: 'Arial' })],
        spacing: { after: 100 }
      }));
    }

    if (record.next_service_date) {
      addField('Next Service', formatDate(record.next_service_date));
    }

    sections.push({
      properties: {
        page: {
          size: {
            width: orientation === 'landscape' ? pageHeight : pageWidth,
            height: orientation === 'landscape' ? pageWidth : pageHeight,
            orientation: orientation === 'landscape' ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT
          }
        }
      },
      children
    });
  });

  const doc = new Document({ sections });

  try {
    const buffer = await Packer.toBuffer(doc);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.setHeader('Content-Disposition', 'attachment; filename=logbook.docx');
    res.send(buffer);
  } catch (err) {
    res.status(500).json({ error: 'שגיאה ביצירת הקובץ' });
  }
});

module.exports = router;
