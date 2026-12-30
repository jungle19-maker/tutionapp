import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate, formatMonth, getInitials } from './format.js';

export function exportReceiptToPdf(receipt) {
  const { payment, institute, billingSummary } = receipt;
  const doc = new jsPDF({ unit: 'pt', format: 'a5' });
  const w = doc.internal.pageSize.getWidth();

  doc.setFillColor(59, 130, 246);
  doc.rect(0, 0, w, 72, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(institute?.name || 'Rishi Classes', 28, 34);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Fee Payment Receipt', 28, 52);
  doc.setFont('helvetica', 'bold');
  doc.text(payment.receiptNumber, w - 28, 42, { align: 'right' });

  const s = payment.studentSnapshot || {};
  doc.setTextColor(30, 41, 59);
  autoTable(doc, {
    startY: 92,
    theme: 'plain',
    styles: { fontSize: 9.5, cellPadding: 4 },
    body: [
      ['Student', s.fullName || '—', 'Date', formatDate(payment.paymentDate)],
      ['Class', `${s.className || ''}${s.section ? `-${s.section}` : ''}`, 'Month', formatMonth(payment.month)],
      ['Admission No', s.admissionNumber || '—', 'Method', payment.paymentMethod],
    ],
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [100, 116, 139] },
      2: { fontStyle: 'bold', textColor: [100, 116, 139] },
    },
    margin: { left: 28, right: 28 },
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 14,
    head: [['Description', 'Amount (INR)']],
    body: [
      [`Monthly Fee (${formatMonth(billingSummary.month)})`, `Rs. ${Number(billingSummary.monthDue).toFixed(2)}`],
      ['Paid (This Receipt)', `Rs. ${Number(payment.amount).toFixed(2)}`],
      ['Total Paid for Month', `Rs. ${Number(billingSummary.monthPaid).toFixed(2)}`],
      ['Remaining Balance', `Rs. ${Number(billingSummary.monthBalance).toFixed(2)}`],
    ],
    headStyles: { fillColor: [124, 58, 237], textColor: 255 },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
    margin: { left: 28, right: 28 },
  });

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Thank you! Rishi Classes', w / 2, doc.internal.pageSize.getHeight() - 28, { align: 'center' });
  doc.save(`receipt-${payment.receiptNumber}.pdf`);
}

async function fetchImageDataUrl(url) {
  if (!url) return null;
  try {
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function performanceColors(label) {
  switch (label) {
    case 'Excellent':
      return { fill: [16, 185, 129], soft: [236, 253, 245], text: [4, 120, 87] };
    case 'Very Good':
      return { fill: [59, 130, 246], soft: [239, 246, 255], text: [29, 78, 216] };
    case 'Good':
      return { fill: [139, 92, 246], soft: [245, 243, 255], text: [109, 40, 217] };
    case 'Needs Practice':
      return { fill: [249, 115, 22], soft: [255, 247, 237], text: [194, 65, 12] };
    default:
      return { fill: [148, 163, 184], soft: [241, 245, 249], text: [71, 85, 105] };
  }
}

function renderStudentMonthlyPage(doc, report, photoDataUrl) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const { student, month, tests = [], testsTaken, totalObtained, totalMaxMarks, avgPercentage, highestMarks, lowestMarks, performance } = report;
  const perf = performanceColors(performance);

  // Colorful Branded Header Banner
  doc.setFillColor(59, 130, 246);
  doc.rect(0, 0, w, 92, 'F');
  doc.setFillColor(124, 58, 237);
  doc.rect(w * 0.62, 0, w * 0.38, 92, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(22);
  doc.setFont('helvetica', 'bold');
  doc.text('RISHI CLASSES', 36, 40);
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text('Monthly Weekly Test Progress Report', 36, 62);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(formatMonth(month).toUpperCase(), w - 36, 42, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Saturday Weekly Tests', w - 36, 60, { align: 'right' });

  // Student Info Card
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(36, 112, w - 72, 82, 12, 12, 'FD');

  if (photoDataUrl) {
    try {
      const fmt = photoDataUrl.includes('image/png') ? 'PNG' : photoDataUrl.includes('image/webp') ? 'WEBP' : 'JPEG';
      doc.addImage(photoDataUrl, fmt, 50, 123, 60, 60);
    } catch {
      doc.setFillColor(124, 58, 237);
      doc.roundedRect(50, 123, 60, 60, 10, 10, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text(getInitials(student.fullName), 80, 159, { align: 'center' });
    }
  } else {
    doc.setFillColor(124, 58, 237);
    doc.roundedRect(50, 123, 60, 60, 10, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(getInitials(student.fullName), 80, 159, { align: 'center' });
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text(student.fullName, 126, 145);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Class ${student.className}${student.section ? `-${student.section}` : ''}   •   ${student.admissionNumber}`, 126, 166);

  // Performance Badge inside student card
  doc.setFillColor(...perf.soft);
  doc.setDrawColor(...perf.fill);
  doc.roundedRect(w - 178, 134, 126, 36, 10, 10, 'FD');
  doc.setTextColor(...perf.text);
  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.text(performance, w - 115, 156, { align: 'center' });

  // 4 Colorful KPI Summary Boxes
  const kpis = [
    { label: 'TOTAL MARKS', value: testsTaken ? `${totalObtained} / ${totalMaxMarks}` : '—', bg: [239, 246, 255], fg: [29, 78, 216] },
    { label: 'AVERAGE %', value: avgPercentage !== null ? `${avgPercentage}%` : '—', bg: [245, 243, 255], fg: [109, 40, 217] },
    { label: 'HIGHEST', value: highestMarks ? `${highestMarks.marksObtained}/${highestMarks.totalMarks}` : '—', bg: [236, 253, 245], fg: [4, 120, 87] },
    { label: 'LOWEST', value: lowestMarks ? `${lowestMarks.marksObtained}/${lowestMarks.totalMarks}` : '—', bg: [255, 247, 237], fg: [194, 65, 12] },
  ];

  const boxGap = 10;
  const boxW = (w - 72 - boxGap * 3) / 4;
  kpis.forEach((k, i) => {
    const x = 36 + i * (boxW + boxGap);
    doc.setFillColor(...k.bg);
    doc.roundedRect(x, 210, boxW, 56, 10, 10, 'F');
    doc.setTextColor(...k.fg);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text(k.label, x + boxW / 2, 228, { align: 'center' });
    doc.setFontSize(14);
    doc.text(k.value, x + boxW / 2, 250, { align: 'center' });
  });

  // Weekly Saturday Test Results Table
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Weekly Saturday Test Results', 36, 294);

  const tableBody = tests.length
    ? tests.map((t, idx) => [
        `Week ${idx + 1}`,
        formatDate(t.testDate),
        t.taken ? `${t.marksObtained}` : 'Not Taken',
        t.taken ? `${t.totalMarks}` : '—',
        t.taken ? `${t.percentage}%` : '—',
      ])
    : [['—', 'No weekly tests recorded this month', '—', '—', '—']];

  autoTable(doc, {
    startY: 304,
    head: [['Week', 'Saturday Date', 'Marks Obtained', 'Total Marks', 'Percentage']],
    body: tableBody,
    theme: 'striped',
    headStyles: { fillColor: [59, 130, 246], textColor: 255, fontSize: 9.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 9.5, textColor: [30, 41, 59] },
    columnStyles: {
      2: { halign: 'center', fontStyle: 'bold' },
      3: { halign: 'center' },
      4: { halign: 'center', fontStyle: 'bold' },
    },
    margin: { left: 36, right: 36 },
  });

  // Simple Vector Progress Graph
  const chartTop = doc.lastAutoTable.finalY + 26;
  const chartBoxH = 148;
  if (chartTop + chartBoxH < h - 70) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(36, chartTop, w - 72, chartBoxH, 12, 12, 'FD');
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('Weekly Progress Graph (%)', 50, chartTop + 22);

    const plotX = 56;
    const plotY = chartTop + 36;
    const plotW = w - 112;
    const plotH = 82;

    // Baseline
    doc.setDrawColor(203, 213, 225);
    doc.line(plotX, plotY + plotH, plotX + plotW, plotY + plotH);

    if (tests.length > 0) {
      const slotW = plotW / tests.length;
      const barW = Math.min(44, slotW * 0.55);
      const barColors = [
        [59, 130, 246],
        [139, 92, 246],
        [16, 185, 129],
        [249, 115, 22],
        [14, 165, 233],
      ];

      tests.forEach((t, idx) => {
        const cx = plotX + slotW * idx + slotW / 2;
        if (t.taken) {
          const bh = Math.max(4, (t.percentage / 100) * plotH);
          const color = barColors[idx % barColors.length];
          doc.setFillColor(...color);
          doc.roundedRect(cx - barW / 2, plotY + plotH - bh, barW, bh, 4, 4, 'F');
          doc.setTextColor(...color);
          doc.setFontSize(9);
          doc.setFont('helvetica', 'bold');
          doc.text(`${Math.round(t.percentage)}%`, cx, plotY + plotH - bh - 5, { align: 'center' });
        } else {
          doc.setTextColor(148, 163, 184);
          doc.setFontSize(8);
          doc.text('N/A', cx, plotY + plotH - 6, { align: 'center' });
        }
        doc.setTextColor(71, 85, 105);
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'normal');
        doc.text(t.testDate.slice(5), cx, plotY + plotH + 14, { align: 'center' });
      });
    } else {
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(10);
      doc.text('No weekly test marks recorded for this month.', w / 2, plotY + plotH / 2, { align: 'center' });
    }
  }

  // Note on missing tests + Footer
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Note: Missed/not-taken tests are shown as "Not Taken" and excluded from average, highest, and lowest marks.', 36, h - 56);
  doc.setDrawColor(226, 232, 240);
  doc.line(36, h - 42, w - 36, h - 42);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(59, 130, 246);
  doc.text('RISHI CLASSES', 36, h - 26);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated on ${new Date().toLocaleDateString('en-IN')}`, w - 36, h - 26, { align: 'right' });
}

async function appendPaperPhotosAppendix(doc, report) {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const studentPapers = [];
  for (const t of report.tests || []) {
    for (const p of t.papers || []) {
      studentPapers.push({ testDate: t.testDate, url: p.url, name: p.originalName });
    }
  }
  if (!studentPapers.length) return;

  doc.addPage();
  doc.setFillColor(124, 58, 237);
  doc.rect(0, 0, w, 58, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('RISHI CLASSES — Test Paper Appendix', 36, 30);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`${report.student.fullName} (Class ${report.student.className}) • ${formatMonth(report.month)}`, 36, 46);

  const cols = 2;
  const gap = 16;
  const cardW = (w - 72 - gap) / cols;
  const cardH = 300;
  let y = 78;

  for (let i = 0; i < studentPapers.length; i += 1) {
    const col = i % cols;
    if (i > 0 && col === 0) {
      y += cardH + 26;
      if (y + cardH > h - 40) {
        doc.addPage();
        y = 48;
      }
    }
    const x = 36 + col * (cardW + gap);
    const item = studentPapers[i];
    const dataUrl = await fetchImageDataUrl(item.url);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, cardW, cardH + 20, 8, 8, 'FD');

    if (dataUrl) {
      try {
        const fmt = dataUrl.includes('image/png') ? 'PNG' : dataUrl.includes('image/webp') ? 'WEBP' : 'JPEG';
        doc.addImage(dataUrl, fmt, x + 8, y + 8, cardW - 16, cardH - 12, undefined, 'FAST');
      } catch {
        doc.setTextColor(148, 163, 184);
        doc.setFontSize(9);
        doc.text('Image preview unavailable', x + cardW / 2, y + cardH / 2, { align: 'center' });
      }
    } else {
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(9);
      doc.text('Image unavailable', x + cardW / 2, y + cardH / 2, { align: 'center' });
    }

    doc.setTextColor(51, 65, 85);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`${formatDate(item.testDate)} • Photo ${i + 1}`, x + cardW / 2, y + cardH + 12, { align: 'center' });
  }
}

export async function exportSingleMonthlyTestPdf(report, { includePhotos = false } = {}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const photo = await fetchImageDataUrl(report.student?.photoUrl);
  renderStudentMonthlyPage(doc, report, photo);
  if (includePhotos) {
    await appendPaperPhotosAppendix(doc, report);
  }
  const safeName = (report.student?.fullName || 'student').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`RishiClasses-${safeName}-${report.month}.pdf`);
}

export async function exportAllMonthlyTestPdfs(reports, month, { includePhotos = false } = {}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  for (let i = 0; i < reports.length; i += 1) {
    if (i > 0) doc.addPage();
    const photo = await fetchImageDataUrl(reports[i].student?.photoUrl);
    renderStudentMonthlyPage(doc, reports[i], photo);
    if (includePhotos) {
      await appendPaperPhotosAppendix(doc, reports[i]);
    }
  }
  doc.save(`RishiClasses-All-Students-${month}.pdf`);
}
