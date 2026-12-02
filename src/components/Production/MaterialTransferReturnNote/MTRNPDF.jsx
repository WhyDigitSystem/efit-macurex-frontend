import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Material Transfer/Return Note.
 * Mirrors the visual style of the other module PDFs, in landscape A4
 * because the Item Transfer Details table has many columns.
 *
 * @param {Object} payload
 * @param {Object} payload.company  - { name }
 * @param {Object} payload.note     - header fields
 * @param {Array}  payload.items    - item transfer detail rows
 * @param {Object} payload.summary  - { approvedByPm, approvedByQc, approvedByStores, narration }
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateMTRNPDF = ({ company, note, items, summary }) => {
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
  doc.text("MATERIAL TRANSFER / RETURN NOTE", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Material Transfer/Return Note", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`MTRN No: ${note.mtrnNo}`), RIGHT, 11, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(note.mtrnDate)}`), RIGHT, 17, {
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
     MTRN DETAILS
     ========================================================= */
  drawSectionTitle("MTRN Details");

  drawGrid([
    [
      { label: "MTRN No", value: note.mtrnNo },
      { label: "MTRN Date", value: formatDate(note.mtrnDate) },
      { label: "Type", value: note.type },
      { label: "Plant", value: note.plantName },
    ],
    [
      { label: "Belongs To", value: note.belongsTo },
      { label: "From Location", value: note.fromLocation },
      { label: "To Location", value: note.toLocation },
      { label: "Time", value: note.time },
    ],
    [
      { label: "FG / SFG Part No", value: note.fgItemCode },
      { label: "FG / SFG Description", value: note.fgItemDescription, span: 2 },
      { label: "Sch. Order No", value: note.schOrderNo },
    ],
    [
      { label: "Prepared By", value: note.preparedBy },
      { label: "Approved By PM", value: summary?.approvedByPm },
      { label: "Approved By Q/C", value: summary?.approvedByQc },
      { label: "Approved By Stores", value: summary?.approvedByStores },
    ],
  ]);

  y += 4;

  /* =========================================================
     ITEM TRANSFER DETAILS TABLE
     ========================================================= */
  ensureSpace(40);
  drawSectionTitle("Item Transfer Details");

  const hasItems = Array.isArray(items) && items.length > 0;

  const detailRows = hasItems
    ? items.map((item, idx) => [
        idx + 1,
        safe(item.itemCode),
        safe(item.itemDescription),
        safe(item.unit),
        formatQty(item.availableQty),
        formatQty(item.qty),
        formatCurrency(item.rate),
        formatCurrency(item.value),
        safe(item.reason),
        safe(item.supplierId),
        safe(item.supplierName),
      ])
    : [["-", "-", "No items", "-", "-", "-", "-", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: y,
    head: [
      [
        "#",
        "Item Code",
        "Item Description",
        "Unit",
        "Available Qty",
        "Qty",
        "Rate",
        "Value",
        "Reason for Rejection/Transfer",
        "Supplier ID",
        "Supplier Name",
      ],
    ],
    body: detailRows,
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
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { cellWidth: 26 },
      2: { cellWidth: 50 },
      3: { halign: "center", cellWidth: 14 },
      4: { halign: "right", cellWidth: 20 },
      5: { halign: "right", cellWidth: 18 },
      6: { halign: "right", cellWidth: 18 },
      7: { halign: "right", cellWidth: 24 },
      8: { cellWidth: 45 },
      9: { cellWidth: 22 },
      10: { cellWidth: 32 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  /* =========================================================
     TOTALS
     ========================================================= */
  const totalQty = hasItems
    ? items.reduce((s, r) => s + (Number(r.qty) || 0), 0)
    : 0;
  const totalValue = hasItems
    ? items.reduce((s, r) => s + (Number(r.value) || 0), 0)
    : 0;

  ensureSpace(22);

  const boxW = 90;
  const boxX = RIGHT - boxW;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Total Qty", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(formatQty(totalQty), RIGHT - 3, y + 4, { align: "right" });
  y += 6;

  doc.setFillColor(...PRIMARY);
  doc.rect(boxX, y, boxW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("TOTAL VALUE", boxX + 3, y + 5.8);
  doc.setFontSize(10);
  doc.text(`Rs. ${formatCurrency(totalValue)}`, RIGHT - 3, y + 5.8, {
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
  const signatures = [
    { label: "Prepared By", name: note.preparedBy },
    { label: "Received By", name: "" },
    { label: "Authorised Signatory", name: "" },
  ];

  signatures.forEach((sig, i) => {
    const x = MARGIN + i * (SIGN_W + SIGN_GAP);

    if (sig.name && String(sig.name).trim()) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
      doc.text(String(sig.name).trim(), x + SIGN_W / 2, sigY - 2, {
        align: "center",
      });
    }

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(x, sigY, x + SIGN_W, sigY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(sig.label, x + SIGN_W / 2, sigY + 5, { align: "center" });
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
      `Material Transfer/Return Note - ${safe(note.mtrnNo)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (note.mtrnNo || "MaterialTransferReturnNote")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateMTRNPDF;
