import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a Goods Received Note (GRN).
 * Mirrors the visual style of the Proforma Invoice PDF, but in LANDSCAPE
 * because the purchase detail table has many columns.
 *
 * @param {Object} payload
 * @param {Object} payload.company    - { name }
 * @param {Object} payload.grn        - header fields
 * @param {Array}  payload.items      - purchase detail rows
 * @param {Array}  payload.taxDetails - tax rows
 * @param {Object} payload.summary    - totals + remarks
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateGoodsReceivedNotePDF = ({
  company,
  grn,
  items,
  taxDetails,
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
      const date = new Date(d);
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

  const currencyLabel =
    grn?.currency === "RS" || !grn?.currency ? "Rs." : grn.currency;

  let y = MARGIN;

  /* =========================================================
     HEADER BAND
     ========================================================= */
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("GOODS RECEIVED NOTE", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Goods Received Note", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`GRN No: ${grn.grnNo}`), RIGHT, 11, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(grn.grnDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`Plant: ${grn.plantName}`), RIGHT, 22, { align: "right" });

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
     GENERIC LABEL / VALUE GRID (4 columns, supports col span)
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
     GRN DETAILS
     ========================================================= */
  drawSectionTitle("GRN Details");

  const schPeriod =
    grn.schStartDate || grn.schEndDate
      ? `${formatDate(grn.schStartDate)}  to  ${formatDate(grn.schEndDate)}`
      : "-";

  drawGrid([
    [
      { label: "GRN No", value: grn.grnNo },
      { label: "GRN Date", value: formatDate(grn.grnDate) },
      { label: "Plant ID", value: grn.plantName },
      { label: "Belongs To", value: grn.belongsTo },
    ],
    [
      { label: "Location", value: grn.location },
      { label: "Gate Pass No", value: grn.gatePassNo },
      { label: "Party DC No / Inv. No", value: grn.partyDcNoInvNo },
      { label: "Supplier DC Date", value: formatDate(grn.supplierDcDate) },
    ],
    [
      { label: "Supplier Name", value: grn.supplierName },
      { label: "Supplier Code", value: grn.supplierCode },
      { label: "GSTN No", value: grn.gstnNo },
      { label: "GST State", value: grn.gstState },
    ],
    [
      { label: "Address", value: grn.address, span: 2 },
      { label: "Dealer Type", value: grn.dealerType },
      { label: "Country", value: grn.country },
    ],
    [
      { label: "PO No / PC No", value: grn.poNo },
      { label: "Schedule No", value: grn.scheduleNo },
      { label: "Schedule Date", value: formatDate(grn.scheduleDate) },
      { label: "Schedule Period", value: schPeriod },
    ],
    [
      { label: "Is IGST Applicable", value: grn.isIgstAppl },
      { label: "Is Reverse Charge", value: grn.isReverseChrg },
      { label: "Currency", value: grn.currency },
      { label: "Exchange Rate", value: grn.exchangeRate },
    ],
    [
      { label: "Gross Amount", value: formatCurrency(grn.grossAmt) },
      { label: "Total Qty In Kg", value: formatQty(grn.totalQtyInKg) },
      {
        label: "Discount %",
        value: grn.discountPct ? `${grn.discountPct}%` : "-",
      },
      { label: "Tax Code", value: grn.taxCode },
    ],
    [
      { label: "Modvat Copy Received", value: grn.modvatCopyReceived },
      { label: "e-Sugam No", value: grn.eSugamNo },
      { label: "e-Sugam Yes/No", value: grn.eSugamNoYesNo },
      { label: "GRN Clear Time", value: grn.grnClearTime },
    ],
  ]);

  y += 4;

  /* =========================================================
     PURCHASE DETAIL TABLE
     ========================================================= */
  if (y > pageHeight - 50) {
    doc.addPage();
    y = MARGIN;
  }
  drawSectionTitle("Purchase Details");

  const NO_ITEMS_ROW = [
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
  ];

  const detailRows =
    Array.isArray(items) && items.length > 0
      ? items.map((item, idx) => [
          idx + 1,
          safe(item.itemCode),
          safe(item.itemDescription),
          safe(item.hsnSacCode),
          safe(item.primaryUnit),
          formatCurrency(item.poRate),
          formatQty(item.poQty),
          formatQty(item.challanQty),
          formatQty(item.receivedQty),
          formatQty(item.acceptQty),
          formatQty(item.rejectQty),
          formatCurrency(item.amount),
          `${Number(item.taxPct) || 0}%`,
          formatCurrency(item.totalTaxAmount),
          formatCurrency(item.landedValue),
        ])
      : [NO_ITEMS_ROW];

  autoTable(doc, {
    startY: y,
    head: [
      [
        "#",
        "Item Code",
        "Description",
        "HSN/SAC",
        "Unit",
        "PO Rate",
        "PO Qty",
        "Challan Qty",
        "Recd Qty",
        "Accept Qty",
        "Reject Qty",
        "Amount",
        "Tax %",
        "Tax Amt",
        "Landed Value",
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
      2: { cellWidth: 48 },
      3: { cellWidth: 16, halign: "center" },
      4: { cellWidth: 12, halign: "center" },
      5: { cellWidth: 18, halign: "right" },
      6: { cellWidth: 16, halign: "right" },
      7: { cellWidth: 17, halign: "right" },
      8: { cellWidth: 16, halign: "right" },
      9: { cellWidth: 16, halign: "right" },
      10: { cellWidth: 16, halign: "right" },
      11: { cellWidth: 22, halign: "right" },
      12: { cellWidth: 11, halign: "right" },
      13: { cellWidth: 18, halign: "right" },
      14: { cellWidth: 22, halign: "right" },
    },
  });

  y = doc.lastAutoTable.finalY + 5;

  /* =========================================================
     TAX DETAILS TABLE
     ========================================================= */
  if (Array.isArray(taxDetails) && taxDetails.length > 0) {
    if (y > pageHeight - 50) {
      doc.addPage();
      y = MARGIN;
    }

    drawSectionTitle("Tax Details");

    const taxRows = taxDetails.map((t, idx) => [
      idx + 1,
      safe(t.particulars),
      `${Number(t.taxPct) || 0}%`,
      formatCurrency(t.taxableValue),
      formatCurrency(t.taxAmount),
    ]);

    autoTable(doc, {
      startY: y,
      head: [["#", "Particulars", "Tax %", "Taxable Value", "Tax Amount"]],
      body: taxRows,
      theme: "grid",
      margin: { left: MARGIN, right: MARGIN },
      tableWidth: CONTENT_W,
      styles: {
        fontSize: 8,
        cellPadding: { top: 1.8, bottom: 1.8, left: 1.8, right: 1.8 },
        textColor: DARK,
        lineColor: BORDER,
        lineWidth: 0.1,
        valign: "middle",
      },
      headStyles: {
        fillColor: PRIMARY,
        textColor: WHITE,
        fontStyle: "bold",
        fontSize: 8,
        halign: "center",
      },
      bodyStyles: { fontSize: 8 },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      columnStyles: {
        0: { halign: "center", cellWidth: 14 },
        1: { cellWidth: 133 },
        2: { halign: "right", cellWidth: 30 },
        3: { halign: "right", cellWidth: 48 },
        4: { halign: "right", cellWidth: 48 },
      },
    });

    y = doc.lastAutoTable.finalY + 5;
  }

  /* =========================================================
     SUMMARY — remarks on the left, totals box on the right
     ========================================================= */
  const boxW = 90;
  const boxX = RIGHT - boxW;
  const summaryRows = [
    { label: "Basic Amount", value: formatCurrency(summary?.basicAmount) },
    { label: "Total Tax Amount", value: formatCurrency(summary?.totAmtTax) },
  ];
  const summaryH = summaryRows.length * 5 + 1 + 9;

  const remarksLines = doc.splitTextToSize(
    safe(summary?.remarks),
    boxX - MARGIN - 6,
  );
  const remarksH = 4 + 3.8 * Math.min(remarksLines.length, 5);
  const blockH = Math.max(summaryH, remarksH);

  if (y + blockH > pageHeight - 20) {
    doc.addPage();
    y = MARGIN;
  }

  const blockTop = y;

  // Remarks (left)
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(...MUTED);
  doc.text("REMARKS", MARGIN, blockTop + 4);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...DARK);
  let ry = blockTop + 8;
  remarksLines.slice(0, 5).forEach((line) => {
    doc.text(String(line), MARGIN, ry);
    ry += 3.8;
  });

  // Totals (right)
  let sy = blockTop;
  summaryRows.forEach((row) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(row.label, boxX + 3, sy + 4);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK);
    doc.text(row.value, RIGHT - 3, sy + 4, { align: "right" });
    sy += 5;
  });

  sy += 1;
  doc.setFillColor(...PRIMARY);
  doc.rect(boxX, sy, boxW, 9, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...WHITE);
  doc.text("NET AMOUNT", boxX + 3, sy + 5.8);
  doc.setFontSize(10);
  doc.text(
    `${currencyLabel} ${formatCurrency(summary?.netAmount)}`,
    RIGHT - 3,
    sy + 5.8,
    { align: "right" },
  );

  y = blockTop + blockH + 6;

  if (summary?.invoiceSentOn) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(
      `Invoice Sent On: ${formatDate(summary.invoiceSentOn)}`,
      MARGIN,
      y,
    );
    y += 4;
  }

  /* =========================================================
     SIGNATURE BLOCK
     ========================================================= */
  if (y > pageHeight - 30) {
    doc.addPage();
    y = MARGIN;
  }

  const sigY = Math.max(y + 10, pageHeight - 28);
  const SIGN_GAP = 15;
  const SIGN_W = (CONTENT_W - SIGN_GAP * 2) / 3;
  const sigLabels = ["Prepared By", "Store In-charge", "Authorised Signatory"];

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
      `Goods Received Note — ${safe(grn.grnNo)}`,
      pageWidth / 2,
      pageHeight - 7,
      {
        align: "center",
      },
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (grn.grnNo || "GoodsReceivedNote")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateGoodsReceivedNotePDF;
