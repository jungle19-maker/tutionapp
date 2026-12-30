import ExcelJS from 'exceljs';

export async function sendExcelWorkbook(res, { filename, sheetName, columns, rows, title }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Rishi Classes Tuition Management System';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet((sheetName || 'Report').slice(0, 31));
  sheet.columns = columns.map((col) => ({
    header: col.header,
    key: col.key,
    width: col.width || 18,
  }));

  if (title) {
    sheet.insertRow(1, [title]);
    sheet.mergeCells(1, 1, 1, Math.max(columns.length, 1));
    const titleCell = sheet.getCell(1, 1);
    titleCell.font = { bold: true, size: 14, color: { argb: 'FF1E1B4B' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
    sheet.getRow(1).height = 26;

    const headerRow = sheet.getRow(2);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4F46E5' },
    };
    headerRow.alignment = { vertical: 'middle' };
    headerRow.height = 22;
  } else {
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4F46E5' },
    };
  }

  for (const row of rows) {
    sheet.addRow(row);
  }

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}
