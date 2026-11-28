import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Purchase Bill.
 * Handles both Local and Import bills.
 * Matches the Order Acceptance / Purchase Order / Purchase Contract style.
 *
 * @param {Object} bill - The raw backend purchase bill object (row.__raw)
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generatePurchaseBillPdf = (bill) => {
  if (!bill || typeof bill !== "object") {
    throw new Error("Invalid purchase bill object");
  }

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const MARGIN = 12;
  const CONTENT_W = pageWidth - MARGIN * 2; // 186mm
  const RIGHT = pageWidth - MARGIN; // 198mm

  // ---------- Color Palette ----------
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

  // ---------- Derive bill type ----------
  const isImport =
    Array.isArray(bill?.importPurchaseDetails) &&
    bill.importPurchaseDetails.length > 0;

  // ---------- Extract nested data ----------
  const branch = bill?.branch || {};
  const supplier = bill?.supplier || {};
  const gstState = supplier?.gstState || {};
  const currency = bill?.currency || {};

  const localCharges = bill?.billChargesSummaryDTO?.[0] || {};
  const importCharges = bill?.importBillChargesSummaryDTO?.[0] || {};

  let y = MARGIN;

  /* =========================================================
     HEADER BAND
     ========================================================= */
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("PURCHASE BILL", MARGIN, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    isImport ? "Import Purchase Bill Document" : "Local Purchase Bill Document",
    MARGIN,
    18
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text(safe(`Bill No: ${bill.docId}`), RIGHT, 11, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(safe(`Date: ${formatDate(bill.docDate)}`), RIGHT, 17, {
    align: "right",
  });
  doc.text(
    safe(`Branch: ${branch.branchCode || branch.branchName || "-"}`),
    RIGHT,
    22,
    { align: "right" }
  );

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
     BILL & SUPPLIER INFO — 3-column grid
     ========================================================= */
  drawSectionTitle("Bill & Supplier Information");

  const infoRows = [
    [
      { label: "Bill No", value: bill.docId },
      { label: "Bill Type", value: isImport ? "Import" : "Local" },
      { label: "Doc Date", value: formatDate(bill.docDate) },
    ],
    [
      { label: "GRN No", value: bill.grnNo },
      { label: "GRN Date", value: formatDate(bill.grnDate) },
      { label: "PO No", value: bill.purchaseorderNo },
    ],
    [
      { label: "PO Date", value: formatDate(bill.purchaseorderDate) },
      { label: "Belongs To", value: bill.belongsTo },
      { label: "Financial Year", value: bill.financialYear },
    ],
    [
      { label: "Branch", value: `${branch.branchCode || ""}${branch.branchName ? ` - ${branch.branchName}` : ""}`.trim() || "-" },
      { label: "Currency", value: currency.currencyName },
      { label: "Exchange Rate", value: formatCurrency(bill.exchangeRate) },
    ],
    [
      { label: "Supplier Name", value: supplier.supplierName },
      { label: "Supplier Code", value: supplier.supplierCode },
      { label: "GST No", value: supplier.gstNo },
    ],
    [
      { label: "GST State", value: gstState.stateName || gstState.stateCode },
      { label: "ECC Type", value: supplier.eccType },
      { label: "Dealer Type", value: supplier.dealerType },
    ],
    [
      { label: "Vendor DC No", value: bill.vendorDcNo },
      { label: "Supplier Inv No", value: bill.supplierDcInvNo },
      { label: "Supplier Inv Date", value: formatDate(bill.supplierDcInvDate) },
    ],
    [
      { label: "Supplier Inv Value", value: bill.supplierInvValue },
      { label: "Statutory Forms", value: bill.statutoryForms },
      { label: "Credit Acc", value: bill.creditAcc },
    ],
    [
      { label: "IGST Applicable", value: bill.igstAppl ? "Yes" : "No" },
      { label: "Reverse Charge", value: bill.reverseChrg ? "Yes" : "No" },
      { label: "Excisable", value: bill.excisable ? "Yes" : "No" },
    ],
    [
      { label: "Created By", value: bill.createdBy },
      { label: "Updated By", value: bill.updatedBy },
      { label: "Status", value: bill.active },
    ],
  ];

  const COL_W = CONTENT_W / 3;
  const CELL_PAD_X = 1.5;
  const CELL_PAD_TOP = 1.5;
  const CELL_PAD_BOTTOM = 0;
  const LABEL_H = 3;
  const LABEL_TO_VALUE_GAP = 3.5;
  const VALUE_H = 3.6;
  const MIN_ROW_H = 6;

  infoRows.forEach((row) => {
    const cellHeights = row.map((cell) => {
      const valueLines = doc.splitTextToSize(
        safe(cell.value),
        COL_W - CELL_PAD_X * 2
      );
      const linesCount = Math.max(valueLines.length, 1);
      return (
        CELL_PAD_TOP +
        LABEL_H +
        LABEL_TO_VALUE_GAP +
        (linesCount - 1) * VALUE_H +
        VALUE_H * 0.75 +
        CELL_PAD_BOTTOM
      );
    });
    const rowH = Math.max(...cellHeights, MIN_ROW_H);

    if (y + rowH > pageHeight - 20) {
      doc.addPage();
      y = MARGIN;
    }

    row.forEach((cell, idx) => {
      const x = MARGIN + idx * COL_W;

      if (idx > 0) {
        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.1);
        doc.line(x, y, x, y + rowH);
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(...MUTED);
      doc.text(safe(cell.label), x + CELL_PAD_X, y + CELL_PAD_TOP + 2.3);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
      const valueLines = doc.splitTextToSize(
        safe(cell.value),
        COL_W - CELL_PAD_X * 2
      );

      let vy = y + CELL_PAD_TOP + LABEL_H + LABEL_TO_VALUE_GAP;
      valueLines.forEach((line) => {
        doc.text(String(line), x + CELL_PAD_X, vy);
        vy += VALUE_H;
      });
    });

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.1);
    doc.line(MARGIN, y + rowH, RIGHT, y + rowH);

    y += rowH;
  });

  y += 4;

  /* =========================================================
     LOCAL ITEMS TABLE
     ========================================================= */
  if (!isImport) {
    drawSectionTitle("Local Item Details");

    const items = Array.isArray(bill?.purchaseDetails)
      ? bill.purchaseDetails
      : [];

    const detailRows =
      items.length > 0
        ? items.map((item, idx) => {
            const itemMaster = item?.item || {};
            const unit =
              itemMaster?.unit?.unitId || item?.unit?.unitId || "-";
            const hsn =
              itemMaster?.hsn?.hsn || item?.hsnCode || "-";

            return [
              idx + 1,
              safe(itemMaster.itemCode),
              safe(itemMaster.itemDescription),
              safe(hsn),
              safe(unit),
              formatCurrency(item.grnReceivedQty),
              formatCurrency(item.acceptedQty),
              formatCurrency(item.rejectedQty),
              formatCurrency(item.purchaseorderQty),
              formatCurrency(item.rateInInr),
              formatCurrency(item.amountInInr),
              `${Number(item.taxPercent || 0).toFixed(0)}%`,
              formatCurrency(
                Number(item.sgstAmount || 0) +
                  Number(item.cgstAmount || 0) +
                  Number(item.igstAmount || 0)
              ),
            ];
          })
        : [
            [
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
            ],
          ];

    autoTable(doc, {
      startY: y,
      head: [
        [
          "#",
          "Item Code",
          "Description",
          "HSN",
          "Unit",
          "GRN Qty",
          "Acpt Qty",
          "Rej Qty",
          "PO Qty",
          "Rate",
          "Amount",
          "Tax %",
          "Tax Amt",
        ],
      ],
      body: detailRows,
      theme: "grid",
      margin: { left: MARGIN, right: MARGIN },
      tableWidth: CONTENT_W,
      styles: {
        fontSize: 6.5,
        cellPadding: { top: 1.6, bottom: 1.6, left: 1.3, right: 1.3 },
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
        fontSize: 6.3,
        halign: "center",
      },
      bodyStyles: { fontSize: 6.5 },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      columnStyles: {
        0: { halign: "center", cellWidth: 7 },
        1: { cellWidth: 17 },
        2: { cellWidth: 30 },
        3: { halign: "center", cellWidth: 13 },
        4: { halign: "center", cellWidth: 10 },
        5: { halign: "right", cellWidth: 13 },
        6: { halign: "right", cellWidth: 13 },
        7: { halign: "right", cellWidth: 11 },
        8: { halign: "right", cellWidth: 12 },
        9: { halign: "right", cellWidth: 14 },
        10: { halign: "right", cellWidth: 17 },
        11: { halign: "center", cellWidth: 10 },
        12: { halign: "right", cellWidth: 15 },
      },
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       LOCAL TAX GRID
       ========================================================= */
    const taxGrid = Array.isArray(bill?.taxGrid) ? bill.taxGrid : [];

    if (taxGrid.length > 0) {
      if (y > pageHeight - 70) {
        doc.addPage();
        y = MARGIN;
      }

      drawSectionTitle("Tax Details");

      const taxRows = taxGrid.map((t, idx) => [
        idx + 1,
        safe(t.particulars),
        `${Number(t.taxPercent || 0).toFixed(2)}%`,
        formatCurrency(t.acceptedQtyAmount),
        formatCurrency(t.revisedAmount),
        safe(t.debitCredit),
        formatCurrency(t.debitAmount),
        formatCurrency(t.creditAmount),
      ]);

      autoTable(doc, {
        startY: y,
        head: [
          [
            "#",
            "Particulars",
            "Tax %",
            "Accepted Amt",
            "Revised Amt",
            "Dr/Cr",
            "Debit Amt",
            "Credit Amt",
          ],
        ],
        body: taxRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W,
        styles: {
          fontSize: 7,
          cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 },
          textColor: DARK,
          lineColor: BORDER,
          lineWidth: 0.1,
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
          0: { halign: "center", cellWidth: 9 },
          1: { cellWidth: 40 },
          2: { halign: "right", cellWidth: 18 },
          3: { halign: "right", cellWidth: 24 },
          4: { halign: "right", cellWidth: 24 },
          5: { halign: "center", cellWidth: 15 },
          6: { halign: "right", cellWidth: 24 },
          7: { halign: "right", cellWidth: 24 },
        },
      });

      y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       LOCAL SUMMARY
       ========================================================= */
    if (y > pageHeight - 50) {
      doc.addPage();
      y = MARGIN;
    }

    drawSectionTitle("Amount Summary");

    const summaryRows = [
      [
        {
          label: "Total Freight",
          value: formatCurrency(localCharges.totalFreight),
        },
        { label: "Total Qty", value: formatCurrency(localCharges.totalQty) },
        {
          label: "Basic Value",
          value: formatCurrency(localCharges.basicValue),
        },
      ],
      [
        {
          label: "Total Amount",
          value: formatCurrency(localCharges.totalAmount),
        },
        {
          label: "Entry Tax Applicable",
          value: localCharges.entryTaxApplicable ? "Yes" : "No",
        },
        { label: "Payment Terms", value: localCharges.paymentTerms },
      ],
    ];

    summaryRows.forEach((row) => {
      const cellHeights = row.map((cell) => {
        const valueLines = doc.splitTextToSize(
          safe(cell.value),
          COL_W - CELL_PAD_X * 2
        );
        const linesCount = Math.max(valueLines.length, 1);
        return (
          CELL_PAD_TOP +
          LABEL_H +
          LABEL_TO_VALUE_GAP +
          (linesCount - 1) * VALUE_H +
          VALUE_H * 0.75 +
          CELL_PAD_BOTTOM
        );
      });
      const rowH = Math.max(...cellHeights, MIN_ROW_H);

      if (y + rowH > pageHeight - 20) {
        doc.addPage();
        y = MARGIN;
      }

      row.forEach((cell, idx) => {
        const x = MARGIN + idx * COL_W;

        if (idx > 0) {
          doc.setDrawColor(...BORDER);
          doc.setLineWidth(0.1);
          doc.line(x, y, x, y + rowH);
        }

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(...MUTED);
        doc.text(safe(cell.label), x + CELL_PAD_X, y + CELL_PAD_TOP + 2.3);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        const valueLines = doc.splitTextToSize(
          safe(cell.value),
          COL_W - CELL_PAD_X * 2
        );

        let vy = y + CELL_PAD_TOP + LABEL_H + LABEL_TO_VALUE_GAP;
        valueLines.forEach((line) => {
          doc.text(String(line), x + CELL_PAD_X, vy);
          vy += VALUE_H;
        });
      });

      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.1);
      doc.line(MARGIN, y + rowH, RIGHT, y + rowH);

      y += rowH;
    });

    y += 4;

    // Amount in words
    if (localCharges.amountInWords) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
      doc.text("Amount in Words:", MARGIN, y);
      doc.setFont("helvetica", "normal");
      const words = doc.splitTextToSize(
        safe(localCharges.amountInWords),
        CONTENT_W - 35
      );
      let wy = y;
      words.forEach((line) => {
        doc.text(String(line), MARGIN + 32, wy);
        wy += 4;
      });
      y = wy + 2;
    }

    // Narration
    if (localCharges.narration) {
      y += 2;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
      doc.text("Narration:", MARGIN, y);
      doc.setFont("helvetica", "normal");
      const lines = doc.splitTextToSize(
        safe(localCharges.narration),
        CONTENT_W - 25
      );
      let ny = y;
      lines.forEach((line) => {
        doc.text(String(line), MARGIN + 22, ny);
        ny += 4;
      });
      y = ny;
    }
  }

  /* =========================================================
     IMPORT ITEMS TABLE
     ========================================================= */
  if (isImport) {
    drawSectionTitle("Import Item Details");

    const items = Array.isArray(bill?.importPurchaseDetails)
      ? bill.importPurchaseDetails
      : [];

    const detailRows =
      items.length > 0
        ? items.map((item, idx) => {
            const itemMaster = item?.item || {};
            const unit = itemMaster?.unit?.unitId || "-";
            const hsn = itemMaster?.hsn?.hsn || "-";

            return [
              idx + 1,
              safe(itemMaster.itemCode),
              safe(itemMaster.itemDescription),
              safe(hsn),
              safe(unit),
              formatCurrency(item.challanQty),
              formatCurrency(item.grnQty),
              formatCurrency(item.accptQty),
              formatCurrency(item.shortageQty),
              formatCurrency(item.fobRateFc),
              formatCurrency(item.fobValueFc),
              formatCurrency(item.fobValueInr),
              formatCurrency(item.dutyAmtInr),
              formatCurrency(item.valueInr),
              formatCurrency(item.landCostInr),
            ];
          })
        : [
            [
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
            ],
          ];

    autoTable(doc, {
      startY: y,
      head: [
        [
          "#",
          "Item Code",
          "Description",
          "HSN",
          "Unit",
          "Challan Qty",
          "GRN Qty",
          "Acpt Qty",
          "Short Qty",
          "FOB Rate FC",
          "FOB Val FC",
          "FOB Val INR",
          "Duty INR",
          "Value INR",
          "Land Cost",
        ],
      ],
      body: detailRows,
      theme: "grid",
      margin: { left: MARGIN, right: MARGIN },
      tableWidth: CONTENT_W,
      styles: {
        fontSize: 6,
        cellPadding: { top: 1.5, bottom: 1.5, left: 1.2, right: 1.2 },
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
        fontSize: 5.8,
        halign: "center",
      },
      bodyStyles: { fontSize: 6 },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      columnStyles: {
        0: { halign: "center", cellWidth: 6 },
        1: { cellWidth: 15 },
        2: { cellWidth: 26 },
        3: { halign: "center", cellWidth: 11 },
        4: { halign: "center", cellWidth: 9 },
        5: { halign: "right", cellWidth: 13 },
        6: { halign: "right", cellWidth: 12 },
        7: { halign: "right", cellWidth: 12 },
        8: { halign: "right", cellWidth: 11 },
        9: { halign: "right", cellWidth: 14 },
        10: { halign: "right", cellWidth: 14 },
        11: { halign: "right", cellWidth: 15 },
        12: { halign: "right", cellWidth: 12 },
        13: { halign: "right", cellWidth: 14 },
        14: { halign: "right", cellWidth: 12 },
      },
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       IMPORT TAX
       ========================================================= */
    const importTax = Array.isArray(bill?.importPurchaseTax)
      ? bill.importPurchaseTax
      : [];

    if (importTax.length > 0) {
      if (y > pageHeight - 70) {
        doc.addPage();
        y = MARGIN;
      }

      drawSectionTitle("Import Tax Details");

      const taxRows = importTax.map((t, idx) => [
        idx + 1,
        safe(t.particulars),
        `${Number(t.tax || 0).toFixed(2)}%`,
        formatCurrency(t.taxval1),
        formatCurrency(t.taxAmount),
        safe(t.glSubledger),
      ]);

      autoTable(doc, {
        startY: y,
        head: [
          ["#", "Particulars", "Tax %", "Taxable Value", "Tax Amount", "GL"],
        ],
        body: taxRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W,
        styles: {
          fontSize: 7.5,
          cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 },
          textColor: DARK,
          lineColor: BORDER,
          lineWidth: 0.1,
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
          1: { cellWidth: 48 },
          2: { halign: "right", cellWidth: 22 },
          3: { halign: "right", cellWidth: 36 },
          4: { halign: "right", cellWidth: 36 },
          5: { halign: "center", cellWidth: 34 },
        },
      });

      y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       IMPORT SUMMARY
       ========================================================= */
    if (y > pageHeight - 50) {
      doc.addPage();
      y = MARGIN;
    }

    drawSectionTitle("Amount Summary");

    const summaryRows = [
      [
        {
          label: "Total FOB Value (FC)",
          value: formatCurrency(importCharges.totFobValueFc),
        },
        {
          label: "Total FOB Value (INR)",
          value: formatCurrency(importCharges.totFobValueInr),
        },
        {
          label: "Total Value (FC)",
          value: formatCurrency(importCharges.totalValueFc),
        },
      ],
      [
        {
          label: "Total Freight & Insurance (FC)",
          value: formatCurrency(importCharges.totFriInsFc),
        },
        {
          label: "Total Freight & Insurance (INR)",
          value: formatCurrency(importCharges.totFreInsInr),
        },
        {
          label: "Total Duty (INR)",
          value: formatCurrency(importCharges.totDutyInr),
        },
      ],
      [
        {
          label: "Total Land Cost",
          value: formatCurrency(importCharges.totLandCost),
        },
        {
          label: "Net Amount",
          value: formatCurrency(importCharges.netAmount),
        },
        {
          label: "Post Voucher",
          value: importCharges.postVoucher ? "Yes" : "No",
        },
      ],
    ];

    summaryRows.forEach((row) => {
      const cellHeights = row.map((cell) => {
        const valueLines = doc.splitTextToSize(
          safe(cell.value),
          COL_W - CELL_PAD_X * 2
        );
        const linesCount = Math.max(valueLines.length, 1);
        return (
          CELL_PAD_TOP +
          LABEL_H +
          LABEL_TO_VALUE_GAP +
          (linesCount - 1) * VALUE_H +
          VALUE_H * 0.75 +
          CELL_PAD_BOTTOM
        );
      });
      const rowH = Math.max(...cellHeights, MIN_ROW_H);

      if (y + rowH > pageHeight - 20) {
        doc.addPage();
        y = MARGIN;
      }

      row.forEach((cell, idx) => {
        const x = MARGIN + idx * COL_W;

        if (idx > 0) {
          doc.setDrawColor(...BORDER);
          doc.setLineWidth(0.1);
          doc.line(x, y, x, y + rowH);
        }

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(...MUTED);
        doc.text(safe(cell.label), x + CELL_PAD_X, y + CELL_PAD_TOP + 2.3);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        const valueLines = doc.splitTextToSize(
          safe(cell.value),
          COL_W - CELL_PAD_X * 2
        );

        let vy = y + CELL_PAD_TOP + LABEL_H + LABEL_TO_VALUE_GAP;
        valueLines.forEach((line) => {
          doc.text(String(line), x + CELL_PAD_X, vy);
          vy += VALUE_H;
        });
      });

      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.1);
      doc.line(MARGIN, y + rowH, RIGHT, y + rowH);

      y += rowH;
    });

    y += 4;

    // Amount in words
    if (importCharges.amountInWords) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
      doc.text("Amount in Words:", MARGIN, y);
      doc.setFont("helvetica", "normal");
      const words = doc.splitTextToSize(
        safe(importCharges.amountInWords),
        CONTENT_W - 35
      );
      let wy = y;
      words.forEach((line) => {
        doc.text(String(line), MARGIN + 32, wy);
        wy += 4;
      });
      y = wy + 2;
    }

    // Narration
    if (importCharges.narration) {
      y += 2;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...DARK);
      doc.text("Narration:", MARGIN, y);
      doc.setFont("helvetica", "normal");
      const lines = doc.splitTextToSize(
        safe(importCharges.narration),
        CONTENT_W - 25
      );
      let ny = y;
      lines.forEach((line) => {
        doc.text(String(line), MARGIN + 22, ny);
        ny += 4;
      });
      y = ny;
    }
  }

  /* =========================================================
     SIGNATURE BLOCK
     ========================================================= */
  if (y > pageHeight - 30) {
    doc.addPage();
    y = MARGIN;
  }

  const sigY = Math.max(y + 10, pageHeight - 32);

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);

  const SIGN_W = (CONTENT_W - 20) / 2;

  doc.line(MARGIN, sigY, MARGIN + SIGN_W, sigY);
  doc.line(MARGIN + SIGN_W + 20, sigY, RIGHT, sigY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text("Prepared By", MARGIN + SIGN_W / 2, sigY + 5, {
    align: "center",
  });
  doc.text(
    "Authorised Signatory",
    MARGIN + SIGN_W + 20 + SIGN_W / 2,
    sigY + 5,
    { align: "center" }
  );

  /* =========================================================
     FOOTER on every page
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
      { hour: "2-digit", minute: "2-digit" }
    )}`;

    doc.text(`Generated: ${stamp}`, MARGIN, pageHeight - 7);
    doc.text(
      `Purchase Bill — ${safe(bill.docId)}`,
      pageWidth / 2,
      pageHeight - 7,
      { align: "center" }
    );
    doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
      align: "right",
    });
  }

  /* =========================================================
     RETURN BLOB URL FOR PREVIEW
     ========================================================= */
  const fileName = `${(bill.docId || "PurchaseBill")
    .replace(/[^a-zA-Z0-9-_]/g, "_")
    .replace(/_+/g, "_")}.pdf`;

  const blob = doc.output("blob");
  const blobUrl = URL.createObjectURL(blob);

  return {
    blobUrl,
    fileName,
    doc,
  };
};

export default generatePurchaseBillPdf;