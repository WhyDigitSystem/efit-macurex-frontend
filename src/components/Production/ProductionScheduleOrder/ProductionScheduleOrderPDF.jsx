import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Production Schedule Order.
 * Mirrors the visual style of the Stock Transfer PDF.
 *
 * @param {Object} payload
 * @param {Object} payload.company  - { name }
 * @param {Object} payload.order    - header fields
 * @param {Array}  payload.items    - production detail rows
 * @param {Array}  payload.schedules - schedule rows
 * @param {Object} payload.summary  - { totalQty, shortClosed }
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateProductionScheduleOrderPDF = ({
  company,
  order,
  items,
  schedules,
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
      // Supports DD-MM-YYYY strings as well as ISO dates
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
  doc.text("PRODUCTION SCHEDULE ORDER", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Production Schedule Order", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Sch. Order No: ${order.scheduleOrderNo}`), RIGHT, 11, {
    align: "right",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(order.date)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`${order.plantName}  |  ${order.orderType}`), RIGHT, 22, {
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
     ORDER DETAILS
     ========================================================= */
  drawSectionTitle("Order Details");

  drawGrid([
    [
      { label: "Sch. Order No", value: order.scheduleOrderNo },
      { label: "Sch. Order Type", value: order.orderType },
      { label: "Date", value: formatDate(order.date) },
    ],
    [
      { label: "Plant", value: order.plantName },
      { label: "LC PO No.", value: order.lcPoNo },
      { label: "LC PO Date", value: formatDate(order.lcPoDate) },
    ],
    [
      { label: "FG / SFG Item Code", value: order.fgItemCode },
      {
        label: "FG / SFG Item Description",
        value: order.fgItemDescription,
        span: 2,
      },
    ],
    [
      { label: "Comp. Route No.", value: order.compRouteNo },
      { label: "BOM Id", value: order.bomId },
      { label: "Batch Qty", value: formatQty(order.batchQty) },
    ],
    [
      {
        label: "Schedule Start Date",
        value: formatDate(order.scheduleStartDate),
      },
      { label: "Schedule End Date", value: formatDate(order.scheduleEndDate) },
      { label: "Short Closed", value: order.shortClosed },
    ],
  ]);

  y += 4;

  /* =========================================================
     PRODUCTION DETAIL TABLE
     ========================================================= */
  if (y > pageHeight - 50) {
    doc.addPage();
    y = MARGIN;
  }
  drawSectionTitle("Production Detail");

  const hasItems = Array.isArray(items) && items.length > 0;

  const detailRows = hasItems
    ? items.map((item, idx) => [
        idx + 1,
        safe(item.itemCode),
        safe(item.itemDescription),
        safe(item.itemType),
        formatQty(item.bomQty),
        formatQty(item.qtyRequired),
        safe(item.unit),
        formatQty(item.scrapQty),
        safe(item.scrapUnit),
      ])
    : [["-", "-", "No items", "-", "-", "-", "-", "-", "-"]];

  const baseTableStyles = {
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
  };

  autoTable(doc, {
    ...baseTableStyles,
    startY: y,
    head: [
      [
        "#",
        "Item Code",
        "Item Description",
        "Item Type",
        "BOM Qty",
        "Qty Required",
        "Unit",
        "Scrap Qty",
        "Scrap Unit",
      ],
    ],
    body: detailRows,
    columnStyles: {
      0: { halign: "center", cellWidth: 9 },
      1: { cellWidth: 26 },
      2: { cellWidth: 48 },
      3: { cellWidth: 20 },
      4: { halign: "right", cellWidth: 18 },
      5: { halign: "right", cellWidth: 20 },
      6: { halign: "center", cellWidth: 15 },
      7: { halign: "right", cellWidth: 15 },
      8: { halign: "center", cellWidth: 15 },
    },
  });

  y = doc.lastAutoTable.finalY + 6;

  /* =========================================================
     SCHEDULES TABLE
     ========================================================= */
  if (y > pageHeight - 50) {
    doc.addPage();
    y = MARGIN;
  }
  drawSectionTitle("Schedules");

  const hasSchedules = Array.isArray(schedules) && schedules.length > 0;

  const scheduleRows = hasSchedules
    ? schedules.map((s, idx) => [
        idx + 1,
        formatDate(s.scheduledDate),
        formatQty(s.qty),
        safe(s.remarks),
      ])
    : [["-", "-", "-", "No schedules"]];

  autoTable(doc, {
    ...baseTableStyles,
    startY: y,
    head: [["#", "Scheduled Date", "Qty", "Remarks"]],
    body: scheduleRows,
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { halign: "center", cellWidth: 40 },
      2: { halign: "right", cellWidth: 36 },
      3: { cellWidth: 100 },
    },
  });

  y = doc.lastAutoTable.finalY + 4;

  /* =========================================================
     TOTALS
     ========================================================= */
  const totalScheduledQty = hasSchedules
    ? schedules.reduce((s, r) => s + (Number(r.qty) || 0), 0)
    : 0;

  const totalQty =
    summary?.totalQty !== undefined &&
    summary?.totalQty !== null &&
    summary?.totalQty !== ""
      ? Number(summary.totalQty) || 0
      : hasItems
        ? items.reduce((s, r) => s + (Number(r.qtyRequired) || 0), 0)
        : 0;

  if (y + 22 > pageHeight - 20) {
    doc.addPage();
    y = MARGIN;
  }

  const boxW = 90;
  const boxX = RIGHT - boxW;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Total Scheduled Qty", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(formatQty(totalScheduledQty), RIGHT - 3, y + 4, { align: "right" });
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...MUTED);
  doc.text("Short Closed", boxX + 3, y + 4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...DARK);
  doc.text(safe(summary?.shortClosed || order.shortClosed), RIGHT - 3, y + 4, {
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
     SIGNATURE BLOCK
     ========================================================= */
  if (y > pageHeight - 32) {
    doc.addPage();
    y = MARGIN;
  }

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
      `Production Schedule Order - ${safe(order.scheduleOrderNo)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (order.scheduleOrderNo || "ProductionScheduleOrder")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateProductionScheduleOrderPDF;
