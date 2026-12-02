import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Material Indent For Production.
 * Mirrors the visual style of the Stock Transfer / Production Schedule Order PDFs.
 *
 * @param {Object} payload
 * @param {Object} payload.company  - { name }
 * @param {Object} payload.indent   - header fields
 * @param {Array}  payload.items    - item detail rows
 * @param {Object} payload.summary  - { approvedByPM, preparedBy, authorisedBy, remarks }
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateMaterialIndentForProductionPDF = ({
  company,
  indent,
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
  doc.text("MATERIAL INDENT FOR PRODUCTION", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Material Indent", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Indent No: ${indent.indentNo}`), RIGHT, 11, {
    align: "right",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(indent.indentDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`${indent.plantName}  |  ${indent.department}`), RIGHT, 22, {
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
     INDENT DETAILS
     ========================================================= */
  drawSectionTitle("Indent Details");

  drawGrid([
    [
      { label: "Indent No.", value: indent.indentNo },
      { label: "Indent Date", value: formatDate(indent.indentDate) },
      { label: "Indent Time", value: indent.indentTime },
    ],
    [
      { label: "Plant", value: indent.plantName },
      { label: "Department", value: indent.department },
      { label: "Belongs To", value: indent.belongsTo },
    ],
    [
      { label: "Sch. Order No.", value: indent.schOrderNo },
      { label: "Scheduled Date", value: formatDate(indent.scheduledDate) },
      { label: "Sch. Qty", value: formatQty(indent.schQty) },
    ],
    [
      { label: "FG / SFG Item Code", value: indent.fgItemCode },
      { label: "Item Description", value: indent.itemDescription, span: 2 },
    ],
    [
      { label: "From Location", value: indent.fromLocation },
      { label: "To Location", value: indent.toLocation },
      { label: "Approved By PM", value: summary?.approvedByPM },
    ],
  ]);

  y += 4;

  /* =========================================================
     ITEM DETAILS TABLE
     ========================================================= */
  if (y > pageHeight - 50) {
    doc.addPage();
    y = MARGIN;
  }
  drawSectionTitle("Item Details");

  const hasItems = Array.isArray(items) && items.length > 0;

  const detailRows = hasItems
    ? items.map((item, idx) => [
        idx + 1,
        safe(item.itemCode),
        safe(item.itemDescription),
        safe(item.unit),
        formatQty(item.schQty),
        formatQty(item.stockAvailable),
        formatQty(item.requiredQty),
      ])
    : [["-", "-", "No items", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: y,
    head: [
      [
        "#",
        "Item Code",
        "Item Description",
        "Unit",
        "Sch. Qty",
        "Stock Available",
        "Required Qty",
      ],
    ],
    body: detailRows,
    theme: "grid",
    margin: { left: MARGIN, right: MARGIN },
    tableWidth: CONTENT_W,
    styles: {
      fontSize: 7.5,
      cellPadding: { top: 1.8, bottom: 1.8, left: 1.6, right: 1.6 },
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
      0: { halign: "center", cellWidth: 10 },
      1: { cellWidth: 30 },
      2: { cellWidth: 62 },
      3: { halign: "center", cellWidth: 20 },
      4: { halign: "right", cellWidth: 22 },
      5: { halign: "right", cellWidth: 22 },
      6: { halign: "right", cellWidth: 20 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  /* =========================================================
     TOTALS
     ========================================================= */
  const totalSchQty = hasItems
    ? items.reduce((s, r) => s + (Number(r.schQty) || 0), 0)
    : 0;
  const totalRequiredQty = hasItems
    ? items.reduce((s, r) => s + (Number(r.requiredQty) || 0), 0)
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
  doc.text("Total Sch. Qty", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(formatQty(totalSchQty), RIGHT - 3, y + 4, { align: "right" });
  y += 6;

  doc.setFillColor(...PRIMARY);
  doc.rect(boxX, y, boxW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("TOTAL REQUIRED QTY", boxX + 3, y + 5.8);
  doc.setFontSize(10);
  doc.text(formatQty(totalRequiredQty), RIGHT - 3, y + 5.8, {
    align: "right",
  });

  y += 14;

  /* =========================================================
     REMARKS
     ========================================================= */
  if (summary?.remarks && String(summary.remarks).trim()) {
    const lines = doc.splitTextToSize(
      String(summary.remarks).trim(),
      CONTENT_W - 6,
    );

    if (y + 8.5 + lines.length * 3.8 + 4 > pageHeight - 40) {
      doc.addPage();
      y = MARGIN;
    }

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
  if (y > pageHeight - 32) {
    doc.addPage();
    y = MARGIN;
  }

  const sigY = Math.max(y + 12, pageHeight - 32);
  const SIGN_GAP = 10;
  const SIGN_W = (CONTENT_W - SIGN_GAP * 2) / 3;
  const signatures = [
    { label: "Prepared By", name: summary?.preparedBy },
    { label: "Authorised By", name: summary?.authorisedBy },
    { label: "Received By", name: "" },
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
      `Material Indent - ${safe(indent.indentNo)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (indent.indentNo || "MaterialIndent")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateMaterialIndentForProductionPDF;
