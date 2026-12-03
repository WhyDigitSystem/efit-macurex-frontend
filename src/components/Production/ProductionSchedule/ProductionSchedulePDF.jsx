import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Production Schedule (for next 3 months).
 * Mirrors the visual style of the other module PDFs, in landscape A4
 * because the schedule table has one column per calendar month.
 *
 * @param {Object} payload
 * @param {Object} payload.company   - { name }
 * @param {Object} payload.schedule  - header fields
 * @param {Array}  payload.items     - schedule rows (date, item, january..december)
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateProductionSchedulePDF = ({ company, schedule, items }) => {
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

  const MONTHS = [
    ["january", "Jan"],
    ["february", "Feb"],
    ["march", "Mar"],
    ["april", "Apr"],
    ["may", "May"],
    ["june", "Jun"],
    ["july", "Jul"],
    ["august", "Aug"],
    ["september", "Sep"],
    ["october", "Oct"],
    ["november", "Nov"],
    ["december", "Dec"],
  ];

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
      minimumFractionDigits: 0,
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
  doc.text("PRODUCTION SCHEDULE", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    company?.name || "Production Schedule (for next 3 months)",
    MARGIN,
    18,
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Month-Year: ${schedule.monthYear}`), RIGHT, 11, {
    align: "right",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Financial Year: ${schedule.financialYear}`), RIGHT, 17, {
    align: "right",
  });
  doc.text("For next 3 months", RIGHT, 22, { align: "right" });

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
     TOTALS (computed up-front so the grid can show the item count)
     ========================================================= */
  const hasItems = Array.isArray(items) && items.length > 0;

  const monthTotals = MONTHS.map(([key]) =>
    hasItems ? items.reduce((s, r) => s + (Number(r[key]) || 0), 0) : 0,
  );
  const grandTotal = monthTotals.reduce((s, n) => s + n, 0);

  /* =========================================================
     PRODUCTION SCHEDULE DETAILS
     ========================================================= */
  drawSectionTitle("Production Schedule Details");

  drawGrid([
    [
      { label: "Month-Year", value: schedule.monthYear },
      { label: "Financial Year", value: schedule.financialYear },
      { label: "Plant", value: schedule.plantName },
      { label: "Status", value: schedule.status },
    ],
    [
      { label: "Total Items", value: hasItems ? items.length : 0 },
      { label: "Grand Total Qty", value: formatQty(grandTotal) },
      { label: "Created By", value: schedule.createdBy, span: 2 },
    ],
  ]);

  y += 4;

  /* =========================================================
     PRODUCTION SCHEDULE MONTH TABLE
     ========================================================= */
  ensureSpace(40);
  drawSectionTitle("Production Schedule Month");

  const body = hasItems
    ? items.map((item, idx) => [
        idx + 1,
        formatDate(item.date),
        safe(item.itemCode),
        safe(item.itemDescription),
        ...MONTHS.map(([key]) => formatQty(item[key])),
      ])
    : [["-", "-", "-", "No items", ...MONTHS.map(() => "-")]];

  const columnStyles = {
    0: { halign: "center", cellWidth: 7 },
    1: { halign: "center", cellWidth: 18 },
    2: { cellWidth: 22 },
    3: { cellWidth: 50 },
  };
  MONTHS.forEach((_, i) => {
    columnStyles[4 + i] = { halign: "right", cellWidth: 15 };
  });

  autoTable(doc, {
    startY: y,
    head: [
      [
        "#",
        "Date",
        "Item Code",
        "Item Description",
        ...MONTHS.map((m) => m[1]),
      ],
    ],
    body,
    foot: hasItems
      ? [
          [
            {
              content: "TOTAL",
              colSpan: 4,
              styles: { halign: "right" },
            },
            ...monthTotals.map((t) => formatQty(t)),
          ],
        ]
      : undefined,
    showFoot: "lastPage",
    theme: "grid",
    margin: { left: MARGIN, right: MARGIN },
    tableWidth: CONTENT_W,
    styles: {
      fontSize: 6.5,
      cellPadding: { top: 1.6, bottom: 1.6, left: 1.2, right: 1.2 },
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
    bodyStyles: { fontSize: 6.5 },
    footStyles: {
      fillColor: LIGHT_BG,
      textColor: DARK,
      fontStyle: "bold",
      fontSize: 6.5,
      halign: "right",
    },
    alternateRowStyles: { fillColor: [249, 250, 251] },
    columnStyles,
  });

  y = doc.lastAutoTable.finalY + 6;

  /* =========================================================
     GRAND TOTAL BOX
     ========================================================= */
  ensureSpace(22);

  const boxW = 90;
  const boxX = RIGHT - boxW;

  doc.setFillColor(...PRIMARY);
  doc.rect(boxX, y, boxW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("GRAND TOTAL QTY", boxX + 3, y + 5.8);
  doc.setFontSize(10);
  doc.text(formatQty(grandTotal), RIGHT - 3, y + 5.8, { align: "right" });

  y += 14;

  /* =========================================================
     SIGNATURE BLOCK
     ========================================================= */
  ensureSpace(24);

  const sigY = Math.max(y + 12, pageHeight - 32);
  const SIGN_GAP = 10;
  const SIGN_W = (CONTENT_W - SIGN_GAP * 2) / 3;
  const sigLabels = ["Prepared By", "Reviewed By", "Approved By"];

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
      `Production Schedule - ${safe(schedule.monthYear)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = `ProductionSchedule_${schedule.monthYear || "Report"}`
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateProductionSchedulePDF;
