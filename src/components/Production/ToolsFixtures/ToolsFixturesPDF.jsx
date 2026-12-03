import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Tool / Fixture master record.
 * Mirrors the visual style of the other module PDFs, in portrait A4.
 * Optional tables (spares, components, history, attachments) are only
 * printed when they have rows.
 *
 * @param {Object} payload
 * @param {Object} payload.company        - { name }
 * @param {Object} payload.tool           - tool header fields
 * @param {Object} payload.toolsInfo      - "Tools" tab fields
 * @param {Object} payload.technical      - "Technical Info" tab fields
 * @param {Array}  payload.spareRows      - spare detail rows
 * @param {Array}  payload.componentRows  - component output rows
 * @param {Array}  payload.historyRows    - machine history rows
 * @param {Array}  payload.attachments    - attachment file names
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateToolsFixturesPDF = ({
  company,
  tool,
  toolsInfo,
  technical,
  spareRows,
  componentRows,
  historyRows,
  attachments,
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
  doc.text("TOOL / FIXTURE", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Tool / Fixture", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Tool No: ${tool.toolNo}`), RIGHT, 11, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Type: ${tool.type}`), RIGHT, 17, { align: "right" });
  doc.text(safe(`Status: ${tool.status}`), RIGHT, 22, { align: "right" });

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
     TOOL / FIXTURE DETAILS
     ========================================================= */
  drawSectionTitle("Tool / Fixture Details");

  drawGrid([
    [
      { label: "Tool No. / Fixture No.", value: tool.toolNo },
      { label: "Tool / Fixture Name", value: tool.toolName },
      { label: "Plant", value: tool.plantName },
    ],
    [
      {
        label: "Tool / Fixture Description",
        value: tool.toolDescription,
        span: 3,
      },
    ],
    [
      { label: "Type", value: tool.type },
      { label: "Department", value: tool.department },
      { label: "Category", value: tool.toolCategory },
    ],
    [
      { label: "Status", value: tool.status },
      { label: "Active", value: tool.active },
      {
        label: "Production Work Order No",
        value: toolsInfo.productionWorkOrderNo,
      },
    ],
  ]);

  y += 4;

  /* =========================================================
     TOOLS
     ========================================================= */
  ensureSpace(40);
  drawSectionTitle("Tools");

  drawGrid([
    [
      { label: "Location", value: toolsInfo.location },
      { label: "Present Location", value: toolsInfo.presentLocation },
      { label: "PM Check List No", value: toolsInfo.pmCheckListNo },
    ],
    [
      { label: "Tool / Fixture Incharge", value: toolsInfo.toolIncharge },
      { label: "Tool / Fixture Ownership", value: toolsInfo.toolOwnership },
      { label: "Tool Owner Name", value: toolsInfo.toolOwnerName },
    ],
    [
      { label: "Tool / Fixture Used For", value: toolsInfo.toolUsedFor },
      { label: "Remarks", value: toolsInfo.remarks, span: 2 },
    ],
  ]);

  y += 4;

  /* =========================================================
     TECHNICAL INFO
     ========================================================= */
  ensureSpace(60);
  drawSectionTitle("Technical Info");

  drawGrid([
    [
      { label: "Drawing No", value: technical.drawingNo },
      { label: "Serial No", value: technical.serialNo },
      { label: "Cavity Number", value: technical.cavityNumber },
    ],
    [
      { label: "Manufactured By", value: technical.manufacturedBy },
      { label: "Made In", value: technical.madeIn },
      { label: "Section", value: technical.section },
    ],
    [
      { label: "Purchase From", value: technical.purchaseFrom },
      { label: "Mode Of Purchase", value: technical.modeOfPurchase },
      {
        label: "Total Tool / Fixture Cost",
        value: formatCurrency(technical.toolCost),
      },
    ],
    [
      { label: "Life Type", value: technical.lifeType },
      { label: "Unit", value: technical.unit },
      {
        label: "Tool / Fixture Weight",
        value: formatQty(technical.toolWeight),
      },
    ],
    [
      { label: "Tool / Fixture Size", value: technical.toolFixtureSize },
      {
        label: "Life of Tool / Fixture",
        value: formatQty(technical.lifeOfTool),
      },
      {
        label: "Recondition Frequency",
        value: formatQty(technical.reconditionFreq),
      },
    ],
    [
      {
        label: "Setup Time (Minutes)",
        value: formatQty(technical.setUpTimeInMinutes),
      },
      {
        label: "Completed Life Cycle",
        value: formatQty(technical.completedLifeCycle),
      },
      {
        label: "Re-Conditioned Date",
        value: formatDate(technical.reconditionedDate),
      },
    ],
    [
      {
        label: "No. of Strokes Completed",
        value: formatQty(technical.noOfStokesCompleted),
      },
      {
        label: "Strokes After Reconditioning",
        value: formatQty(technical.strokesCompletedAfterReconditioning),
      },
      { label: "Tool / Fixture Made Of", value: technical.toolMadeOf },
    ],
    [
      {
        label: "Tool / Fixture Cost per Stroke",
        value: formatCurrency(technical.toolFixtureCost),
      },
      {
        label: "Tool / Fixture Amortized Recovered",
        value: formatCurrency(technical.toolFixtureAmortizedRecovered),
        span: 2,
      },
    ],
    [
      {
        label: "Technical Specifications",
        value: technical.technicalSpecification,
        span: 3,
      },
    ],
  ]);

  y += 6;

  /* =========================================================
     SPARE DETAILS (only when present)
     ========================================================= */
  if (Array.isArray(spareRows) && spareRows.length > 0) {
    ensureSpace(30);
    drawSectionTitle("Spare Details");

    drawTable({
      fontSize: 6.5,
      head: [
        "#",
        "Spare Part Id",
        "Spare Part Description",
        "Model No",
        "Serial No",
        "Manufacturer",
        "Warranty Till",
        "Calib. Req?",
        "Last Calib. Date",
        "Next Calib. Date",
      ],
      body: spareRows.map((r, idx) => [
        idx + 1,
        safe(r.sparePartId),
        safe(r.sparePartDescription),
        safe(r.modelNo),
        safe(r.serialNo),
        safe(r.manufacturer),
        formatDate(r.warrantyTillDate),
        safe(r.calibrationReq),
        formatDate(r.lastCalibDate),
        formatDate(r.nextCalibDate),
      ]),
      columnStyles: {
        0: { halign: "center", cellWidth: 7 },
        1: { cellWidth: 20 },
        2: { cellWidth: 34 },
        3: { cellWidth: 18 },
        4: { cellWidth: 18 },
        5: { cellWidth: 22 },
        6: { halign: "center", cellWidth: 20 },
        7: { halign: "center", cellWidth: 12 },
        8: { halign: "center", cellWidth: 19 },
        9: { halign: "center", cellWidth: 20 },
      },
    });
  }

  /* =========================================================
     COMPONENT OUTPUT DETAILS (only when present)
     ========================================================= */
  if (Array.isArray(componentRows) && componentRows.length > 0) {
    ensureSpace(30);
    drawSectionTitle("Component Output Details");

    drawTable({
      head: ["#", "Item Code", "Item Description", "Unit"],
      body: componentRows.map((r, idx) => [
        idx + 1,
        safe(r.itemCode),
        safe(r.itemDescription),
        safe(r.unit),
      ]),
      columnStyles: {
        0: { halign: "center", cellWidth: 8 },
        1: { cellWidth: 40 },
        2: { cellWidth: 112 },
        3: { halign: "center", cellWidth: 30 },
      },
    });
  }

  /* =========================================================
     MACHINE HISTORY (only when present)
     ========================================================= */
  if (Array.isArray(historyRows) && historyRows.length > 0) {
    ensureSpace(30);
    drawSectionTitle("Machine History");

    drawTable({
      head: [
        "#",
        "Date",
        "Description",
        "Changed Date",
        "Cost",
        "Purpose",
        "Remarks",
      ],
      body: historyRows.map((r, idx) => [
        idx + 1,
        formatDate(r.date),
        safe(r.description),
        formatDate(r.changedDate),
        formatCurrency(r.cost),
        safe(r.purpose),
        safe(r.remarks),
      ]),
      columnStyles: {
        0: { halign: "center", cellWidth: 7 },
        1: { halign: "center", cellWidth: 22 },
        2: { cellWidth: 40 },
        3: { halign: "center", cellWidth: 22 },
        4: { halign: "right", cellWidth: 20 },
        5: { cellWidth: 36 },
        6: { cellWidth: 43 },
      },
    });
  }

  /* =========================================================
     ATTACHMENTS (only when present)
     ========================================================= */
  if (Array.isArray(attachments) && attachments.length > 0) {
    ensureSpace(24);
    drawSectionTitle("Attached");

    drawTable({
      head: ["#", "Attached Copy"],
      body: attachments.map((name, idx) => [idx + 1, safe(name)]),
      columnStyles: {
        0: { halign: "center", cellWidth: 8 },
        1: { cellWidth: 182 },
      },
    });
  }

  /* =========================================================
     SIGNATURE BLOCK
     ========================================================= */
  ensureSpace(24);

  const sigY = Math.max(y + 12, pageHeight - 32);
  const SIGN_GAP = 10;
  const SIGN_W = (CONTENT_W - SIGN_GAP * 2) / 3;
  const sigLabels = ["Prepared By", "Tool / Fixture Incharge", "Approved By"];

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
      `Tool / Fixture - ${safe(tool.toolNo)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (tool.toolNo || "ToolFixture")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateToolsFixturesPDF;
