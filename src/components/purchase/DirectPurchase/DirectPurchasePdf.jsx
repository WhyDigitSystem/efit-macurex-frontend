import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Direct Purchase.
 * Matches the Order Acceptance / Purchase Order / Purchase Contract /
 * Purchase Bill / Purchase Return style.
 *
 * @param {Object} dp - The raw backend direct purchase object (row._raw)
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generateDirectPurchasePdf = (dp) => {
    if (!dp || typeof dp !== "object") {
        throw new Error("Invalid direct purchase object");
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

    const formatFileSize = (bytes) => {
        if (!bytes) return "-";
        const b = Number(bytes);
        if (b < 1024) return `${b} B`;
        if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
        return `${(b / (1024 * 1024)).toFixed(1)} MB`;
    };

    // ---------- Extract nested data ----------
    const branch = dp?.branch || {};
    const gstState = dp?.gstState || {};
    const itemCategory = dp?.itemCategory || {};
    const preparedBy = dp?.preparedBy || {};

    // ---------- Items ----------
    const items = Array.isArray(dp?.directPurchaseCashDetails)
        ? dp.directPurchaseCashDetails
        : [];

    // ---------- Tax Details ----------
    const taxDetails = Array.isArray(dp?.directPurchaseTaxDetails)
        ? dp.directPurchaseTaxDetails
        : [];

    // ---------- Attachments ----------
    const attachments = Array.isArray(dp?.directPurchaseFileUploadDetails)
        ? dp.directPurchaseFileUploadDetails
        : [];

    let y = MARGIN;

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("DIRECT PURCHASE", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Direct Purchase Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`DP No: ${dp.docId}`), RIGHT, 11, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(dp.docDate)}`), RIGHT, 17, {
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
       DP & SUPPLIER INFO — 3-column grid
       ========================================================= */
    drawSectionTitle("Direct Purchase & Supplier Information");

    const infoRows = [
        [
            { label: "DP No", value: dp.docId },
            { label: "Doc Date", value: formatDate(dp.docDate) },
            { label: "Belongs To", value: dp.belongsTo },
        ],
        [
            { label: "Supplier Name", value: dp.supplierName },
            { label: "Supplier Code", value: dp.supplierCode },
            { label: "Supplier Type", value: dp.suppType },
        ],
        [
            { label: "GSTIN No", value: dp.gstnNo },
            { label: "GST State", value: gstState.gstState || gstState.gstStateCode },
            { label: "Dealer Type", value: dp.dealerType },
        ],
        [
            { label: "Invoice No", value: dp.invNo },
            { label: "Invoice Date", value: formatDate(dp.invDate) },
            { label: "Tally Ref No", value: dp.tallyRefNo },
        ],
        [
            { label: "Issue To", value: dp.issueTo },
            { label: "ECC No / ST No", value: dp.eccNoStNo },
            { label: "Item Category", value: itemCategory.category },
        ],
        [
            { label: "IGST Applicable", value: dp.isIgstApplicable },
            { label: "Reverse Charge", value: dp.isReverseCharge },
            { label: "Financial Year", value: dp.financialYear },
        ],
        [
            { label: "Branch", value: `${branch.branchCode || ""}${branch.branchName ? ` - ${branch.branchName}` : ""}`.trim() || "-" },
            { label: "Prepared By", value: preparedBy.employeeName },
            { label: "Created By", value: dp.createdBy },
        ],
        [
            { label: "Updated By", value: dp.updatedBy },
            { label: "Status", value: dp.active },
            { label: "Cancel Remarks", value: dp.cancelRemarks },
        ],
        [
            { label: "Remarks", value: dp.remarks },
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
       ITEM DETAILS TABLE
       ========================================================= */
    drawSectionTitle("Item Details");

    const detailRows =
        items.length > 0
            ? items.map((item, idx) => [
                idx + 1,
                safe(item.itemCode),
                safe(item.itemDescription),
                safe(item.hsnCode),
                safe(item.unit?.unitId || "-"),
                formatCurrency(item.dcQty),
                formatCurrency(item.receivedQty),
                formatCurrency(item.rate),
                formatCurrency(item.amount),
                `${Number(item.taxPercentage || 0).toFixed(0)}%`,
                formatCurrency(item.igstAmount),
            ])
            : [["-", "-", "No items", "-", "-", "-", "-", "-", "-", "-", "-"]];

    autoTable(doc, {
        startY: y,
        head: [
            [
                "#",
                "Item Code",
                "Description",
                "HSN",
                "Unit",
                "DC Qty",
                "Received Qty",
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
            fontSize: 6.8,
            halign: "center",
        },
        bodyStyles: { fontSize: 7 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        columnStyles: {
            0: { halign: "center", cellWidth: 8 },
            1: { cellWidth: 20 },
            2: { cellWidth: 36 },
            3: { halign: "center", cellWidth: 16 },
            4: { halign: "center", cellWidth: 12 },
            5: { halign: "right", cellWidth: 14 },
            6: { halign: "right", cellWidth: 16 },
            7: { halign: "right", cellWidth: 16 },
            8: { halign: "right", cellWidth: 18 },
            9: { halign: "center", cellWidth: 10 },
            10: { halign: "right", cellWidth: 18 },
        },
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       TAX DETAILS TABLE
       ========================================================= */
    if (taxDetails.length > 0) {
        if (y > pageHeight - 70) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Tax Details");

        const taxRows = taxDetails.map((t, idx) => [
            idx + 1,
            safe(t.particulars),
            `${Number(t.tax || 0).toFixed(2)}%`,
            formatCurrency(t.acceptedQtyAmount),
            formatCurrency(t.revisedAmount),
            safe(t.taxId),
        ]);

        autoTable(doc, {
            startY: y,
            head: [
                ["#", "Particulars", "Tax %", "Accepted Amount", "Revised Amount", "Tax ID"],
            ],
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
                0: { halign: "center", cellWidth: 10 },
                1: { cellWidth: 60 },
                2: { halign: "right", cellWidth: 26 },
                3: { halign: "right", cellWidth: 34 },
                4: { halign: "right", cellWidth: 34 },
                5: { halign: "center", cellWidth: 22 },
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

    const summaryRows = [
        [
            { label: "Basic Amount", value: formatCurrency(dp.basicAmount) },
            { label: "Discount %", value: `${Number(dp.discount || 0).toFixed(2)}%` },
            { label: "After Discount Total", value: formatCurrency(dp.afterDiscountTotalAmount) },
        ],
        [
            { label: "Total Amount", value: formatCurrency(dp.totalAmount) },
            { label: "Supplier Type", value: dp.suppType },
            { label: "GSTIN No", value: dp.gstnNo },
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

    /* =========================================================
       REMARKS
       ========================================================= */
    if (dp.remarks) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        doc.text("Remarks:", MARGIN, y);
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(
            safe(dp.remarks),
            CONTENT_W - 25
        );
        let ny = y;
        lines.forEach((line) => {
            doc.text(String(line), MARGIN + 22, ny);
            ny += 4;
        });
        y = ny + 2;
    }

    /* =========================================================
       ATTACHMENTS
       ========================================================= */
    if (attachments.length > 0) {
        if (y > pageHeight - 40) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Attachments");

        const attachRows = attachments.map((a, idx) => [
            idx + 1,
            safe(a.fileName),
            formatFileSize(a.fileSize),
            safe(a.fileType || "PDF"),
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
            `Direct Purchase — ${safe(dp.docId)}`,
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
    const fileName = `${(dp.docId || "DirectPurchase")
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

export default generateDirectPurchasePdf;