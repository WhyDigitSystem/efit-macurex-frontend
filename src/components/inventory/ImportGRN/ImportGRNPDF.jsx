import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for an Import GRN.
 * Mirrors the visual style of the Proforma Invoice / GRN PDFs.
 *
 * @param {Object} payload
 * @param {Object} payload.company - { name }
 * @param {Object} payload.grn     - header fields
 * @param {Array}  payload.items   - item particulars rows
 * @param {Object} payload.summary - totals + received/quality/remarks
 * @returns {{ blobUrl: string, fileName: string }}
 */
export const generateImportGRNPDF = ({ company, grn, items, summary }) => {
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

  const currencyLabel = safe(grn?.poCurrency) === "-" ? "" : grn.poCurrency;

  let y = MARGIN;

  /* =========================================================
     HEADER BAND
     ========================================================= */
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("IMPORT GRN", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(company?.name || "Import GRN", MARGIN, 18);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`GRN No: ${grn.docId}`), RIGHT, 11, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(grn.docDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(safe(`Plant: ${grn.plantId}`), RIGHT, 22, { align: "right" });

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
     GENERIC LABEL / VALUE GRID — 3 columns, supports col span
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
     GRN INFORMATION
     ========================================================= */
  drawSectionTitle("GRN Information");

  drawGrid([
    [
      { label: "GRN No", value: grn.docId },
      { label: "GRN Date", value: formatDate(grn.docDate) },
      { label: "GRN Time", value: grn.grnTime },
    ],
    [
      { label: "Plant ID", value: grn.plantId },
      { label: "Belongs To", value: grn.belongsTo },
      { label: "Location", value: grn.locationId },
    ],
    [
      { label: "Supplier ID", value: grn.supplierId },
      { label: "Supplier Name", value: grn.supplierName },
      { label: "PO No", value: grn.poNo },
    ],
    [
      { label: "PO Date", value: formatDate(grn.poDate) },
      { label: "PO Currency", value: grn.poCurrency },
      { label: "PO Exchange Rate", value: grn.poExchangeRate },
    ],
  ]);

  y += 4;

  /* =========================================================
     SHIPMENT & TRANSPORT
     ========================================================= */
  drawSectionTitle("Shipment & Transport");

  drawGrid([
    [
      { label: "Shipment No", value: grn.shipmentNo },
      { label: "Shipment Date", value: formatDate(grn.shipmentDate) },
      { label: "Invoice No", value: grn.invoiceNo },
    ],
    [
      { label: "Invoice Date", value: formatDate(grn.invoiceDate) },
      { label: "BL No", value: grn.blNo },
      { label: "BL Date", value: formatDate(grn.blDate) },
    ],
    [
      { label: "Forwarder Name", value: grn.forwarderName },
      { label: "Transporter", value: grn.transporter },
      { label: "Vehicle No", value: grn.vehicleNo },
    ],
    [
      { label: "LR No", value: grn.lrNo },
      { label: "Gate Pass No", value: grn.gatePassNo },
      { label: "Total Packages", value: grn.totalPackages },
    ],
    [
      { label: "Total Gross Weight", value: formatQty(grn.totalGrossWeight) },
      { label: "Status", value: grn.statusLabel, span: 2 },
    ],
  ]);

  y += 4;

  /* =========================================================
     ITEM PARTICULARS TABLE
     ========================================================= */
  if (y > pageHeight - 50) {
    doc.addPage();
    y = MARGIN;
  }
  drawSectionTitle("Item Particulars");

  const detailRows =
    Array.isArray(items) && items.length > 0
      ? items.map((item, idx) => [
          idx + 1,
          safe(item.itemCode),
          safe(item.description),
          formatQty(item.poQty),
          formatQty(item.receivedQty),
          formatCurrency(item.fobValue),
          formatCurrency(item.customsDuty),
          formatCurrency(item.freight),
          formatCurrency(item.landingValue),
          formatCurrency(item.inventoryCost),
        ])
      : [["-", "-", "No items", "-", "-", "-", "-", "-", "-", "-"]];

  autoTable(doc, {
    startY: y,
    head: [
      [
        "#",
        "Item Code",
        "Description",
        "PO Qty",
        "Recd Qty",
        "FOB Value",
        "Customs Duty",
        "Freight",
        "Landing Value",
        "Inventory Cost",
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
      2: { cellWidth: 38 },
      3: { halign: "right", cellWidth: 14 },
      4: { halign: "right", cellWidth: 14 },
      5: { halign: "right", cellWidth: 19 },
      6: { halign: "right", cellWidth: 19 },
      7: { halign: "right", cellWidth: 16 },
      8: { halign: "right", cellWidth: 18 },
      9: { halign: "right", cellWidth: 18 },
    },
  });

  y = doc.lastAutoTable.finalY + 5;

  /* =========================================================
     SUMMARY — remarks on the left, totals box on the right
     ========================================================= */
  const boxW = 90;
  const boxX = RIGHT - boxW;

  const summaryRows = [
    { label: "Total FOB Value", value: formatCurrency(summary?.totalFobValue) },
    {
      label: "Total Customs Duty",
      value: formatCurrency(summary?.totalCustomsDuty),
    },
    { label: "Total Freight", value: formatCurrency(summary?.totalFreight) },
    {
      label: "Total Landing Value",
      value: formatCurrency(summary?.totalLandingValue),
    },
  ];
  const summaryH = summaryRows.length * 5 + 1 + 9;

  const remarksLines = doc.splitTextToSize(
    safe(summary?.remarks),
    boxX - MARGIN - 6,
  );
  const remarksH = 4 + 3.8 * Math.min(remarksLines.length, 5) + 4;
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
  doc.text("INVENTORY COST", boxX + 3, sy + 5.8);
  doc.setFontSize(10);
  doc.text(
    `${currencyLabel} ${formatCurrency(summary?.totalInventoryCost)}`.trim(),
    RIGHT - 3,
    sy + 5.8,
    { align: "right" },
  );

  y = blockTop + blockH + 8;

  /* =========================================================
     SIGNATURE BLOCK — names (if entered) printed above the line
     ========================================================= */
  if (y > pageHeight - 32) {
    doc.addPage();
    y = MARGIN;
  }

  const sigY = Math.max(y + 12, pageHeight - 32);
  const SIGN_GAP = 10;
  const SIGN_W = (CONTENT_W - SIGN_GAP * 2) / 3;
  const signatories = [
    { label: "Received By", name: summary?.receivedBy },
    { label: "Quality Check By", name: summary?.qualityCheckBy },
    { label: "Authorised Signatory", name: "" },
  ];

  signatories.forEach((s, i) => {
    const x = MARGIN + i * (SIGN_W + SIGN_GAP);

    if (s.name && String(s.name).trim()) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
      doc.text(String(s.name).trim(), x + SIGN_W / 2, sigY - 2, {
        align: "center",
      });
    }

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(x, sigY, x + SIGN_W, sigY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(s.label, x + SIGN_W / 2, sigY + 5, { align: "center" });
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
    doc.text(`Import GRN — ${safe(grn.docId)}`, pageWidth / 2, pageHeight - 7, {
      align: "center",
    });
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  const safeName = (grn.docId || "ImportGRN")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_");

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateImportGRNPDF;
