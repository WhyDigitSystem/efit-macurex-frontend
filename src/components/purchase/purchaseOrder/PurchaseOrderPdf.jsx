import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Purchase Order.
 * Handles both Local and Import PO types.
 * @param {Object} po - The transformed purchase order row object
 * @returns {Promise<{blobUrl: string, fileName: string}>}
 */
export const generatePurchaseOrderPdf = async (po) => {
    const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const MARGIN = 12;
    const CONTENT_W = pageWidth - MARGIN * 2; // = 186mm
    const RIGHT = pageWidth - MARGIN; // = 198mm

    // ---------- Color Palette ----------
    const PRIMARY = [30, 64, 175];
    const DARK = [31, 41, 55];
    const MUTED = [107, 114, 128];
    const LIGHT_BG = [243, 244, 246];
    const BORDER = [209, 213, 219];
    const WHITE = [255, 255, 255];
    const SUCCESS = [22, 163, 74];
    const WARNING = [234, 88, 12];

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

    const formatFileSize = (bytes) => {
        if (!bytes) return "-";
        const b = Number(bytes);
        if (b < 1024) return `${b} B`;
        if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
        return `${(b / (1024 * 1024)).toFixed(1)} MB`;
    };

    // Extract nested data
    const supplier = po.supplierCode || {};
    const branch = po.branch || {};
    const department = po.department || {};
    const currency = po.currency || {};
    const isImport = po.poType === "Import";

    let y = MARGIN;

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("PURCHASE ORDER", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(
        isImport ? "Import Purchase Order Document" : "Local Purchase Order Document",
        MARGIN,
        18
    );

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`PO No: ${po.docId}`), RIGHT, 11, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(po.docDate)}`), RIGHT, 17, {
        align: "right",
    });
    doc.text(
        safe(
            `Branch: ${branch.branchCode || branch.branchName || "-"}`
        ),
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
       PO INFO + SUPPLIER INFO — 3-column grid
       ========================================================= */
    drawSectionTitle("Purchase Order & Supplier Information");

    const infoRows = [
        [
            { label: "PO Number", value: po.docId },
            { label: "PO Type", value: po.poType },
            { label: "Doc Date", value: formatDate(po.docDate) },
        ],
        [
            { label: "Order Placed Date", value: formatDate(po.orderPlacedDate) },
            { label: "Belongs To", value: po.belongsTo },
            { label: "Financial Year", value: po.financialYear },
        ],
        [
            { label: "Branch", value: `${branch.branchCode || ""} ${branch.branchName ? `- ${branch.branchName}` : ""}`.trim() || "-" },
            { label: "Department", value: department.departmentName || department.departmentCode || "-" },
            { label: "Indent Required", value: po.indentRequired },
        ],
        [
            { label: "Item Type", value: po.itemType },
            { label: "IGST Applicable", value: po.isIgstApplicable },
            { label: "Reverse Charge", value: po.isReverseCharge },
        ],
        [
            { label: "Supplier Name", value: supplier.supplierName },
            { label: "Supplier Code", value: supplier.supplierCode },
            { label: "GST No", value: supplier.gstNo },
        ],
        [
            { label: "Supplier Address", value: supplier.address },
            { label: "GST State", value: supplier.gstSate },
            { label: "GST Approval", value: supplier.gstApproval },
        ],
        [
            { label: "Prepared By", value: po.preparedBy?.employeeName || "-" },
            { label: "Checked By", value: po.checkedBy?.employeeName || "-" },
            { label: "Authorised By", value: po.authorisedBy?.employeeName || "-" },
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
       IMPORT SPECIFIC FIELDS (only for Import POs)
       ========================================================= */
    if (isImport) {
        if (y > pageHeight - 60) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Import Details");

        const importRows = [
            [
                { label: "Currency", value: currency.currencyName || "-" },
                { label: "Exchange Rate", value: formatCurrency(po.exchangeRate) },
                { label: "Incoterm", value: po.incoterm },
            ],
            [
                { label: "Ship Mode", value: po.shipMode },
                { label: "Port of Loading", value: po.portOfLoading },
                { label: "Port of Discharge", value: po.portOfDischarge },
            ],
            [
                { label: "Country of Origin", value: po.countryOfOrigin },
                { label: "Fore Close No", value: po.foreCloseNo },
                { label: "LME Rate", value: po.lmeRate?.lmeName || "-" },
            ],
        ];

        importRows.forEach((row) => {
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
    }

    /* =========================================================
       ITEM DETAILS TABLE
       ========================================================= */
    drawSectionTitle(
        isImport ? "Import Item Details" : "Local Item Details"
    );

    // Extract items based on PO type
    const localItems = Array.isArray(po.purchaseOrderLocalDetailsDTO)
        ? po.purchaseOrderLocalDetailsDTO
        : [];
    const importItems = Array.isArray(po.purchaseOrderImportDetailsDTO)
        ? po.purchaseOrderImportDetailsDTO
        : [];
    const items = isImport ? importItems : localItems;

    let detailRows = [];
    let headColumns = [];
    let columnStyles = {};

    if (isImport) {
        headColumns = [
            "#",
            "Item Code",
            "Description",
            "HSN",
            "Unit",
            "Indent Qty",
            "PO Qty",
            "FOB Rate (FC)",
            "FOB Value (FC)",
            "Order Rate",
        ];

        detailRows =
            items.length > 0
                ? items.map((item, idx) => {
                    const itemMaster = item.item || {};
                    return [
                        idx + 1,
                        safe(itemMaster.itemCode),
                        safe(itemMaster.itemDescription),
                        safe(item.hsnCode || itemMaster.hsnCode),
                        safe(item.uom?.unitId || "-"),
                        formatCurrency(item.indentQty),
                        formatCurrency(item.poQty),
                        formatCurrency(item.fobRateFc),
                        formatCurrency(item.fobValueFc),
                        formatCurrency(item.orderRate),
                    ];
                })
                : [["-", "-", "No items", "-", "-", "-", "-", "-", "-", "-"]];

        columnStyles = {
            0: { halign: "center", cellWidth: 8 },
            1: { cellWidth: 20 },
            2: { cellWidth: 38 },
            3: { halign: "center", cellWidth: 14 },
            4: { halign: "center", cellWidth: 12 },
            5: { halign: "right", cellWidth: 16 },
            6: { halign: "right", cellWidth: 14 },
            7: { halign: "right", cellWidth: 18 },
            8: { halign: "right", cellWidth: 18 },
            9: { halign: "right", cellWidth: 18 },
        };
    } else {
        headColumns = [
            "#",
            "Item Code",
            "Description",
            "HSN",
            "Unit",
            "Indent Qty",
            "PO Qty",
            "Rate (INR)",
            "Disc %",
            "Disc Amt",
            "Amount",
            "Tax",
        ];

        detailRows =
            items.length > 0
                ? items.map((item, idx) => {
                    const itemMaster = item.item || {};
                    return [
                        idx + 1,
                        safe(itemMaster.itemCode),
                        safe(itemMaster.itemDescription),
                        safe(itemMaster.hsnCode),
                        safe(item.purchaseUnit?.unitId || item.primaryUnit?.unitId || "-"),
                        formatCurrency(item.indentQty),
                        formatCurrency(item.poQtyInPurchaseUnit),
                        formatCurrency(item.rateInInr),
                        `${Number(item.discount || 0).toFixed(2)}%`,
                        formatCurrency(item.discountAmount),
                        formatCurrency(item.amountInInr),
                        `${item.taxType || ""} ${Number(item.taxPercentage || 0).toFixed(0)}%`,
                    ];
                })
                : [["-", "-", "No items", "-", "-", "-", "-", "-", "-", "-", "-", "-"]];

        columnStyles = {
            0: { halign: "center", cellWidth: 7 },
            1: { cellWidth: 18 },
            2: { cellWidth: 30 },
            3: { halign: "center", cellWidth: 12 },
            4: { halign: "center", cellWidth: 10 },
            5: { halign: "right", cellWidth: 13 },
            6: { halign: "right", cellWidth: 12 },
            7: { halign: "right", cellWidth: 15 },
            8: { halign: "right", cellWidth: 12 },
            9: { halign: "right", cellWidth: 14 },
            10: { halign: "right", cellWidth: 18 },
            11: { halign: "center", cellWidth: 14 },
        };
    }

    autoTable(doc, {
        startY: y,
        head: [headColumns],
        body: detailRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W,
        styles: {
            fontSize: isImport ? 7 : 6.5,
            cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 },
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
            fontSize: isImport ? 7 : 6.5,
            halign: "center",
        },
        bodyStyles: { fontSize: isImport ? 7 : 6.5 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        columnStyles,
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       TAX DETAILS TABLE (Local only)
       ========================================================= */
    const taxDetails = Array.isArray(po.purchaseOrderLocalTaxDetailsDTO)
        ? po.purchaseOrderLocalTaxDetailsDTO
        : [];

    if (!isImport && taxDetails.length > 0) {
        if (y > pageHeight - 70) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Tax Details");

        const taxRows = taxDetails.map((t, idx) => [
            idx + 1,
            safe(t.particulars),
            `${Number(t.tax || 0).toFixed(2)}%`,
            formatCurrency(t.amount),
        ]);

        autoTable(doc, {
            startY: y,
            head: [["#", "Particulars", "Tax Rate", "Amount (INR)"]],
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
                1: { cellWidth: 90 },
                2: { halign: "right", cellWidth: 40 },
                3: { halign: "right", cellWidth: 42 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       AMOUNT SUMMARY
       ========================================================= */
    if (y > pageHeight - 60) {
        doc.addPage();
        y = MARGIN;
    }

    drawSectionTitle("Amount Summary");

    const summaryRows = isImport
        ? [
            [
                { label: "Total FOB Value (FC)", value: formatCurrency(po.totalFobValueFc) },
                { label: "Total FOB Value (INR)", value: formatCurrency(po.totalFobValueInr) },
                { label: "Freight (FC)", value: formatCurrency(po.freightFc) },
            ],
            [
                { label: "Freight (INR)", value: formatCurrency(po.freightInr) },
                { label: "Insurance (FC)", value: formatCurrency(po.insuranceFc) },
                { label: "Insurance (INR)", value: formatCurrency(po.insuranceInr) },
            ],
            [
                { label: "Other Charges (FC)", value: formatCurrency(po.otherChargesFc) },
                { label: "Other Charges (INR)", value: formatCurrency(po.otherChargesInr) },
                { label: "Total PO Value (FC)", value: formatCurrency(po.totalPoValueFc) },
            ],
            [
                { label: "Total PO Value (INR)", value: formatCurrency(po.totalPoValueInr) },
                { label: "Bank Charges", value: formatCurrency(po.bankCharges) },
                { label: "Packing Charges", value: formatCurrency(po.packingCharges) },
            ],
            [
                { label: "Sur Charges", value: formatCurrency(po.surCharges) },
                { label: "Currency", value: currency.currencyName || "-" },
                { label: "Exchange Rate", value: formatCurrency(po.exchangeRate) },
            ],
        ]
        : [
            [
                { label: "Total Amount", value: formatCurrency(po.totalAmount) },
                { label: "Total PO Value (INR)", value: formatCurrency(po.totalPoValueInr) },
                { label: "Currency", value: currency.currencyName || "INR" },
            ],
            [
                { label: "Bank Charges", value: formatCurrency(po.bankCharges) },
                { label: "Packing Charges", value: formatCurrency(po.packingCharges) },
                { label: "Sur Charges", value: formatCurrency(po.surCharges) },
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

    // Amount in words
    y += 4;
    if (po.amountInWord) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        doc.text("Amount in Words:", MARGIN, y);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        const words = doc.splitTextToSize(
            safe(po.amountInWord),
            CONTENT_W - 35
        );
        let wy = y;
        words.forEach((line) => {
            doc.text(String(line), MARGIN + 32, wy);
            wy += 4;
        });
        y = wy + 2;
    }

    y += 4;

    /* =========================================================
       TERMS & CONDITIONS
       ========================================================= */
    const hasTerms =
        po.termsAndConditions ||
        po.remarks ||
        po.freightType ||
        po.packingType ||
        po.insurance ||
        po.freight ||
        po.modeOfDespatch ||
        po.paymentTerms ||
        po.deliveryTerms ||
        po.notes;

    if (hasTerms) {
        if (y > pageHeight - 50) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Terms & Conditions");

        const termRows = [
            [
                { label: "Freight Type", value: po.freightType },
                { label: "Packing Type", value: po.packingType },
                { label: "Insurance", value: po.insurance },
            ],
            [
                { label: "Freight", value: po.freight },
                { label: "Mode of Despatch", value: po.modeOfDespatch },
                { label: "Payment Terms", value: po.paymentTerms },
            ],
            [
                { label: "Delivery Terms", value: po.deliveryTerms },
                { label: "Terms & Conditions", value: po.termsAndConditions },
                { label: "Remarks", value: po.remarks },
            ],
            [
                { label: "Notes", value: po.notes },
            ],
        ];

        termRows.forEach((row) => {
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

        y += 3;
    }

    /* =========================================================
       ATTACHMENTS
       ========================================================= */
    const attachments = Array.isArray(
        po.purchaseOrderLocalFileUploadDetailsDTO
    )
        ? po.purchaseOrderLocalFileUploadDetailsDTO
        : [];

    if (attachments.length > 0) {
        if (y > pageHeight - 40) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Attachments");

        const attachRows = attachments.map((a, idx) => [
            idx + 1,
            safe(a.fileName || a.name),
            formatFileSize(a.fileSize),
            safe(a.contentType),
        ]);

        autoTable(doc, {
            startY: y,
            head: [["#", "File Name", "Size", "Type"]],
            body: attachRows,
            theme: "grid",
            margin: { left: MARGIN, right: MARGIN },
            tableWidth: CONTENT_W,
            styles: {
                fontSize: 8,
                cellPadding: { top: 1.8, bottom: 1.8, left: 1.8, right: 1.8 },
                textColor: DARK,
                lineColor: BORDER,
                lineWidth: 0.1,
            },
            headStyles: {
                fillColor: PRIMARY,
                textColor: WHITE,
                fontStyle: "bold",
                fontSize: 8,
                halign: "center",
            },
            columnStyles: {
                0: { halign: "center", cellWidth: 14 },
                1: { cellWidth: 100 },
                2: { halign: "center", cellWidth: 36 },
                3: { halign: "center", cellWidth: 36 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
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
            `Purchase Order — ${safe(po.docId)}`,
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
    const fileName = `${(po.docId || "PurchaseOrder")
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

export default generatePurchaseOrderPdf;