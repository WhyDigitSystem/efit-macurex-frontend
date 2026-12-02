import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for an FG Transfer Slip.
 * Mirrors the visual style of the other module PDFs, in landscape A4
 * because the Transfer Details table has many columns.
 *
 * @param {Object} payload
 * @param {Object} payload.company  - { name }
 * @param {Object} payload.slip     - header fields
 * @param {Array}  payload.items    - transfer detail rows
 * @param {Object} payload.summary  - { totalQty, remarks }
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateFGTransferSlipPDF = ({
  company,
  slip,
  items,
  summary,
}) => {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const MARGIN = 10;
  const CONTENT_W = pageWidth - MARGIN * 2; // 277
  const RIGHT = pageWidth - MARGIN;

  // ---------- Palette ----------
  const PRIMARY = [30, 64, 175];
  const DARK = [31, 41, 55];
  const MUTED = [107, 114, 128];
  const LIGHT_BG = [243, 244, 246];
  const BORDER = [209, 213, 219];
  const WHITE = [255, 255, 255];

  // ---------- Helpers ----------
  const safe = (v) => {
    if (v === undefined || v === null) return "-";
    const s = String(v).trim();
    return s.length === 0 ? "-" : s;
  };

  const formatDate = (d) => {
    if (!d) return "-";
    try {
      let date;
      if (typeof d === "string" && /^\d{2}-\d{2}-\d{4}$/.test(d)) {
        const [dd, mm, yyyy] = d.split("-");
        date = new Date(`${yyyy}-${mm}-${dd}`);
      } else {
        date = new Date(d);
      }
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

  const ensureSpace = (needed) => {
    if (y + needed > pageHeight - 20) {
      doc.addPage();
      y = MARGIN;
    }
  };

  /* =========================================================
     HEADER BAND
     ========================================================= */
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("FG TRANSFER SLIP", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "FG Transfer Slip", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Transfer No: ${slip.transferNo}`), RIGHT, 11, {
    align: "right",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(slip.transferDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`${slip.fromLocation}  to  ${slip.toLocation}`), RIGHT, 22, {
    align: "right",
  });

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
     LABEL / VALUE GRID — 4 columns (landscape), supports col span
     ========================================================= */
  const GRID_COLS = 4;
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

      ensureSpace(rowH);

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
     TRANSFER SLIP DETAILS
     ========================================================= */
  drawSectionTitle("Transfer Slip Details");

  drawGrid([
    [
      { label: "Transfer No", value: slip.transferNo },
      { label: "Transfer Date", value: formatDate(slip.transferDate) },
      { label: "Plant", value: slip.plantName },
      { label: "Belongs To", value: slip.belongsTo },
    ],
    [
      { label: "From Location", value: slip.fromLocation },
      { label: "To Location", value: slip.toLocation },
      { label: "Scrap Location", value: slip.scrapLocation },
      { label: "Rate", value: formatCurrency(slip.rate) },
    ],
    [
      { label: "FG Item Code", value: slip.fgItemCode },
      { label: "FG Item Description", value: slip.fgItemDescription, span: 2 },
      { label: "BOM ID", value: slip.bomId },
    ],
    [
      { label: "Schedule No", value: slip.scheduleNo },
      { label: "Schedule Date", value: formatDate(slip.scheduleDate) },
      { label: "Scheduled Qty", value: formatQty(slip.scheduledQty) },
      { label: "Qty For Inspection", value: formatQty(slip.qtyForInspection) },
    ],
    [
      { label: "Customer Code", value: slip.customerCode },
      { label: "Customer Name", value: slip.customerName, span: 3 },
    ],
  ]);

  y += 4;

  /* =========================================================
     TRANSFER DETAILS TABLE
     ========================================================= */
  ensureSpace(40);
  drawSectionTitle("Transfer Details");

  const hasItems = Array.isArray(items) && items.length > 0;

  const detailRows = hasItems
    ? items.map((item, idx) => [
        idx + 1,
        safe(item.itemCode),
        safe(item.itemDescription),
        safe(item.unit),
        formatQty(item.bomQty),
        formatQty(item.availableStock),
        formatQty(item.consumptionAsPerBom),
        formatQty(item.wastageQty),
        formatQty(item.consumedQty),
        formatCurrency(item.rate),
        formatCurrency(item.value),
        safe(item.scrapId),
        formatQty(item.scrapQty),
        safe(item.scrapUnit),
        formatCurrency(item.scrapTotal),
      ])
    : [
        [
          "-",
          "-",
          "No items",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
          "-",
        ],
      ];

  autoTable(doc, {
    startY: y,
    head: [
      [
        "#",
        "Item Code",
        "Item Description",
        "Unit",
        "BOM Qty",
        "Available Stock",
        "Consumption As Per BOM",
        "Wastage Qty",
        "Consumed Qty",
        "Rate",
        "Value",
        "Scrap ID",
        "Scrap Qty",
        "Scrap Unit",
        "Scrap Total",
      ],
    ],
    body: detailRows,
    theme: "grid",
    margin: { left: MARGIN, right: MARGIN },
    tableWidth: CONTENT_W,
    styles: {
      fontSize: 7,
      cellPadding: { top: 1.6, bottom: 1.6, left: 1.4, right: 1.4 },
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
      fontSize: 7,
      halign: "center",
    },
    bodyStyles: { fontSize: 7 },
    alternateRowStyles: { fillColor: [249, 250, 251] },
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { cellWidth: 22 },
      2: { cellWidth: 40 },
      3: { halign: "center", cellWidth: 12 },
      4: { halign: "right", cellWidth: 16 },
      5: { halign: "right", cellWidth: 18 },
      6: { halign: "right", cellWidth: 20 },
      7: { halign: "right", cellWidth: 16 },
      8: { halign: "right", cellWidth: 18 },
      9: { halign: "right", cellWidth: 15 },
      10: { halign: "right", cellWidth: 20 },
      11: { cellWidth: 22 },
      12: { halign: "right", cellWidth: 15 },
      13: { halign: "center", cellWidth: 13 },
      14: { halign: "right", cellWidth: 22 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  /* =========================================================
     TOTALS
     ========================================================= */
  const rowsConsumedQty = hasItems
    ? items.reduce((s, r) => s + (Number(r.consumedQty) || 0), 0)
    : 0;
  const totalValue = hasItems
    ? items.reduce((s, r) => s + (Number(r.value) || 0), 0)
    : 0;
  const totalScrapValue = hasItems
    ? items.reduce((s, r) => s + (Number(r.scrapTotal) || 0), 0)
    : 0;

  const totalQty =
    summary?.totalQty !== undefined &&
    summary?.totalQty !== null &&
    summary?.totalQty !== ""
      ? Number(summary.totalQty) || 0
      : rowsConsumedQty;

  ensureSpace(28);

  const boxW = 90;
  const boxX = RIGHT - boxW;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Total Value", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(formatCurrency(totalValue), RIGHT - 3, y + 4, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text("Total Scrap Value", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(formatCurrency(totalScrapValue), RIGHT - 3, y + 4, {
    align: "right",
  });
  y += 6;

  doc.setFillColor(...PRIMARY);
  doc.rect(boxX, y, boxW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("TOTAL QTY", boxX + 3, y + 5.8);
  doc.setFontSize(10);
  doc.text(formatQty(totalQty), RIGHT - 3, y + 5.8, { align: "right" });

  y += 14;

  /* =========================================================
     REMARKS
     ========================================================= */
  if (summary?.remarks && String(summary.remarks).trim()) {
    const lines = doc.splitTextToSize(
      String(summary.remarks).trim(),
      CONTENT_W - 6,
    );

    ensureSpace(8.5 + lines.length * 3.8 + 4 + 20);

    drawSectionTitle("Remarks");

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
     SIGNATURE BLOCK
     ========================================================= */
  ensureSpace(24);

  const sigY = Math.max(y + 12, pageHeight - 32);
  const SIGN_GAP = 10;
  const SIGN_W = (CONTENT_W - SIGN_GAP * 2) / 3;
  const sigLabels = ["Issued By", "Received By", "Authorised Signatory"];

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);

  sigLabels.forEach((label, i) => {
    const x = MARGIN + i * (SIGN_W + SIGN_GAP);
    doc.line(x, sigY, x + SIGN_W, sigY);
    doc.text(label, x + SIGN_W / 2, sigY + 5, { align: "center" });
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
      `FG Transfer Slip - ${safe(slip.transferNo)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (slip.transferNo || "FGTransferSlip")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateFGTransferSlipPDF;
