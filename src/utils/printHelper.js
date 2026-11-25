/**
 * Robust Standalone Print & PDF Helper for Antigravity / Vite PWA
 * Safely prints HTML documents without dashboard clipping or blank pages.
 */

export const printHtmlDocument = ({
  title = 'Document',
  contentHtml = '',
  styles = '',
  orientation = 'portrait'
}) => {
  if (!contentHtml || typeof contentHtml !== 'string') {
    console.error('printHtmlDocument called without valid contentHtml');
    return false;
  }

  // Collect all stylesheet and link tags from active DOM
  let styleTags = '';
  document.querySelectorAll('link[rel="stylesheet"], style').forEach((el) => {
    styleTags += el.outerHTML;
  });

  // Create isolated hidden iframe
  const printIframe = document.createElement('iframe');
  printIframe.setAttribute(
    'style',
    'position:fixed;top:0;left:0;width:1px;height:1px;border:none;opacity:0;pointer-events:none;z-index:-9999;'
  );
  document.body.appendChild(printIframe);

  const iframeDoc = printIframe.contentWindow?.document;
  if (!iframeDoc) {
    console.error('Could not access iframe document, fallback to popup window');
    return fallbackWindowPrint(title, contentHtml, styleTags, styles, orientation);
  }

  iframeDoc.open();
  iframeDoc.write(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <title>${title}</title>
      ${styleTags}
      <style>
        @page {
          size: A4 ${orientation};
          margin: 12mm 10mm 12mm 10mm;
        }
        *, *::before, *::after {
          box-sizing: border-box !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
          color-adjust: exact !important;
        }
        html, body {
          background-color: #ffffff !important;
          color: #0f172a !important;
          font-family: 'Inter', 'Noto Sans Malayalam', 'Amiri', 'Traditional Arabic', 'Times New Roman', Georgia, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important;
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
          height: auto !important;
          min-height: auto !important;
          overflow: visible !important;
          font-size: 11pt !important;
        }
        .print-no-break, tr, table, .break-inside-avoid {
          break-inside: avoid !important;
          page-break-inside: avoid !important;
        }
        table {
          width: 100% !important;
          border-collapse: collapse !important;
        }
        img {
          max-width: 100% !important;
          height: auto !important;
        }
        ${styles}
      </style>
    </head>
    <body>
      <div class="print-root-container" style="padding: 0; margin: 0; width: 100%;">
        ${contentHtml}
      </div>
    </body>
    </html>
  `);
  iframeDoc.close();

  const triggerPrint = () => {
    try {
      printIframe.contentWindow.focus();
      printIframe.contentWindow.print();
    } catch (err) {
      console.warn('Iframe print error, falling back to popup print:', err);
      fallbackWindowPrint(title, contentHtml, styleTags, styles, orientation);
    } finally {
      setTimeout(() => {
        if (printIframe && printIframe.parentNode) {
          printIframe.parentNode.removeChild(printIframe);
        }
      }, 4000);
    }
  };

  // Wait for images inside iframe to load completely
  const imgs = iframeDoc.images;
  if (!imgs || imgs.length === 0) {
    setTimeout(triggerPrint, 300);
  } else {
    let loaded = 0;
    const total = imgs.length;
    let timerFired = false;

    const onAllDone = () => {
      if (timerFired) return;
      timerFired = true;
      setTimeout(triggerPrint, 250);
    };

    for (let i = 0; i < total; i++) {
      if (imgs[i].complete) {
        loaded++;
      } else {
        imgs[i].addEventListener('load', () => {
          loaded++;
          if (loaded >= total) onAllDone();
        });
        imgs[i].addEventListener('error', () => {
          loaded++;
          if (loaded >= total) onAllDone();
        });
      }
    }

    if (loaded >= total) {
      onAllDone();
    } else {
      setTimeout(onAllDone, 1200); // safety fallback timeout
    }
  }

  return true;
};

const fallbackWindowPrint = (title, contentHtml, styleTags, customStyles, orientation) => {
  try {
    const printWin = window.open('', '_blank', 'width=900,height=800');
    if (!printWin) {
      window.print();
      return false;
    }

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${title}</title>
        <meta charset="utf-8" />
        ${styleTags}
        <style>
          @page { size: A4 ${orientation}; margin: 12mm 10mm; }
          body { background: white !important; color: black !important; font-family: sans-serif; margin: 0; padding: 15px; }
          ${customStyles}
        </style>
      </head>
      <body>
        ${contentHtml}
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.focus();
              window.print();
            }, 300);
          };
        </script>
      </body>
      </html>
    `);
    printWin.document.close();
    return true;
  } catch (e) {
    console.error('Fallback print window error:', e);
    window.print();
    return false;
  }
};

/**
 * Downloads full HTML content as an offline .html document that can be opened & printed from any device
 */
export const downloadHtmlFile = (filename, htmlContent, title = 'Document') => {
  try {
    let styleTags = '';
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((el) => {
      styleTags += el.outerHTML;
    });

    const fullDoc = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  ${styleTags}
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { background: white; color: #0f172a; margin: 0; padding: 20px; font-family: sans-serif; }
  </style>
</head>
<body>
  ${htmlContent}
</body>
</html>`;

    const blob = new Blob([fullDoc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.endsWith('.html') ? filename : `${filename}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    console.error('Error downloading HTML file:', err);
    return false;
  }
};

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates and downloads a Microsoft Word compatible (.doc) document with A4 Print Layout,
 * institutional letterhead, Malayalam/Arabic/English Unicode font stack, and signature tables.
 */
export const downloadWordDocument = ({
  filename = 'MUSF_Report',
  title = 'MUSF Official Report',
  reportData = null,
  contentHtml = ''
}) => {
  try {
    let bodyHtml = contentHtml;

    if (reportData) {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const crestImg = origin
        ? `<img src="${origin}/musf-official-emblem.png" width="76" height="76" style="width:76px;height:76px;" alt="MUSF Emblem" />`
        : '';

      const sectionsHtml = (reportData.sections || [])
        .map(
          (sec, idx) => `
            <div style="margin-top:14pt; margin-bottom:10pt;">
              <p style="margin:0 0 4pt 0; font-family:'Noto Sans Malayalam','Calibri','Inter',sans-serif; font-size:12pt; font-weight:bold; color:#002B7F;">
                ${idx + 1}. ${escapeHtml(sec.title || '')}
              </p>
              <p style="margin:0; text-align:justify; font-family:'Noto Sans Malayalam','Calibri','Inter',sans-serif; font-size:11pt; line-height:1.65; color:#1E293B; text-indent:18pt;">
                ${escapeHtml(sec.narrative || '')}
              </p>
            </div>
          `
        )
        .join('');

      bodyHtml = `
        <table width="100%" cellspacing="0" cellpadding="6" style="width:100%; border-collapse:collapse; border-bottom:2.5pt solid #002B7F; margin-bottom:10pt;">
          <tr>
            <td width="90" style="width:90px; vertical-align:middle; text-align:center;">
              ${crestImg}
            </td>
            <td style="vertical-align:middle; text-align:center;">
              <div style="font-family:'Traditional Arabic','Times New Roman',serif; font-size:15pt; font-weight:bold; color:#002B7F; direction:rtl;">
                اتحاد الطلبة لمجلس العمرية
              </div>
              <div style="font-family:'Georgia','Times New Roman',serif; font-size:14pt; font-weight:bold; color:#002B7F; letter-spacing:0.3pt;">
                MAJLIS UMARIYYA STUDENTS' FEDERATION
              </div>
              <div style="font-family:'Noto Sans Malayalam','Kartika','Calibri',sans-serif; font-size:12.5pt; font-weight:bold; color:#002B7F;">
                മജ്‌ലിസ് ഉമരിയ്യ സ്റ്റുഡന്റ്സ് ഫെഡറേഷൻ
              </div>
              <div style="font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:9.5pt; color:#1E293B; margin-top:2pt;">
                മജ്‌ലിസ് നഗർ, പുറമണ്ണൂർ - വളാഞ്ചേരി, മലപ്പുറം ജില്ല - 676 552
              </div>
              <div style="font-family:'Calibri',sans-serif; font-size:9pt; color:#334155;">
                Phone: 9526343334, E-mail: musfpuramannur@gmail.com
              </div>
            </td>
          </tr>
        </table>

        <table width="100%" cellspacing="0" cellpadding="4" style="width:100%; border-collapse:collapse; border-bottom:1pt solid #CBD5E1; margin-bottom:12pt;">
          <tr>
            <td style="font-family:'Calibri',sans-serif; font-size:9.5pt; color:#334155; text-align:left;">
              <strong>Ref:</strong> ${escapeHtml(reportData.refNo || '')}
            </td>
            <td style="font-family:'Calibri',sans-serif; font-size:9.5pt; color:#334155; text-align:right;">
              <strong>Date:</strong> ${escapeHtml(reportData.reportDate || '')}
            </td>
          </tr>
        </table>

        <p style="text-align:center; font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:14pt; font-weight:bold; color:#0F172A; text-decoration:underline; margin:10pt 0;">
          ${escapeHtml(reportData.title || title)}
        </p>

        ${
          reportData.sectionFilterLabel
            ? `<p style="text-align:center; font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:10pt; color:#0E7C86; font-weight:bold; margin:0 0 10pt 0;">${escapeHtml(reportData.sectionFilterLabel)}</p>`
            : ''
        }

        ${
          reportData.showBasmala !== false
            ? `<p style="text-align:center; font-family:'Traditional Arabic','Times New Roman',serif; font-size:13.5pt; font-weight:bold; color:#1E293B; direction:rtl; margin:8pt 0 14pt 0;">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيم</p>`
            : ''
        }

        ${
          reportData.openingSummary
            ? `
              <div style="margin-bottom:14pt;">
                <p style="font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:11.5pt; font-weight:bold; color:#0F172A; margin:0 0 4pt 0; text-transform:uppercase;">
                  Introduction &amp; Overview / ആമുഖം
                </p>
                <p style="text-align:justify; font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:11pt; line-height:1.65; color:#1E293B; text-indent:18pt; margin:0;">
                  ${escapeHtml(reportData.openingSummary)}
                </p>
              </div>
            `
            : ''
        }

        <p style="text-align:center; font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:12pt; font-weight:bold; color:#002B7F; border-top:1pt solid #94A3B8; padding-top:8pt; margin-top:10pt; text-decoration:underline;">
          Activity &amp; Program Reports / പ്രവർത്തന റിപ്പോർട്ട്
        </p>

        ${sectionsHtml}

        ${
          reportData.conclusion
            ? `
              <div style="margin-top:16pt; border-top:1pt solid #CBD5E1; padding-top:10pt;">
                <p style="font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:11.5pt; font-weight:bold; color:#0F172A; margin:0 0 4pt 0; text-transform:uppercase;">
                  Conclusion / ഉപസംഹാരം
                </p>
                <p style="text-align:justify; font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:11pt; line-height:1.65; color:#1E293B; text-indent:18pt; margin:0;">
                  ${escapeHtml(reportData.conclusion)}
                </p>
              </div>
            `
            : ''
        }

        <table width="100%" cellspacing="0" cellpadding="8" style="width:100%; border-collapse:collapse; border-top:1pt solid #94A3B8; margin-top:28pt;">
          <tr>
            <td width="33%" style="text-align:center; vertical-align:bottom; font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:9.5pt;">
              <div style="height:26pt; color:#64748B; font-style:italic;">Sd/-</div>
              <div style="border-top:1pt solid #94A3B8; padding-top:4pt; font-weight:bold; color:#0F172A;">
                ${escapeHtml(reportData.gensecName || '')}
              </div>
              <div style="color:#475569; font-size:8.5pt;">
                ${escapeHtml(reportData.gensecTitle || '')}
              </div>
            </td>
            <td width="33%" style="text-align:center; vertical-align:bottom; font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:9.5pt;">
              <div style="height:26pt; color:#64748B; font-style:italic;">Sd/-</div>
              <div style="border-top:1pt solid #94A3B8; padding-top:4pt; font-weight:bold; color:#0F172A;">
                ${escapeHtml(reportData.chairmanName || '')}
              </div>
              <div style="color:#475569; font-size:8.5pt;">
                ${escapeHtml(reportData.chairmanTitle || '')}
              </div>
            </td>
            <td width="34%" style="text-align:center; vertical-align:bottom; font-family:'Noto Sans Malayalam','Calibri',sans-serif; font-size:9.5pt;">
              <div style="height:26pt; color:#64748B; font-style:italic;">Sd/-</div>
              <div style="border-top:1pt solid #94A3B8; padding-top:4pt; font-weight:bold; color:#0F172A;">
                ${escapeHtml(reportData.staffAdvisorName || '')}
              </div>
              <div style="color:#475569; font-size:8.5pt;">
                ${escapeHtml(reportData.staffAdvisorTitle || '')}
              </div>
            </td>
          </tr>
        </table>
      `;
    }

    const wordDoc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page WordSection1 {
      size: 595.3pt 841.9pt;
      margin: 18mm 16mm 18mm 16mm;
      mso-header-margin: 12mm;
      mso-footer-margin: 12mm;
    }
    div.WordSection1 {
      page: WordSection1;
    }
    body {
      font-family: 'Noto Sans Malayalam', 'Calibri', 'Inter', Arial, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
    }
  </style>
</head>
<body>
  <div class="WordSection1">
    ${bodyHtml}
  </div>
</body>
</html>`;

    const safeName = String(filename || 'MUSF_Report')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_|_$/g, '');
    const blob = new Blob(['\ufeff', wordDoc], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName.endsWith('.doc') ? safeName : `${safeName}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    console.error('Error generating Word document:', err);
    return false;
  }
};
