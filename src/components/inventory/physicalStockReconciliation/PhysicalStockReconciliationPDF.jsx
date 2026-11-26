import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Physical Stock Re-Conciliation.
 * Mirrors the visual style of the other module PDFs.
 *
 * @param {Object} payload
 * @param {Object} payload.company - { name }
 * @param {Object} payload.recon   - header fields
 * @param {Array}  payload.items   - reconciliation detail rows
 * @param {Object} payload.summary - { narration, preparedBy }
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generatePhysicalStockReconciliationPDF = ({
  company,
  recon,
  items,
  summary,
}) => {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const MARGIN = 12;
  const CONTENT_W = pageWidth - MARGIN * 2;
  const RIGHT = pageWidth - MARGIN;

  // ---------- Palette ----------
  const PRIMARY = [30, 64, 175];
  const DARK = [31, 41, 55];
  const MUTED = [107, 114, 128];
  const LIGHT_BG = [243, 244, 246];
  const BORDER = [209, 213, 219];
  const WHITE = [255, 255, 255];
  const NEGATIVE = [185, 28, 28];

  // ---------- Helpers ----------
  const safe = (v) => {
    if (v === undefined || v === null) return "-";
    const s = String(v).trim();
    return s.length === 0 ? "-" : s;
  };

  const formatDate = (d) => {
    if (!d) return "-";
    try {
      const date = new Date(d);
      if (isNaN(date.getTime())) return safe(d);
      return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return safe(d);
    }
  };

  const formatCurrency = (v) => {
    const n = Number(v) || 0;
    return n.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const formatQty = (v) => {
    const n = Number(v) || 0;
    return n.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 3,
    });
  };

  let y = MARGIN;

  /* =========================================================
     HEADER BAND
     ========================================================= */
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("PHYSICAL STOCK RE-CONCILIATION", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Physical Stock Re-Conciliation", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Doc No: ${recon.docId}`), RIGHT, 11, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(recon.docDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`Plant: ${recon.plantName}`), RIGHT, 22, { align: "right" });

  y = 34;

  /* =========================================================
     SECTION TITLE HELPER
     ========================================================= */
  const drawSectionTitle = (title) => {
    doc.setFillColor(...LIGHT_BG);
    doc.rect(MARGIN, y, CONTENT_W, 6.5, "F");
    doc.setTextColor(...PRIMARY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(safe(title).toUpperCase(), MARGIN + 3, y + 4.3);
    y += 8.5;
  };

  /* =========================================================
     LABEL / VALUE GRID — 3 columns, supports col span
     ========================================================= */
  const GRID_COLS = 3;
  const COL_W = CONTENT_W / GRID_COLS;
  const PAD_X = 1.5;
  const PAD_TOP = 1.5;
  const LABEL_H = 3;
  const GAP = 3.5;
  const VALUE_H = 3.6;
  const MIN_ROW_H = 8;

  const drawGrid = (rows) => {
    rows.forEach((row) => {
      const cellHeights = row.map((cell) => {
        const cellW = COL_W * (cell.span || 1);
        const lines = doc.splitTextToSize(safe(cell.value), cellW - PAD_X * 2);
        const count = Math.max(lines.length, 1);
        return PAD_TOP + LABEL_H + GAP + (count - 1) * VALUE_H + VALUE_H * 0.75;
      });
      const rowH = Math.max(...cellHeights, MIN_ROW_H);

      if (y + rowH > pageHeight - 20) {
        doc.addPage();
        y = MARGIN;
      }

      let col = 0;
      row.forEach((cell) => {
        const span = cell.span || 1;
        const cellW = COL_W * span;
        const x = MARGIN + col * COL_W;

        if (col > 0) {
          doc.setDrawColor(...BORDER);
          doc.setLineWidth(0.1);
          doc.line(x, y, x, y + rowH);
        }

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(...MUTED);
        doc.text(safe(cell.label), x + PAD_X, y + PAD_TOP + 2.3);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        const lines = doc.splitTextToSize(safe(cell.value), cellW - PAD_X * 2);
        let vy = y + PAD_TOP + LABEL_H + GAP;
        lines.forEach((line) => {
          doc.text(String(line), x + PAD_X, vy);
          vy += VALUE_H;
        });

        col += span;
      });

      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.1);
      doc.line(MARGIN, y + rowH, RIGHT, y + rowH);

      y += rowH;
    });
  };

  /* =========================================================
     RECONCILIATION DETAILS
     ========================================================= */
  drawSectionTitle("Reconciliation Details");

  drawGrid([
    [
      { label: "Doc No", value: recon.docId },
      { label: "Doc Date", value: formatDate(recon.docDate) },
      { label: "Time", value: recon.time },
    ],
    [
      { label: "Plant", value: recon.plantName },
      { label: "Location Type", value: recon.locationTypeName },
      { label: "Location", value: recon.locationName },
    ],
    [
      { label: "Ref. No", value: recon.refNo },
      { label: "Ref. Date", value: formatDate(recon.refDate) },
      { label: "Belongs To", value: recon.belongsTo },
    ],
    [
      { label: "Financial Year", value: recon.financialYear },
      { label: "Approved By PM", value: recon.approvalStatus },
      { label: "Prepared By", value: summary?.preparedBy },
    ],
  ]);

  y += 4;

  /* =========================================================
     PHYSICAL STOCK DETAIL TABLE
     ========================================================= */
  if (y > pageHeight - 50) {
    doc.addPage();
    y = MARGIN;
  }
  drawSectionTitle("Physical Stock Detail");

  const hasItems = Array.isArray(items) && items.length > 0;

  const detailRows = hasItems
    ? items.map((item, idx) => [
        idx + 1,
        safe(item.itemCode),
        safe(item.itemDescription),
        safe(item.unit),
        formatQty(item.bookStock),
        formatQty(item.actualQty),
        formatQty(item.difference),
        formatCurrency(item.lcRate),
        formatCurrency(item.rate),
        safe(item.reasonCode),
        formatCurrency(item.amount),
      ])
    : [["-", "-", "No items", "-", "-", "-", "-", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: y,
    head: [
      [
        "#",
        "Item Code",
        "Description",
        "Unit",
        "Book Stock",
        "Actual Qty",
        "Difference",
        "LC Rate",
        "Rate",
        "Reason",
        "Amount",
      ],
    ],
    body: detailRows,
    theme: "grid",
    margin: { left: MARGIN, right: MARGIN },
    tableWidth: CONTENT_W,
    styles: {
      fontSize: 7,
      cellPadding: { top: 1.6, bottom: 1.6, left: 1.3, right: 1.3 },
      textColor: DARK,
      lineColor: BORDER,
      lineWidth: 0.1,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: PRIMARY,
      textColor: WHITE,
      fontStyle: "bold",
      fontSize: 6.5,
      halign: "center",
    },
    bodyStyles: { fontSize: 7 },
    alternateRowStyles: { fillColor: [249, 250, 251] },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { cellWidth: 20 },
      2: { cellWidth: 34 },
      3: { halign: "center", cellWidth: 11 },
      4: { halign: "right", cellWidth: 16 },
      5: { halign: "right", cellWidth: 16 },
      6: { halign: "right", cellWidth: 15 },
      7: { halign: "right", cellWidth: 14 },
      8: { halign: "right", cellWidth: 14 },
      9: { cellWidth: 14 },
      10: { halign: "right", cellWidth: 24 },
    },
    // negative differences (stock shortage) shown in red
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 6 && hasItems) {
        const diff = Number(items[data.row.index]?.difference) || 0;
        if (diff < 0) {
          data.cell.styles.textColor = NEGATIVE;
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  /* =========================================================
     TOTALS
     ========================================================= */
  const totalAmount = hasItems
    ? items.reduce((s, r) => s + (Number(r.amount) || 0), 0)
    : 0;

  if (y + 16 > pageHeight - 20) {
    doc.addPage();
    y = MARGIN;
  }

  const boxW = 90;
  const boxX = RIGHT - boxW;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Total Items", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(String(hasItems ? items.length : 0), RIGHT - 3, y + 4, {
    align: "right",
  });
  y += 6;

  doc.setFillColor(...PRIMARY);
  doc.rect(boxX, y, boxW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("TOTAL AMOUNT", boxX + 3, y + 5.8);
  doc.setFontSize(10);
  doc.text(`Rs. ${formatCurrency(totalAmount)}`, RIGHT - 3, y + 5.8, {
    align: "right",
  });

  y += 14;

  /* =========================================================
     NARRATION
     ========================================================= */
  if (summary?.narration && String(summary.narration).trim()) {
    const lines = doc.splitTextToSize(
      String(summary.narration).trim(),
      CONTENT_W - 6,
    );

    if (y + 8.5 + lines.length * 3.8 + 4 > pageHeight - 40) {
      doc.addPage();
      y = MARGIN;
    }

    drawSectionTitle("Narration");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...DARK);
    lines.forEach((line) => {
      doc.text(String(line), MARGIN + 3, y + 2);
      y += 3.8;
    });

    y += 4;
  }

  /* =========================================================
     SIGNATURE BLOCK — prepared-by name printed above the line
     ========================================================= */
  if (y > pageHeight - 32) {
    doc.addPage();
    y = MARGIN;
  }

  const sigY = Math.max(y + 12, pageHeight - 32);
  const SIGN_GAP = 10;
  const SIGN_W = (CONTENT_W - SIGN_GAP * 2) / 3;
  const signatories = [
    { label: "Prepared By", name: summary?.preparedBy },
    { label: "Store In-charge", name: "" },
    { label: "Approved By (PM)", name: "" },
  ];

  signatories.forEach((s, i) => {
    const x = MARGIN + i * (SIGN_W + SIGN_GAP);

    if (s.name && String(s.name).trim()) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
      doc.text(String(s.name).trim(), x + SIGN_W / 2, sigY - 2, {
        align: "center",
      });
    }

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(x, sigY, x + SIGN_W, sigY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(s.label, x + SIGN_W / 2, sigY + 5, { align: "center" });
  });

  /* =========================================================
     FOOTER
     ========================================================= */
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.1);
    doc.line(MARGIN, pageHeight - 12, RIGHT, pageHeight - 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...MUTED);

    const now = new Date();
    const stamp = `${now.toLocaleDateString("en-GB")} ${now.toLocaleTimeString(
      "en-GB",
      { hour: "2-digit", minute: "2-digit" },
    )}`;

    doc.text(`Generated: ${stamp}`, MARGIN, pageHeight - 7);
    doc.text(
      `Physical Stock Re-Conciliation — ${safe(recon.docId)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (recon.docId || "PhysicalStockReconciliation")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generatePhysicalStockReconciliationPDF;
