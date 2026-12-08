import { jsPDF } from 'jspdf';

export const CERTIFICATE_TEMPLATE_PRESETS = [
  {
    id: 'classic_navy',
    name: 'Classic Institutional Navy',
    primaryColor: '#0F2A4A',
    accentColor: '#C9A227'
  },
  {
    id: 'teal_union',
    name: 'MUSF Teal Modern',
    primaryColor: '#0E7C86',
    accentColor: '#0F2A4A'
  },
  {
    id: 'royal_heritage',
    name: 'Royal Heritage Burgundy',
    primaryColor: '#7C2D12',
    accentColor: '#D97706'
  },
  {
    id: 'emerald_merit',
    name: 'Emerald Merit Frame',
    primaryColor: '#065F46',
    accentColor: '#C9A227'
  }
];

function hexToRgb(hex, fallback = [15, 42, 74]) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16)
  ];
}

export const DEFAULT_OVERLAY_FIELDS = {
  studentName: {
    label: 'Student Name',
    enabled: true,
    x: 50,
    y: 46,
    fontSize: 38,
    color: '#0F2A4A',
    align: 'center',
    fontWeight: 'bold'
  },
  programTitle: {
    label: 'Program / Event',
    enabled: true,
    x: 50,
    y: 56,
    fontSize: 22,
    color: '#0E7C86',
    align: 'center',
    fontWeight: 'bold'
  },
  prize: {
    label: 'Prize / Position',
    enabled: true,
    x: 50,
    y: 64,
    fontSize: 20,
    color: '#B45309',
    align: 'center',
    fontWeight: 'bold'
  },
  wingName: {
    label: 'Team / Wing Name',
    enabled: true,
    x: 50,
    y: 72,
    fontSize: 16,
    color: '#334155',
    align: 'center',
    fontWeight: 'normal'
  },
  issueDate: {
    label: 'Date',
    enabled: true,
    x: 50,
    y: 80,
    fontSize: 14,
    color: '#475569',
    align: 'center',
    fontWeight: 'normal'
  }
};

export function resolveCertificateTemplate(program = null, wing = null, team = null) {
  if (program?.certificateTemplate) return program.certificateTemplate;
  if (wing?.certificateTemplate) return wing.certificateTemplate;
  if (team?.certificateTemplate) return team.certificateTemplate;
  return null;
}

export function applyCitationTemplate(pattern = '', vars = {}) {
  if (!pattern) return '';
  return String(pattern)
    .replace(/\{name\}/gi, vars.studentName || 'Participant')
    .replace(/\{program\}/gi, vars.programTitle || 'Union Program')
    .replace(/\{place\}/gi, vars.place || 'Merit')
    .replace(/\{wing\}/gi, vars.wingName || 'Union Wing')
    .replace(/\{cic\}/gi, vars.cicNo || '')
    .replace(/\{class\}/gi, vars.className || '')
    .replace(/\{team\}/gi, vars.teamName || '')
    .replace(/\{prize\}/gi, vars.prizeLabel || '')
    .replace(/\{date\}/gi, vars.issueDate || '');
}

/**
 * Compresses an uploaded landscape A4 certificate background image (< 220 KB) for Firestore storage.
 */
export function compressCertificateTemplateImage(file, maxWidth = 1400, maxHeight = 990, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      return reject(new Error('Please choose a valid JPG, PNG, or WebP image file.'));
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new window.Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve({ dataUrl, width, height });
      };
      img.onerror = () => reject(new Error('Unable to decode certificate template image.'));
      img.src = ev.target.result;
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Renders an official Academic Merit / Wing Certificate on A4 Landscape (respecting per-wing & per-program templates).
 */
function drawAcademicCertificatePage(doc, certData) {
  const {
    studentName = 'Student Participant',
    cicNo = 'WAFY-ID',
    className = 'Wafy Academic Class',
    teamName = 'House Team',
    category = 'TOP_PERFORMER_MONTH',
    awardTitle = 'Top Performer of the Month',
    citation = '',
    monthLabel = 'Academic Month',
    marksPercentage = 95,
    attendancePercentage = 100,
    grade = 'A',
    issueDate = new Date().toISOString().slice(0, 10),
    collegeName = 'MAJLIS UMARIYYA WAFY COLLEGE',
    wingName = '',
    programTitle = '',
    place = '',
    prizeLabel = '',
    template = null
  } = certData;

  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  const preset =
    CERTIFICATE_TEMPLATE_PRESETS.find((p) => p.id === template?.style) ||
    CERTIFICATE_TEMPLATE_PRESETS[0];
  const primaryRgb = hexToRgb(template?.primaryColor || preset.primaryColor, [15, 42, 74]);
  const accentRgb = hexToRgb(template?.accentColor || preset.accentColor, [201, 162, 39]);

  // Background fill or custom uploaded certificate frame/template image
  doc.setFillColor(252, 252, 250);
  doc.rect(0, 0, width, height, 'F');

  const hasCustomBg = Boolean(template?.backgroundDataUrl);
  if (hasCustomBg && template?.useCustomOverlay) {
    try {
      const fmt = String(template.backgroundDataUrl).startsWith('data:image/png') ? 'PNG' : 'JPEG';
      doc.addImage(template.backgroundDataUrl, fmt, 0, 0, width, height);
    } catch (imgErr) {
      console.warn('Custom certificate background fallback:', imgErr);
    }
    const fields = { ...DEFAULT_OVERLAY_FIELDS, ...(template.overlayFields || {}) };
    const valueMap = {
      studentName: String(studentName || 'Student Participant').toUpperCase(),
      programTitle: programTitle || awardTitle || 'Union Program',
      prize: place ? `${place} Prize${prizeLabel ? ` (${prizeLabel})` : ''}` : (prizeLabel || awardTitle || 'Certificate of Merit'),
      wingName: wingName || teamName || 'MUSF Union',
      issueDate: issueDate || new Date().toISOString().slice(0, 10)
    };
    Object.entries(fields).forEach(([key, cfg]) => {
      if (!cfg?.enabled) return;
      const textVal = valueMap[key];
      if (!textVal) return;
      const xMm = ((Number(cfg.x) || 50) / 100) * width;
      const yMm = ((Number(cfg.y) || 50) / 100) * height;
      const ptSize = Math.max(8, Math.round((Number(cfg.fontSize) || 18) * 0.72));
      const rgb = hexToRgb(cfg.color, [15, 42, 74]);
      doc.setFont('times', cfg.fontWeight === 'normal' ? 'normal' : 'bold');
      doc.setFontSize(ptSize);
      doc.setTextColor(...rgb);
      doc.text(String(textVal), xMm, yMm, { align: cfg.align || 'center', baseline: 'middle' });
    });
    return;
  }

  if (hasCustomBg) {
    try {
      const fmt = String(template.backgroundDataUrl).startsWith('data:image/png') ? 'PNG' : 'JPEG';
      doc.addImage(template.backgroundDataUrl, fmt, 0, 0, width, height);
    } catch (imgErr) {
      console.warn('Custom certificate background fallback to vector border:', imgErr);
    }
  } else {
    doc.setDrawColor(...primaryRgb);
    doc.setLineWidth(5);
    doc.rect(10, 10, width - 20, height - 20);

    doc.setDrawColor(51, 78, 115);
    doc.setLineWidth(1.5);
    doc.rect(14, 14, width - 28, height - 28);

    doc.setFillColor(...accentRgb);
    const cornerSize = 7;
    doc.rect(15, 15, cornerSize, cornerSize, 'F');
    doc.rect(width - 15 - cornerSize, 15, cornerSize, cornerSize, 'F');
    doc.rect(15, height - 15 - cornerSize, cornerSize, cornerSize, 'F');
    doc.rect(width - 15 - cornerSize, height - 15 - cornerSize, cornerSize, cornerSize, 'F');
  }

  const yOffset = Number(template?.overlayOffsetMm) || 0;

  // College Name Header (skip top headers only if custom image asks to hide institution header)
  if (!template?.hideCollegeHeader) {
    doc.setFont('times', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(...primaryRgb);
    doc.text(collegeName.toUpperCase(), width / 2, 28 + yOffset, { align: 'center' });

    doc.setFont('times', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(14, 124, 134);
    const subHeader =
      template?.subHeader ||
      (wingName
        ? `${wingName.toUpperCase()} • MUSF UNION COUNCIL`
        : 'DIRECTORATE OF ACADEMIC & TALENT SUMMITS • MUSF REGISTER');
    doc.text(subHeader, width / 2, 35 + yOffset, { align: 'center' });
  }

  // Certificate Title based on Template or Category
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);

  const isCommittee =
    category === 'COMMITTEE_HONOR' ||
    category === 'UNION_EXECUTIVE_HONOR' ||
    category === 'WING_CONVENER_APPRECIATION';
  const isWingCert = Boolean(wingName) || category?.startsWith('WING_');

  const mainCertHeading =
    template?.heading ||
    (isWingCert
      ? category === 'WING_WINNER' || place
        ? 'CERTIFICATE OF MERIT & VICTORY'
        : category === 'WING_PARTICIPATION'
          ? 'CERTIFICATE OF ACTIVE PARTICIPATION'
          : 'CERTIFICATE OF SPECIAL DISTINCTION'
      : isCommittee
        ? category === 'WING_CONVENER_APPRECIATION'
          ? 'CERTIFICATE OF WING CONVENER APPRECIATION'
          : 'CERTIFICATE OF UNION LEADERSHIP & MERITORIOUS SERVICE'
        : category === 'CLASS_TOPPER'
          ? 'CERTIFICATE OF CLASS-WISE SCHOLASTIC EXCELLENCE'
          : 'CERTIFICATE OF APEX ACADEMIC DISTINCTION');

  doc.text(mainCertHeading.toUpperCase(), width / 2, 49 + yOffset, { align: 'center' });

  doc.setFont('times', 'bolditalic');
  doc.setFontSize(13);
  doc.setTextColor(...accentRgb);
  const categorySub = isWingCert
    ? place
      ? `${place.toUpperCase()} PRIZE • ${wingName || 'UNION WING'}`
      : `${wingName || 'UNION WING'} • PROGRAM HONORS`
    : isCommittee
      ? category === 'WING_CONVENER_APPRECIATION'
        ? 'WING LEADERSHIP & CONVENER DISTINCTION'
        : 'UNION COUNCIL & COMMITTEE DISTINCTION'
      : category === 'CLASS_TOPPER'
        ? 'CLASS TOPPER & ACADEMIC MERIT DISTINCTION'
        : 'TOP PERFORMER OF THE MONTH';
  doc.text(categorySub, width / 2, 56 + yOffset, { align: 'center' });

  doc.setDrawColor(...accentRgb);
  doc.setLineWidth(1);
  doc.line(width / 2 - 55, 60 + yOffset, width / 2 + 55, 60 + yOffset);

  doc.setFont('times', 'normal');
  doc.setFontSize(12.5);
  doc.setTextColor(51, 65, 85);
  doc.text(
    template?.introText || 'This prestigious credential of collegiate honor is conferred upon',
    width / 2,
    71 + yOffset,
    { align: 'center' }
  );

  doc.setFont('times', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(...primaryRgb);
  doc.text(studentName || 'Participant', width / 2, 84 + yOffset, { align: 'center' });

  doc.setFont('times', 'italic');
  doc.setFontSize(11);
  doc.setTextColor(100, 116, 139);
  const idLine = isCommittee
    ? `Designation: ${className || 'Executive Member'}   •   Wing / Scope: ${teamName || 'Central Union'}   •   Term: ${monthLabel || '2026–2027'}`
    : `CIC No: ${cicNo || '-'}   •   Class: ${className || '-'}   •   House: ${teamName || '-'}`;
  doc.text(idLine, width / 2, 92 + yOffset, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...accentRgb);
  const headlineAward = prizeLabel ? `${awardTitle} (${prizeLabel})` : awardTitle;
  doc.text(headlineAward.toUpperCase(), width / 2, 107 + yOffset, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.setFontSize(12);
  doc.setTextColor(51, 65, 85);

  const interpolated = template?.citationTemplate
    ? applyCitationTemplate(template.citationTemplate, {
        studentName,
        programTitle,
        place,
        wingName,
        cicNo,
        className,
        teamName,
        prizeLabel,
        issueDate
      })
    : '';

  const cleanCitation =
    citation ||
    interpolated ||
    (isWingCert
      ? place
        ? `In high commendation for securing ${place} in "${programTitle || 'Union Competition'}" conducted by ${wingName || 'the Union Wing'}.`
        : `For enthusiastic and valuable participation in "${programTitle || 'Union Program'}" organized under the auspices of ${wingName || 'the Union'}.`
      : isCommittee
        ? "In high appreciation and grateful recognition of dedicated collegiate leadership, organizational initiative, and outstanding contribution to the Students' Union."
        : 'For exemplary performance, summit eloquence, and intellectual distinction.');
  const splitCitation = doc.splitTextToSize(cleanCitation, width - 80);
  doc.text(splitCitation, width / 2, 118 + yOffset, { align: 'center' });

  const metricsY = 136 + yOffset;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(width / 2 - 80, metricsY - 5, 160, 14, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.roundedRect(width / 2 - 80, metricsY - 5, 160, 14, 2, 2, 'D');

  doc.setFont('times', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...primaryRgb);
  const metricsText = isWingCert
    ? `Wing: ${wingName || 'Union'}   •   Event: ${programTitle || 'Program'}   •   Status: Duly Awarded & Validated`
    : isCommittee
      ? `Accreditation: Union Directorate   •   Role: ${className || 'Executive Member'}   •   Status: Duly Appointed & Validated`
      : `Period: ${monthLabel}   •   Score: ${Number(marksPercentage).toFixed(1)}% (Grade: ${grade || 'A'})   •   Attendance: ${Number(attendancePercentage).toFixed(1)}%`;
  doc.text(metricsText, width / 2, metricsY + 4, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  const authText = wingName
    ? `Authenticated by ${wingName}, Majlis Umariyya Students' Federation (MUSF)  •  Issue Date: ${issueDate}`
    : `Authenticated by Directorate of Summits, Majlis Umariyya Wafy College  •  Issue Date: ${issueDate}`;
  doc.text(authText, width / 2, 155 + yOffset, { align: 'center' });

  const sigY = 178;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.5);

  doc.line(35, sigY, 85, sigY);
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  doc.text(template?.leftSigTitle || 'Principal', 60, sigY + 5, { align: 'center' });
  doc.setFont('times', 'normal');
  doc.setFontSize(9);
  doc.text(template?.leftSigSub || 'Majlis Umariyya Wafy College', 60, sigY + 9, { align: 'center' });

  if (template?.showSeal !== false) {
    doc.setDrawColor(...accentRgb);
    doc.setLineWidth(1.2);
    doc.circle(width / 2, sigY - 5, 14);
    doc.setFont('times', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...accentRgb);
    doc.text('COLLEGE SEAL', width / 2, sigY - 8, { align: 'center' });
    doc.text(isWingCert ? 'MUSF UNION' : 'WAFY SUMMIT', width / 2, sigY - 2, { align: 'center' });
  }

  doc.line(width - 85, sigY, width - 35, sigY);
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  doc.text(
    template?.rightSigTitle || (isWingCert ? 'Wing Convenor' : 'Summit Director'),
    width - 60,
    sigY + 5,
    { align: 'center' }
  );
  doc.setFont('times', 'normal');
  doc.setFontSize(9);
  doc.text(
    template?.rightSigSub || (wingName || 'Directorate of Summits'),
    width - 60,
    sigY + 9,
    { align: 'center' }
  );
}

/**
 * Renders a certificate onto an HTML5 Canvas using the uploaded PNG/JPG template and dynamic field coordinates.
 */
export async function renderCustomCertificateCanvas(certData) {
  const {
    studentName = 'Student Participant',
    awardTitle = 'Merit Certificate',
    programTitle = '',
    place = '',
    prizeLabel = '',
    wingName = '',
    teamName = '',
    issueDate = new Date().toISOString().slice(0, 10),
    template = null
  } = certData || {};

  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 990;
  const ctx = canvas.getContext('2d');

  if (template?.backgroundDataUrl) {
    await new Promise((resolve) => {
      const img = new window.Image();
      img.onload = () => {
        canvas.width = img.naturalWidth || 1400;
        canvas.height = img.naturalHeight || 990;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve();
      };
      img.onerror = () => resolve();
      img.src = template.backgroundDataUrl;
    });
  } else {
    ctx.fillStyle = '#FCFCFA';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#0F2A4A';
    ctx.lineWidth = 18;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);
    ctx.strokeStyle = '#C9A227';
    ctx.lineWidth = 4;
    ctx.strokeRect(56, 56, canvas.width - 112, canvas.height - 112);
  }

  const fields = { ...DEFAULT_OVERLAY_FIELDS, ...(template?.overlayFields || {}) };
  const valueMap = {
    studentName: String(studentName || 'Student Participant').toUpperCase(),
    programTitle: programTitle || awardTitle || 'Union Program',
    prize: place ? `${place} Prize${prizeLabel ? ` (${prizeLabel})` : ''}` : (prizeLabel || awardTitle || 'Certificate of Merit'),
    wingName: wingName || teamName || 'MUSF Union',
    issueDate: issueDate || new Date().toISOString().slice(0, 10)
  };

  const scale = canvas.width / 1000;
  Object.entries(fields).forEach(([key, cfg]) => {
    if (!cfg?.enabled) return;
    const textVal = valueMap[key];
    if (!textVal) return;
    const xPx = ((Number(cfg.x) || 50) / 100) * canvas.width;
    const yPx = ((Number(cfg.y) || 50) / 100) * canvas.height;
    const pxSize = Math.max(12, Math.round((Number(cfg.fontSize) || 20) * scale));
    ctx.font = `${cfg.fontWeight === 'normal' ? 'normal' : 'bold'} ${pxSize}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = cfg.color || '#0F2A4A';
    ctx.textAlign = cfg.align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(textVal), xPx, yPx);
  });

  return canvas;
}

/**
 * Downloads a single certificate rendered as a high-resolution PNG image.
 */
export async function downloadCertificatePNG(certData) {
  const canvas = await renderCustomCertificateCanvas(certData);
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  const cleanName = (certData?.studentName || 'Student').replace(/\s+/g, '_');
  const cleanTitle = (certData?.awardTitle || certData?.programTitle || 'Certificate').replace(/[^a-zA-Z0-9]/g, '_');
  link.download = `Certificate_${cleanName}_${cleanTitle}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Downloads a single merit / wing certificate as PDF
 */
export function generateCertificatePDF(certData) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  drawAcademicCertificatePage(doc, certData);

  const cleanName = (certData.studentName || 'Student').replace(/\s+/g, '_');
  const cleanTitle = (certData.awardTitle || certData.category || 'Certificate').replace(/[^a-zA-Z0-9]/g, '_');
  const filename = `Certificate_${cleanName}_${cleanTitle}.pdf`;
  doc.save(filename);
}

/**
 * Downloads all certificates in a single batch PDF
 */
export function bulkGenerateCertificatesPDF(certificatesList) {
  if (!certificatesList || certificatesList.length === 0) return;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  certificatesList.forEach((certData, index) => {
    if (index > 0) doc.addPage('a4', 'landscape');
    drawAcademicCertificatePage(doc, certData);
  });

  doc.save(`MUSF_Merit_Certificates_Batch_${new Date().toISOString().slice(0, 10)}.pdf`);
}
