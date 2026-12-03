import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Process Sheet / Component Routing.
 * Mirrors the visual style of the other module PDFs, in landscape A4
 * because the Routing and Machine tables have many columns.
 *
 * @param {Object} payload
 * @param {Object} payload.company       - { name }
 * @param {Object} payload.sheet         - header fields
 * @param {Array}  payload.routingRows   - routing detail rows
 * @param {Array}  payload.toolRows      - tool / fixture rows
 * @param {Array}  payload.machineRows   - machine rows
 * @param {Object} payload.totals        - charges summary totals
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateProcessSheetCompRoutingPDF = ({
  company,
  sheet,
  routingRows,
  toolRows,
  machineRows,
  totals,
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
  doc.text("PROCESS SHEET / COMPONENT ROUTING", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Process Sheet / Component Routing", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Doc No: ${sheet.docId}`), RIGHT, 11, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(sheet.docDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`${sheet.fgSfgItemType}  ${sheet.fgSfgItemCode}`), RIGHT, 22, {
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
     GENERIC STYLED TABLE
     ========================================================= */
  const drawTable = ({ head, body, columnStyles, fontSize = 7 }) => {
    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      theme: "grid",
      margin: { left: MARGIN, right: MARGIN },
      tableWidth: CONTENT_W,
      styles: {
        fontSize,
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
        fontSize,
        halign: "center",
      },
      bodyStyles: { fontSize },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      columnStyles,
    });

    y = doc.lastAutoTable.finalY + 6;
  };

  /* =========================================================
     PROCESS SHEET DETAILS
     ========================================================= */
  drawSectionTitle("Process Sheet Details");

  drawGrid([
    [
      { label: "Doc No", value: sheet.docId },
      { label: "Date", value: formatDate(sheet.docDate) },
      { label: "Plant", value: sheet.plantName },
      { label: "FG/SFG Item Type", value: sheet.fgSfgItemType },
    ],
    [
      { label: "FG/SFG Item Code", value: sheet.fgSfgItemCode },
      { label: "Item Description", value: sheet.itemDescription, span: 2 },
      { label: "BOM ID", value: sheet.bomId },
    ],
    [
      { label: "Drawing No", value: sheet.drawingNo },
      { label: "Cost Rate ID", value: sheet.costRate },
      { label: "Prepared By", value: sheet.preparedBy },
      { label: "Status", value: sheet.status },
    ],
  ]);

  y += 4;

  /* =========================================================
     ROUTING TABLE
     ========================================================= */
  ensureSpace(40);
  drawSectionTitle("Routing");

  const hasRouting = Array.isArray(routingRows) && routingRows.length > 0;

  drawTable({
    fontSize: 6.5,
    head: [
      "#",
      "Location",
      "Operation",
      "Description",
      "Output Item Code",
      "Spec.",
      "No. of Tools / Fixture",
      "Seq.",
      "Activity Consum. Cost",
      "Cumulative Consum. Cost",
      "Source of Variation",
      "Product Characteristics",
      "Process Characteristics",
    ],
    body: hasRouting
      ? routingRows.map((r, idx) => [
          idx + 1,
          safe(r.location),
          safe(r.operation),
          safe(r.description),
          safe(r.outputItemCode),
          safe(r.spec),
          formatQty(r.noOfToolsFixture),
          formatQty(r.sequence),
          formatCurrency(r.activityConsumCost),
          formatCurrency(r.cumulativeConsumCost),
          safe(r.sourceOfVariation),
          safe(r.productCharacteristics),
          safe(r.processCharacteristics),
        ])
      : [
          [
            "-",
            "-",
            "-",
            "No routing rows",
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
      0: { halign: "center", cellWidth: 7 },
      1: { cellWidth: 24 },
      2: { cellWidth: 22 },
      3: { cellWidth: 36 },
      4: { cellWidth: 24 },
      5: { cellWidth: 18 },
      6: { halign: "center", cellWidth: 14 },
      7: { halign: "center", cellWidth: 12 },
      8: { halign: "right", cellWidth: 18 },
      9: { halign: "right", cellWidth: 18 },
      10: { cellWidth: 22 },
      11: { cellWidth: 31 },
      12: { cellWidth: 31 },
    },
  });

  /* =========================================================
     TOOL / FIXTURE TABLE
     ========================================================= */
  ensureSpace(30);
  drawSectionTitle("Tool / Fixture Details");

  const hasTools = Array.isArray(toolRows) && toolRows.length > 0;

  drawTable({
    head: [
      "#",
      "Usage Type",
      "Tool / Fixture No",
      "Tool / Fixture Name",
      "Activity Tool / Fixture Cost",
    ],
    body: hasTools
      ? toolRows.map((r, idx) => [
          idx + 1,
          safe(r.usageType),
          safe(r.toolFixtureNo),
          safe(r.toolFixtureName),
          formatCurrency(r.activityToolFixtureCost),
        ])
      : [["-", "-", "-", "No tool / fixture rows", "-"]],
    columnStyles: {
      0: { halign: "center", cellWidth: 8 },
      1: { cellWidth: 35 },
      2: { cellWidth: 50 },
      3: { cellWidth: 120 },
      4: { halign: "right", cellWidth: 64 },
    },
  });

  /* =========================================================
     MACHINE TABLE
     ========================================================= */
  ensureSpace(30);
  drawSectionTitle("Machine");

  const hasMachines = Array.isArray(machineRows) && machineRows.length > 0;

  drawTable({
    fontSize: 6.5,
    head: [
      "#",
      "Usage",
      "Machine No.",
      "Machine Name",
      "Setup Time (Min)",
      "Output / Hour",
      "Machine Hour Rate",
      "Activity M/C Cost",
      "Labour Hour (Mins)",
      "Labour Hour Rate",
      "Activity Labour Cost",
      "Total",
    ],
    body: hasMachines
      ? machineRows.map((r, idx) => [
          idx + 1,
          safe(r.usageMachine),
          safe(r.machineNo),
          safe(r.machineName),
          formatQty(r.setupTimeMinutes),
          formatQty(r.outputPerHour),
          formatCurrency(r.machineHourRate),
          formatCurrency(r.activityMcCost),
          formatQty(r.labourHourMinutes),
          formatCurrency(r.labourHourRate),
          formatCurrency(r.activityLabourCost),
          formatCurrency(r.total),
        ])
      : [
          [
            "-",
            "-",
            "-",
            "No machine rows",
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
      0: { halign: "center", cellWidth: 7 },
      1: { cellWidth: 22 },
      2: { cellWidth: 28 },
      3: { cellWidth: 40 },
      4: { halign: "right", cellWidth: 20 },
      5: { halign: "right", cellWidth: 20 },
      6: { halign: "right", cellWidth: 22 },
      7: { halign: "right", cellWidth: 24 },
      8: { halign: "right", cellWidth: 20 },
      9: { halign: "right", cellWidth: 22 },
      10: { halign: "right", cellWidth: 24 },
      11: { halign: "right", cellWidth: 28 },
    },
  });

  /* =========================================================
     CHARGES SUMMARY
     ========================================================= */
  ensureSpace(42);

  const boxW = 100;
  const boxX = RIGHT - boxW;

  const totalLine = (label, value) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(label, boxX + 3, y + 4);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK);
    doc.text(formatCurrency(value), RIGHT - 3, y + 4, { align: "right" });
    y += 6;
  };

  totalLine("Total M/C Value", totals?.totalMcValue);
  totalLine("Total Labour Value", totals?.totalLabourValue);
  totalLine("Total Tool / Fixture Value", totals?.totalToolFixtureValue);
  totalLine("Total Consumables Value", totals?.totalConsumablesValue);

  doc.setFillColor(...PRIMARY);
  doc.rect(boxX, y, boxW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("TOTAL OPERATION VALUE", boxX + 3, y + 5.8);
  doc.setFontSize(10);
  doc.text(formatCurrency(totals?.totalOperationValue), RIGHT - 3, y + 5.8, {
    align: "right",
  });

  y += 14;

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
      `Process Sheet / Component Routing - ${safe(sheet.docId)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (sheet.docId || "ProcessSheetCompRouting")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateProcessSheetCompRoutingPDF;
