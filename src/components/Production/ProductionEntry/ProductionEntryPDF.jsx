import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Production Entry.
 * Mirrors the visual style of the other module PDFs, in landscape A4
 * because the production detail has many columns.
 *
 * @param {Object} payload
 * @param {Object} payload.company    - { name }
 * @param {Object} payload.entry      - header fields
 * @param {Array}  payload.production - production detail rows
 * @param {Array}  payload.tools      - tool detail rows
 * @param {Array}  payload.stoppages  - stoppage reason rows
 * @param {Array}  payload.reworks    - rework reason rows
 * @param {Array}  payload.scraps     - scrap detail rows
 * @param {Object} payload.summary    - { narration, preparedBy, approvedBy }
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateProductionEntryPDF = ({
  company,
  entry,
  production,
  tools,
  stoppages,
  reworks,
  scraps,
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

  const pad2 = (v) => String(Math.trunc(Number(v) || 0)).padStart(2, "0");
  const formatHM = (h, m) => `${pad2(h)}:${pad2(m)}`;
  const sum = (rows, key) =>
    (rows || []).reduce((s, r) => s + (Number(r?.[key]) || 0), 0);

  let y = MARGIN;

  /* =========================================================
     HEADER BAND
     ========================================================= */
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("PRODUCTION ENTRY", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Production Entry", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Doc No: ${entry.docNo}`), RIGHT, 11, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(entry.docDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`${entry.branchName}  |  ${entry.fgItemCode}`), RIGHT, 22, {
    align: "right",
  });

  y = 34;

  /* =========================================================
     SECTION TITLE HELPER
     ========================================================= */
  const ensureSpace = (needed) => {
    if (y + needed > pageHeight - 20) {
      doc.addPage();
      y = MARGIN;
    }
  };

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
  drawSectionTitle("Production Entry Details");

  drawGrid([
    [
      { label: "Doc No.", value: entry.docNo },
      { label: "Date", value: formatDate(entry.docDate) },
      { label: "Branch", value: entry.branchName },
      { label: "Belongs To", value: entry.belongsTo },
    ],
    [
      {
        label: "Shift Time",
        value: `${safe(entry.shiftTimeFrom)} to ${safe(entry.shiftTimeTo)}`,
      },
      { label: "Shift", value: entry.shift },
      { label: "Location", value: entry.location },
      { label: "Production Qty", value: formatQty(entry.productionQty) },
    ],
    [
      { label: "FG Item Code", value: entry.fgItemCode },
      { label: "FG Item Description", value: entry.fgItemDescription, span: 2 },
      { label: "BOM No", value: entry.bomNo },
    ],
    [
      { label: "Sch. Order No.", value: entry.schOrderNo },
      { label: "Process Sheet No", value: entry.processSheetNo },
      { label: "Prepared By", value: summary?.preparedBy },
      { label: "Approved By", value: summary?.approvedBy },
    ],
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
  };

  const drawTable = ({ title, head, body, columnStyles }) => {
    ensureSpace(40);
    drawSectionTitle(title);

    autoTable(doc, {
      ...baseTableStyles,
      startY: y,
      head: [head],
      body,
      columnStyles,
    });

    y = doc.lastAutoTable.finalY + 6;
  };

  const C = "center";
  const R = "right";

  /* =========================================================
     PRODUCTION DETAIL (operations & time)
     ========================================================= */
  const hasProduction = Array.isArray(production) && production.length > 0;
  const prodRows = hasProduction ? production : [];

  drawTable({
    title: "Production Detail - Operations & Time",
    head: [
      "#",
      "Operation No.",
      "Operation Name",
      "Machine",
      "Fr. Time (HH:MM)",
      "To Time (HH:MM)",
      "Lunch (Mins)",
      "Tot. Time (Mins)",
      "Stoppage (Mins)",
      "Productive (Mins)",
      "Operation By",
    ],
    body: hasProduction
      ? prodRows.map((r, i) => [
          i + 1,
          safe(r.operationNo),
          safe(r.operationName),
          safe(r.machineName),
          formatHM(r.frTimeHrs, r.frTimeMins),
          formatHM(r.toTimeHrs, r.toTimeMins),
          formatQty(r.lunchTimeMins),
          formatQty(r.totTimeMins),
          formatQty(r.stoppageTimeMins),
          formatQty(r.productiveHrsMins),
          safe(r.operationBy),
        ])
      : [
          [
            "-",
            "-",
            "No production details",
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
      0: { halign: C, cellWidth: 8 },
      1: { halign: C, cellWidth: 18 },
      2: { cellWidth: 56 },
      3: { cellWidth: 40 },
      4: { halign: C, cellWidth: 20 },
      5: { halign: C, cellWidth: 20 },
      6: { halign: R, cellWidth: 18 },
      7: { halign: R, cellWidth: 20 },
      8: { halign: R, cellWidth: 20 },
      9: { halign: R, cellWidth: 22 },
      10: { cellWidth: 35 },
    },
  });

  /* =========================================================
     PRODUCTION DETAIL (quantities)
     ========================================================= */
  drawTable({
    title: "Production Detail - Quantities",
    head: [
      "#",
      "Operation No.",
      "Qty Produced",
      "Qty Passed",
      "Qty Rejected",
      "Reason",
      "Qty Rework",
      "Qty Scrap",
      "No. Of Tools",
      "Remarks",
    ],
    body: hasProduction
      ? prodRows.map((r, i) => [
          i + 1,
          safe(r.operationNo),
          formatQty(r.qtyProduced),
          formatQty(r.qtyPassed),
          formatQty(r.qtyRejected),
          safe(r.reason),
          formatQty(r.qtyRework),
          formatQty(r.qtyScrap),
          formatQty(r.noOfTools),
          safe(r.remarks),
        ])
      : [
          [
            "-",
            "-",
            "-",
            "-",
            "-",
            "No production details",
            "-",
            "-",
            "-",
            "-",
          ],
        ],
    columnStyles: {
      0: { halign: C, cellWidth: 8 },
      1: { halign: C, cellWidth: 18 },
      2: { halign: R, cellWidth: 25 },
      3: { halign: R, cellWidth: 25 },
      4: { halign: R, cellWidth: 25 },
      5: { cellWidth: 60 },
      6: { halign: R, cellWidth: 22 },
      7: { halign: R, cellWidth: 22 },
      8: { halign: R, cellWidth: 22 },
      9: { cellWidth: 50 },
    },
  });

  /* =========================================================
     PRODUCTION DETAIL (costing)
     ========================================================= */
  drawTable({
    title: "Production Detail - Costing",
    head: [
      "#",
      "Operation No.",
      "M/C Hour Rate",
      "Labour Hour Rate",
      "Std. Run Time/Pcs (Sec)",
      "Std. Labour Cost",
      "Std. M/C Cost",
      "Std. Tool Cost",
      "Std. Consum. Cost",
      "Act. Cost (Labour)",
      "Act. Cost (M/C)",
      "Act. Cost (Tool)",
      "Act. Cost (Consum.)",
    ],
    body: hasProduction
      ? prodRows.map((r, i) => [
          i + 1,
          safe(r.operationNo),
          formatCurrency(r.machineHourRate),
          formatCurrency(r.labourHourRate),
          formatQty(r.stdRunTimePcsInSec),
          formatCurrency(r.stdLabourCost),
          formatCurrency(r.stdMcCost),
          formatCurrency(r.stdToolCost),
          formatCurrency(r.stdConsumCost),
          formatCurrency(r.runningActCostLabour),
          formatCurrency(r.runningActCostMc),
          formatCurrency(r.runningActCostTool),
          formatCurrency(r.runningActCostConsum),
        ])
      : [["-", "-", "-", "-", "-", "-", "-", "-", "-", "-", "-", "-", "-"]],
    columnStyles: {
      0: { halign: C, cellWidth: 8 },
      1: { halign: C, cellWidth: 18 },
      2: { halign: R, cellWidth: 23 },
      3: { halign: R, cellWidth: 23 },
      4: { halign: R, cellWidth: 21 },
      5: { halign: R, cellWidth: 23 },
      6: { halign: R, cellWidth: 23 },
      7: { halign: R, cellWidth: 23 },
      8: { halign: R, cellWidth: 23 },
      9: { halign: R, cellWidth: 23 },
      10: { halign: R, cellWidth: 23 },
      11: { halign: R, cellWidth: 23 },
      12: { halign: R, cellWidth: 23 },
    },
  });

  /* =========================================================
     TOOL DETAILS (only when present)
     ========================================================= */
  if (Array.isArray(tools) && tools.length > 0) {
    drawTable({
      title: "Tool Details",
      head: [
        "#",
        "Tool No",
        "Tool Name",
        "Strokes",
        "Strokes Rate",
        "Tool Value",
      ],
      body: tools.map((t, i) => [
        i + 1,
        safe(t.toolNo),
        safe(t.toolName),
        formatQty(t.strokes),
        formatCurrency(t.strokesRate),
        formatCurrency(t.toolValue),
      ]),
      columnStyles: {
        0: { halign: C, cellWidth: 8 },
        1: { cellWidth: 50 },
        2: { cellWidth: 100 },
        3: { halign: R, cellWidth: 40 },
        4: { halign: R, cellWidth: 40 },
        5: { halign: R, cellWidth: 39 },
      },
    });
  }

  /* =========================================================
     STOPPAGE REASON (only when present)
     ========================================================= */
  if (Array.isArray(stoppages) && stoppages.length > 0) {
    drawTable({
      title: "Stoppage Reason",
      head: [
        "#",
        "Fr. Time (HH:MM)",
        "To Time (HH:MM)",
        "Tot. Time (Mins)",
        "Reason",
        "Stoppage M/C Cost",
        "Stoppage Labour Cost",
        "Remarks",
      ],
      body: stoppages.map((s, i) => [
        i + 1,
        formatHM(s.frTimeHrs, s.frTimeMins),
        formatHM(s.toTimeHrs, s.toTimeMins),
        formatQty(s.totTimeInMins),
        safe(s.reason),
        formatCurrency(s.stoppageMcCost),
        formatCurrency(s.stoppageLabourCost),
        safe(s.remarks),
      ]),
      columnStyles: {
        0: { halign: C, cellWidth: 8 },
        1: { halign: C, cellWidth: 25 },
        2: { halign: C, cellWidth: 25 },
        3: { halign: R, cellWidth: 25 },
        4: { cellWidth: 80 },
        5: { halign: R, cellWidth: 30 },
        6: { halign: R, cellWidth: 30 },
        7: { cellWidth: 54 },
      },
    });
  }

  /* =========================================================
     REWORK REASON (only when present)
     ========================================================= */
  if (Array.isArray(reworks) && reworks.length > 0) {
    drawTable({
      title: "Rework Reason",
      head: [
        "#",
        "Reason",
        "Reason Description",
        "Qty",
        "Time Per Qty",
        "Rework Prod. Hrs",
        "Rework M/C Cost",
        "Rework Labour Cost",
      ],
      body: reworks.map((r, i) => [
        i + 1,
        safe(r.reason),
        safe(r.reasonDescription),
        formatQty(r.qty),
        formatQty(r.timePerQty),
        formatQty(r.reworkProdHrs),
        formatCurrency(r.reworkMcCost),
        formatCurrency(r.reworkLabourCost),
      ]),
      columnStyles: {
        0: { halign: C, cellWidth: 8 },
        1: { cellWidth: 60 },
        2: { cellWidth: 85 },
        3: { halign: R, cellWidth: 25 },
        4: { halign: R, cellWidth: 25 },
        5: { halign: R, cellWidth: 25 },
        6: { halign: R, cellWidth: 24 },
        7: { halign: R, cellWidth: 25 },
      },
    });
  }

  /* =========================================================
     SCRAP DETAILS (only when present)
     ========================================================= */
  if (Array.isArray(scraps) && scraps.length > 0) {
    drawTable({
      title: "Scrap Details",
      head: ["#", "Scrap Id", "Scrap Description", "Weight", "Qty"],
      body: scraps.map((s, i) => [
        i + 1,
        safe(s.scrap),
        safe(s.scrapDescription),
        formatQty(s.weight),
        formatQty(s.qty),
      ]),
      columnStyles: {
        0: { halign: C, cellWidth: 8 },
        1: { cellWidth: 60 },
        2: { cellWidth: 129 },
        3: { halign: R, cellWidth: 40 },
        4: { halign: R, cellWidth: 40 },
      },
    });
  }

  /* =========================================================
     TOTALS — quantities on the left, costs on the right
     ========================================================= */
  const totalProduced = sum(prodRows, "qtyProduced");
  const totalPassed = sum(prodRows, "qtyPassed");
  const totalRejected = sum(prodRows, "qtyRejected");

  const totalLabour = sum(prodRows, "runningActCostLabour");
  const totalMachine = sum(prodRows, "runningActCostMc");
  const totalTool = sum(prodRows, "runningActCostTool");
  const totalConsum = sum(prodRows, "runningActCostConsum");
  const totalCost = totalLabour + totalMachine + totalTool + totalConsum;

  ensureSpace(42);

  const boxW = 90;
  const costX = RIGHT - boxW;
  const qtyX = MARGIN;
  const startY = y;

  const drawLine = (x, label, value, yy) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(label, x + 3, yy + 4);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK);
    doc.text(value, x + boxW - 3, yy + 4, { align: "right" });
  };

  // Quantities
  drawLine(qtyX, "Total Qty Produced", formatQty(totalProduced), startY);
  drawLine(qtyX, "Total Qty Passed", formatQty(totalPassed), startY + 6);
  drawLine(qtyX, "Total Qty Rejected", formatQty(totalRejected), startY + 12);

  // Costs
  drawLine(costX, "Total Labour Cost", formatCurrency(totalLabour), startY);
  drawLine(
    costX,
    "Total Machine Cost",
    formatCurrency(totalMachine),
    startY + 6,
  );
  drawLine(costX, "Total Tool Cost", formatCurrency(totalTool), startY + 12);
  drawLine(
    costX,
    "Total Consumables Cost",
    formatCurrency(totalConsum),
    startY + 18,
  );

  const barY = startY + 24;
  doc.setFillColor(...PRIMARY);
  doc.rect(costX, barY, boxW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("TOTAL COST", costX + 3, barY + 5.8);
  doc.setFontSize(10);
  doc.text(`Rs. ${formatCurrency(totalCost)}`, RIGHT - 3, barY + 5.8, {
    align: "right",
  });

  y = barY + 9 + 6;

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
    { label: "Prepared By", name: summary?.preparedBy },
    { label: "Approved By", name: summary?.approvedBy },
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
      `Production Entry - ${safe(entry.docNo)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (entry.docNo || "ProductionEntry")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateProductionEntryPDF;
