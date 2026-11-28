import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Job Order.
 * Matches the Order Acceptance / Purchase Order / Purchase Contract /
 * Purchase Bill / Purchase Return / Direct Purchase / Scrap Material Return style.
 *
 * @param {Object} jo - The raw backend job order object (row._rawData)
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generateJobOrderPdf = (jo) => {
    if (!jo || typeof jo !== "object") {
        throw new Error("Invalid job order object");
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
    const branch = jo?.branch || {};
    const department = jo?.department || {};
    const vendor = jo?.vendor || {};
    const gstState = jo?.gstState || {};
    const serviceName = jo?.serviceName || {};
    const hsnSacCode = jo?.hsnSacCode || {};

    // ---------- Items ----------
    const items = Array.isArray(jo?.jobOrderDetails) ? jo.jobOrderDetails : [];

    // ---------- Tax Details ----------
    const taxDetails = Array.isArray(jo?.jobOrderTaxDetails)
        ? jo.jobOrderTaxDetails
        : [];

    // ---------- Attachments ----------
    const attachments = Array.isArray(jo?.attachments) ? jo.attachments : [];

    // ---------- Calculate totals ----------
    const totalQty = items.reduce(
        (sum, item) => sum + (Number(item?.orderQty) || 0),
        0
    );
    const totalAmount = items.reduce(
        (sum, item) => sum + (Number(item?.amount) || 0),
        0
    );
    const totalTaxAmount = items.reduce(
        (sum, item) =>
            sum +
            (Number(item?.sgstAmount) || 0) +
            (Number(item?.cgstAmount) || 0) +
            (Number(item?.igstAmount) || 0),
        0
    );

    let y = MARGIN;

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("JOB ORDER", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Job Order Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`JO No: ${jo.docId}`), RIGHT, 11, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(jo.docDate)}`), RIGHT, 17, {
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
       JOB ORDER & VENDOR INFO — 3-column grid
       ========================================================= */
    drawSectionTitle("Job Order & Vendor Information");

    const infoRows = [
        [
            { label: "JO No", value: jo.docId },
            { label: "JO Date", value: formatDate(jo.docDate) },
            { label: "Job Order For", value: jo.jobOrderFor },
        ],
        [
            { label: "Contract No", value: jo.contractNo },
            { label: "Belongs To", value: jo.belongsTo },
            { label: "Indent Time", value: jo.indentTime },
        ],
        [
            { label: "Branch", value: `${branch.branchCode || ""}${branch.branchName ? ` - ${branch.branchName}` : ""}`.trim() || "-" },
            { label: "Department", value: department.departmentName || department.departmentCode },
            { label: "Financial Year", value: jo.financialYear },
        ],
        [
            { label: "Vendor Name", value: vendor.customerName },
            { label: "Vendor Code", value: vendor.customerCode },
            { label: "Vendor Address", value: vendor.address },
        ],
        [
            { label: "GST No", value: vendor.gstNo },
            { label: "GST Type", value: vendor.gstType },
            { label: "GST State", value: gstState.gstState || gstState.gstStateCode },
        ],
        [
            { label: "Service Name", value: serviceName.serviceName },
            { label: "Service Description", value: serviceName.serviceDescription },
            { label: "HSN / SAC Code", value: hsnSacCode.hsn },
        ],
        [
            { label: "Tax Type", value: jo.taxType },
            { label: "Tax Percentage", value: `${Number(jo.taxPercentage || 0).toFixed(2)}%` },
            { label: "IGST Applicable", value: jo.igstAppl ? "Yes" : "No" },
        ],
        [
            { label: "Payment Terms", value: jo.paymentTerms },
            { label: "Delivery Date", value: formatDate(jo.deliveryDate) },
            { label: "Amount", value: formatCurrency(jo.amount) },
        ],
        [
            { label: "Narration", value: jo.narration },
            { label: "Note", value: jo.note },
            { label: "Status", value: jo.active },
        ],
        [
            { label: "Created By", value: jo.createdBy },
            { label: "Updated By", value: jo.updatedBy },
            { label: "Cancel Remarks", value: jo.cancelRemarks },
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
    drawSectionTitle("Job Order Item Details");

    const detailRows =
        items.length > 0
            ? items.map((item, idx) => {
                const incomingItem = item?.incomingItem || {};
                const unit = item?.unit?.unitId || "-";

                return [
                    idx + 1,
                    safe(incomingItem.itemCode),
                    safe(incomingItem.itemDescription),
                    safe(item.bom),
                    safe(unit),
                    formatCurrency(item.orderQty),
                    formatCurrency(item.rate),
                    formatCurrency(item.amount),
                    `${Number(item.igstRate || 0).toFixed(0)}%`,
                    formatCurrency(item.igstAmount),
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
                ],
            ];

    autoTable(doc, {
        startY: y,
        head: [
            [
                "#",
                "Item Code",
                "Description",
                "BOM",
                "Unit",
                "Order Qty",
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
            1: { cellWidth: 22 },
            2: { cellWidth: 38 },
            3: { cellWidth: 18 },
            4: { halign: "center", cellWidth: 12 },
            5: { halign: "right", cellWidth: 16 },
            6: { halign: "right", cellWidth: 16 },
            7: { halign: "right", cellWidth: 20 },
            8: { halign: "center", cellWidth: 10 },
            9: { halign: "right", cellWidth: 18 },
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
            formatCurrency(t.amount),
        ]);

        autoTable(doc, {
            startY: y,
            head: [["#", "Particulars", "Amount"]],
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
                1: { cellWidth: 120 },
                2: { halign: "right", cellWidth: 52 },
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
            { label: "Total Quantity", value: formatCurrency(totalQty) },
            { label: "Total Basic Amount", value: formatCurrency(totalAmount) },
            { label: "Total Tax Amount", value: formatCurrency(totalTaxAmount) },
        ],
        [
            { label: "Total Amount (Incl. Tax)", value: formatCurrency(totalAmount + totalTaxAmount) },
            { label: "Tax Type", value: jo.taxType },
            { label: "Tax Percentage", value: `${Number(jo.taxPercentage || 0).toFixed(2)}%` },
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
            `Job Order — ${safe(jo.docId)}`,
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
    const fileName = `${(jo.docId || "JobOrder")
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

export default generateJobOrderPdf;