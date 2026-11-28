import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Purchase Return.
 * Matches the Order Acceptance / Purchase Order / Purchase Contract / Purchase Bill style.
 *
 * @param {Object} pr - The raw backend purchase return object (row._raw)
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generatePurchaseReturnPdf = (pr) => {
    if (!pr || typeof pr !== "object") {
        throw new Error("Invalid purchase return object");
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

    // ---------- Extract nested data ----------
    const branch = pr?.branch || {};
    const supplier = pr?.supplier || {};

    // ---------- Items ----------
    const items = Array.isArray(pr?.purchaseReturnDetailsResponseDTO)
        ? pr.purchaseReturnDetailsResponseDTO
        : [];

    // ---------- Tax Details ----------
    const taxDetails = Array.isArray(pr?.purchaseReturnTaxDetailsResponseDTO)
        ? pr.purchaseReturnTaxDetailsResponseDTO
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
    doc.text("PURCHASE RETURN", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Purchase Return Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`PR No: ${pr.docId}`), RIGHT, 11, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(pr.docDate)}`), RIGHT, 17, {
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
       RETURN & SUPPLIER INFO — 3-column grid
       ========================================================= */
    drawSectionTitle("Purchase Return & Supplier Information");

    const infoRows = [
        [
            { label: "PR No", value: pr.docId },
            { label: "PR Date", value: formatDate(pr.docDate) },
            { label: "Belongs To", value: pr.belongsTo },
        ],
        [
            { label: "GRN No", value: pr.grnNo },
            { label: "GRN Date", value: formatDate(pr.grnDate) },
            { label: "PO Number", value: pr.purchaseorderNumber },
        ],
        [
            { label: "PO Date", value: formatDate(pr.purchaseorderDate) },
            { label: "Voucher Posting Date", value: formatDate(pr.voucherPostingDate) },
            { label: "Financial Year", value: pr.financialYear },
        ],
        [
            { label: "Branch", value: `${branch.branchCode || ""}${branch.branchName ? ` - ${branch.branchName}` : ""}`.trim() || "-" },
            { label: "Currency Rate", value: formatCurrency(pr.exchangeRate) },
            { label: "Dealer Type", value: pr.dealerType },
        ],
        [
            { label: "Supplier Name", value: supplier.customerName },
            { label: "Supplier Code", value: supplier.customerCode },
            { label: "GST No", value: supplier.customerGstNo },
        ],
        [
            { label: "GST Approval", value: supplier.gstApproval },
            { label: "Vendor DC No", value: pr.vendorDcNo },
            { label: "Supplier Inv No", value: pr.supplierDcInvNo },
        ],
        [
            { label: "Supplier Inv Date", value: formatDate(pr.supplierDcInvDate) },
            { label: "IGST Applicable", value: pr.isIgstAppl },
            { label: "Reverse Charge", value: pr.isReverseChrg ? "Yes" : "No" },
        ],
        [
            { label: "Excisable", value: pr.excisable ? "Yes" : "No" },
            { label: "Modvat Copy", value: pr.modvatCopyReceived ? "Yes" : "No" },
            { label: "Duty Per Unit", value: formatCurrency(pr.dutyPerUnit) },
        ],
        [
            { label: "Entry Tax Applicable", value: pr.entryTaxApplicable ? "Yes" : "No" },
            { label: "Payment Terms", value: pr.paymentTerms },
            { label: "Status", value: pr.active },
        ],
        [
            { label: "Created By", value: pr.createdBy },
            { label: "Updated By", value: pr.updatedBy },
            { label: "Cancel Remarks", value: pr.cancelRemarks },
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
    drawSectionTitle("Return Item Details");

    const detailRows =
        items.length > 0
            ? items.map((item, idx) => {
                const itemMaster = item?.item || {};
                const unit = item?.unit?.unitId || "-";

                return [
                    idx + 1,
                    safe(itemMaster.itemCode),
                    safe(itemMaster.itemDescription),
                    safe(item.hsnSacCode),
                    safe(unit),
                    formatCurrency(item.grnReceivedQty),
                    formatCurrency(item.acceptedQty),
                    formatCurrency(item.rejectedQty),
                    formatCurrency(item.shortageQty),
                    formatCurrency(item.rateInInr),
                    formatCurrency(item.amount),
                    `${Number(item.taxPercentage || 0).toFixed(0)}%`,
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
                "HSN/SAC",
                "Unit",
                "GRN Qty",
                "Acpt Qty",
                "Rej Qty",
                "Short Qty",
                "Rate INR",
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
        ]);

        autoTable(doc, {
            startY: y,
            head: [
                ["#", "Particulars", "Tax %", "Accepted Amount", "Revised Amount"],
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
                0: { halign: "center", cellWidth: 12 },
                1: { cellWidth: 86 },
                2: { halign: "right", cellWidth: 28 },
                3: { halign: "right", cellWidth: 30 },
                4: { halign: "right", cellWidth: 30 },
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
            { label: "Total Qty", value: formatCurrency(pr.totalQty) },
            { label: "Basic Value", value: formatCurrency(pr.basicValue) },
            { label: "Total Freight", value: formatCurrency(pr.totalFreight) },
        ],
        [
            { label: "Total Amount", value: formatCurrency(pr.totalAmount) },
            { label: "Payment Terms", value: pr.paymentTerms },
            { label: "Entry Tax Applicable", value: pr.entryTaxApplicable ? "Yes" : "No" },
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
       AMOUNT IN WORDS
       ========================================================= */
    if (pr.amountInWords) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        doc.text("Amount in Words:", MARGIN, y);
        doc.setFont("helvetica", "normal");
        const words = doc.splitTextToSize(
            safe(pr.amountInWords),
            CONTENT_W - 35
        );
        let wy = y;
        words.forEach((line) => {
            doc.text(String(line), MARGIN + 32, wy);
            wy += 4;
        });
        y = wy + 2;
    }

    /* =========================================================
       NARRATION
       ========================================================= */
    if (pr.narration) {
        y += 2;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        doc.text("Narration:", MARGIN, y);
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(
            safe(pr.narration),
            CONTENT_W - 25
        );
        let ny = y;
        lines.forEach((line) => {
            doc.text(String(line), MARGIN + 22, ny);
            ny += 4;
        });
        y = ny;
    }

    y += 4;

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
            `Purchase Return — ${safe(pr.docId)}`,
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
    const fileName = `${(pr.docId || "PurchaseReturn")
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

export default generatePurchaseReturnPdf;