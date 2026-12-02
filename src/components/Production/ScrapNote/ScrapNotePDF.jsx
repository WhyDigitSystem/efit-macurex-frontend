import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Scrap Note.
 * Mirrors the visual style of the FG Transfer Slip PDF, in portrait A4.
 *
 * @param {Object} payload
 * @param {Object} payload.company        - { name }
 * @param {Object} payload.note           - header fields
 * @param {Array}  payload.scrapItems     - scrap detail rows
 * @param {Array}  payload.reasons        - reason detail rows
 * @param {Object} payload.summary        - approvals / people / narration
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateScrapNotePDF = ({
  company,
  note,
  scrapItems,
  reasons,
  summary,
}) => {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const MARGIN = 10;
  const CONTENT_W = pageWidth - MARGIN * 2; // 190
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
  doc.text("SCRAP NOTE", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Scrap Note", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Scrap Note No: ${note.scrapNoteNo}`), RIGHT, 11, {
    align: "right",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(note.scrapNoteDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`${note.fromLocation}  to  ${note.toLocation}`), RIGHT, 22, {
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
     LABEL / VALUE GRID — 3 columns (portrait), supports col span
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
     SCRAP NOTE DETAILS
     ========================================================= */
  drawSectionTitle("Scrap Note Details");

  drawGrid([
    [
      { label: "Scrap Note No", value: note.scrapNoteNo },
      { label: "Scrap Note Date", value: formatDate(note.scrapNoteDate) },
      { label: "Time", value: note.time },
    ],
    [
      { label: "Plant", value: note.plantName },
      { label: "Belongs To", value: note.belongsTo },
      { label: "Department", value: note.department },
    ],
    [
      { label: "From Location", value: note.fromLocation },
      { label: "To Location", value: note.toLocation },
      { label: "Schedule Order No", value: note.scheduleOrderNo },
    ],
    [
      { label: "FG Part No", value: note.fgPartNo },
      { label: "BOM ID", value: note.bomId },
      { label: "Scrap Part No", value: note.scrapPartNo },
    ],
  ]);

  y += 4;

  /* =========================================================
     SCRAP DETAILS TABLE
     ========================================================= */
  ensureSpace(40);
  drawSectionTitle("Scrap Details");

  const hasScrapItems = Array.isArray(scrapItems) && scrapItems.length > 0;

  const scrapRows = hasScrapItems
    ? scrapItems.map((item, idx) => [
        idx + 1,
        safe(item.itemCode),
        safe(item.itemDescription),
        safe(item.unit),
        formatQty(item.stock),
        formatQty(item.quantity),
        formatQty(item.weight),
        formatCurrency(item.rate),
        formatCurrency(item.value),
      ])
    : [["-", "-", "No items", "-", "-", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: y,
    head: [
      [
        "#",
        "Item Code",
        "Item Description",
        "Unit",
        "Stock",
        "Quantity",
        "Weight",
        "Rate",
        "Value",
      ],
    ],
    body: scrapRows,
    theme: "grid",
    margin: { left: MARGIN, right: MARGIN },
    tableWidth: CONTENT_W,
    styles: {
      fontSize: 7.5,
      cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 },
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
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { cellWidth: 24 },
      2: { cellWidth: 56 },
      3: { halign: "center", cellWidth: 14 },
      4: { halign: "right", cellWidth: 17 },
      5: { halign: "right", cellWidth: 17 },
      6: { halign: "right", cellWidth: 17 },
      7: { halign: "right", cellWidth: 17 },
      8: { halign: "right", cellWidth: 20 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  /* =========================================================
     TOTALS (scrap)
     ========================================================= */
  const totalQty = hasScrapItems
    ? scrapItems.reduce((s, r) => s + (Number(r.quantity) || 0), 0)
    : 0;
  const totalWeight = hasScrapItems
    ? scrapItems.reduce((s, r) => s + (Number(r.weight) || 0), 0)
    : 0;
  const rowsTotalValue = hasScrapItems
    ? scrapItems.reduce((s, r) => s + (Number(r.value) || 0), 0)
    : 0;

  const totalScrapValue =
    summary?.totalScrapValue !== undefined &&
    summary?.totalScrapValue !== null &&
    summary?.totalScrapValue !== ""
      ? Number(summary.totalScrapValue) || 0
      : rowsTotalValue;

  ensureSpace(30);

  const boxW = 80;
  const boxX = RIGHT - boxW;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Total Quantity", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(formatQty(totalQty), RIGHT - 3, y + 4, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text("Total Weight", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(formatQty(totalWeight), RIGHT - 3, y + 4, { align: "right" });
  y += 6;

  doc.setFillColor(...PRIMARY);
  doc.rect(boxX, y, boxW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("TOTAL SCRAP VALUE", boxX + 3, y + 5.8);
  doc.setFontSize(10);
  doc.text(formatCurrency(totalScrapValue), RIGHT - 3, y + 5.8, {
    align: "right",
  });

  y += 14;

  /* =========================================================
     REASON DETAILS TABLE
     ========================================================= */
  ensureSpace(30);
  drawSectionTitle("Reason Details");

  const hasReasons = Array.isArray(reasons) && reasons.length > 0;

  const reasonRows = hasReasons
    ? reasons.map((r, idx) => [
        idx + 1,
        safe(r.reasonCode),
        safe(r.reasonDescription),
        formatQty(r.rejQty),
      ])
    : [["-", "-", "No reasons", "-"]];

  autoTable(doc, {
    startY: y,
    head: [["#", "Reason Code", "Reason Description", "Rejected Qty"]],
    body: reasonRows,
    theme: "grid",
    margin: { left: MARGIN, right: MARGIN },
    tableWidth: CONTENT_W,
    styles: {
      fontSize: 7.5,
      cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 },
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
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { cellWidth: 36 },
      2: { cellWidth: 112 },
      3: { halign: "right", cellWidth: 34 },
    },
  });

  y = doc.lastAutoTable.finalY + 6;

  /* =========================================================
     SCRAP SUMMARY / APPROVALS
     ========================================================= */
  ensureSpace(40);
  drawSectionTitle("Scrap Summary");

  drawGrid([
    [
      { label: "Prepared By", value: summary?.preparedBy },
      { label: "Authorised By", value: summary?.authorisedBy },
      { label: "Scrap ID", value: summary?.scrapId },
    ],
    [
      { label: "PM Approval", value: summary?.pmApproval },
      { label: "Quality Approval", value: summary?.qualityApproval },
      { label: "Store Approval", value: summary?.storeApproval },
    ],
  ]);

  y += 4;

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
  const sigLabels = ["Prepared By", "Authorised By", "Received By"];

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
      `Scrap Note - ${safe(note.scrapNoteNo)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (note.scrapNoteNo || "ScrapNote")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateScrapNotePDF;
