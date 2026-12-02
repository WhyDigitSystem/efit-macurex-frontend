import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Consumption Entry.
 * Mirrors the visual style of the other module PDFs, in landscape A4
 * because the RM Consumption table has many columns.
 *
 * @param {Object} payload
 * @param {Object} payload.company   - { name }
 * @param {Object} payload.entry     - header fields
 * @param {Array}  payload.sfgItems  - SFG / FG consumption rows
 * @param {Array}  payload.rmItems   - RM consumption rows
 * @param {Object} payload.summary   - { narration }
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateConsumptionEntryPDF = ({
  company,
  entry,
  sfgItems,
  rmItems,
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
      if (Array.isArray(d)) {
        const [yy, mm, dd] = d;
        date = new Date(yy, (mm || 1) - 1, dd || 1);
      } else if (typeof d === "string" && /^\d{2}-\d{2}-\d{4}$/.test(d)) {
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
  doc.text("CONSUMPTION ENTRY", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Consumption Entry", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Doc Id: ${entry.docId}`), RIGHT, 11, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(entry.docDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`${entry.plantName}  |  ${entry.location}`), RIGHT, 22, {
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
     ENTRY DETAILS
     ========================================================= */
  drawSectionTitle("Consumption Entry Details");

  drawGrid([
    [
      { label: "Doc Id", value: entry.docId },
      { label: "Doc Date", value: formatDate(entry.docDate) },
      { label: "Plant", value: entry.plantName },
      { label: "Location", value: entry.location },
    ],
    [
      { label: "Type", value: entry.type },
      { label: "Consumption ?", value: entry.consumption },
      { label: "From Date", value: formatDate(entry.fromDate) },
      { label: "To Date", value: formatDate(entry.toDate) },
    ],
    [{ label: "Type (List)", value: entry.entryType, span: 4 }],
  ]);

  y += 4;

  /* =========================================================
     TABLE HELPER
     ========================================================= */
  const baseTableStyles = {
    theme: "grid",
    margin: { left: MARGIN, right: MARGIN },
    tableWidth: CONTENT_W,
    styles: {
      fontSize: 7.5,
      cellPadding: { top: 1.7, bottom: 1.7, left: 1.4, right: 1.4 },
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
      fontSize: 7.5,
      halign: "center",
    },
    bodyStyles: { fontSize: 7.5 },
    alternateRowStyles: { fillColor: [249, 250, 251] },
  };

  /* =========================================================
     SFG / FG CONSUMPTION
     ========================================================= */
  ensureSpace(40);
  drawSectionTitle("SFG / FG Consumption");

  const hasSfg = Array.isArray(sfgItems) && sfgItems.length > 0;

  autoTable(doc, {
    ...baseTableStyles,
    startY: y,
    head: [
      ["#", "SFG/FG Item Code", "Item Description", "Unit", "Consumed Qty"],
    ],
    body: hasSfg
      ? sfgItems.map((r, i) => [
          i + 1,
          safe(r.itemCode),
          safe(r.itemDescription),
          safe(r.unit),
          formatQty(r.consumedQty),
        ])
      : [["-", "-", "No items", "-", "-"]],
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { cellWidth: 40 },
      2: { cellWidth: 150 },
      3: { halign: "center", cellWidth: 35 },
      4: { halign: "right", cellWidth: 44 },
    },
  });

  y = doc.lastAutoTable.finalY + 6;

  /* =========================================================
     RM CONSUMPTION
     ========================================================= */
  ensureSpace(40);
  drawSectionTitle("RM Consumption");

  const hasRm = Array.isArray(rmItems) && rmItems.length > 0;

  autoTable(doc, {
    ...baseTableStyles,
    startY: y,
    head: [
      [
        "#",
        "Item Code",
        "Item Description",
        "Unit",
        "Consumption As Per BOM Qty",
        "Available Stock",
        "Actual Consumed Qty",
        "Wastage Qty",
        "Scrap Qty",
        "Total Consumed Qty",
        "Rate",
        "Amount",
      ],
    ],
    body: hasRm
      ? rmItems.map((r, i) => [
          i + 1,
          safe(r.itemCode),
          safe(r.itemDescription),
          safe(r.unit),
          formatQty(r.bomQty),
          formatQty(r.availableStock),
          formatQty(r.actualConsumedQty),
          formatQty(r.wastageQty),
          formatQty(r.scrapQty),
          formatQty(r.totalConsumedQty),
          formatCurrency(r.rate),
          formatCurrency(r.amount),
        ])
      : [
          [
            "-",
            "-",
            "No raw materials",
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
        ],
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { cellWidth: 24 },
      2: { cellWidth: 50 },
      3: { halign: "center", cellWidth: 14 },
      4: { halign: "right", cellWidth: 24 },
      5: { halign: "right", cellWidth: 22 },
      6: { halign: "right", cellWidth: 24 },
      7: { halign: "right", cellWidth: 20 },
      8: { halign: "right", cellWidth: 18 },
      9: { halign: "right", cellWidth: 24 },
      10: { halign: "right", cellWidth: 20 },
      11: { halign: "right", cellWidth: 29 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  /* =========================================================
     TOTALS
     ========================================================= */
  const totalSfgQty = hasSfg
    ? sfgItems.reduce((s, r) => s + (Number(r.consumedQty) || 0), 0)
    : 0;
  const totalRmQty = hasRm
    ? rmItems.reduce((s, r) => s + (Number(r.totalConsumedQty) || 0), 0)
    : 0;
  const totalAmount = hasRm
    ? rmItems.reduce((s, r) => s + (Number(r.amount) || 0), 0)
    : 0;

  ensureSpace(28);

  const boxW = 90;
  const boxX = RIGHT - boxW;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Total SFG / FG Consumed Qty", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(formatQty(totalSfgQty), RIGHT - 3, y + 4, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text("Total RM Consumed Qty", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(formatQty(totalRmQty), RIGHT - 3, y + 4, { align: "right" });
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

    ensureSpace(8.5 + lines.length * 3.8 + 4 + 20);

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
     SIGNATURE BLOCK
     ========================================================= */
  ensureSpace(24);

  const sigY = Math.max(y + 12, pageHeight - 32);
  const SIGN_GAP = 10;
  const SIGN_W = (CONTENT_W - SIGN_GAP * 2) / 3;
  const sigLabels = ["Prepared By", "Checked By", "Authorised Signatory"];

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
      `Consumption Entry - ${safe(entry.docId)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (entry.docId || "ConsumptionEntry")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateConsumptionEntryPDF;
