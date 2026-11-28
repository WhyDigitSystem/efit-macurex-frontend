import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Sub Contracting GRN.
 * Matches the Order Acceptance / Purchase Order / Purchase Contract /
 * Purchase Bill / Purchase Return / Direct Purchase / Scrap Material Return /
 * Job Order / Sub Contracting DC / Sub Contract Supply Schedule /
 * Job Order Short Close style.
 *
 * @param {Object} record - The raw backend sub contracting GRN object
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generateSubContractingGrnPDF = (record) => {
    if (!record || typeof record !== "object") {
        throw new Error("Invalid sub contracting GRN object");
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
    const branch = record?.branch || {};
    const department = record?.department || {};
    const vendor = record?.vendor || {};
    const vendorLocation = record?.vendorLocation || {};
    const serviceName = record?.serviceName || {};
    const sacCode = record?.sacCode || {};

    // ---------- Items ----------
    const items = Array.isArray(record?.details) ? record.details : [];

    // ---------- Tax Details ----------
    const taxDetails = Array.isArray(record?.taxDetails)
        ? record.taxDetails
        : [];

    // ---------- Attachments ----------
    const attachments = Array.isArray(record?.attachments)
        ? record.attachments
        : [];

    // ---------- Calculate totals ----------
    const totalReceivedQty = items.reduce(
        (sum, item) => sum + (Number(item?.receivedQty) || 0),
        0
    );
    const totalAcceptedQty = items.reduce(
        (sum, item) => sum + (Number(item?.acceptedQty) || 0),
        0
    );
    const totalRejectedQty = items.reduce(
        (sum, item) => sum + (Number(item?.rejectedQty) || 0),
        0
    );
    const totalAmount = items.reduce(
        (sum, item) => sum + (Number(item?.amount) || 0),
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
    doc.text("SUB CONTRACTING GRN", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Sub Contracting Goods Receipt Note", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`GRN No: ${record.docId || "-"}`), RIGHT, 11, {
        align: "right",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(record.docDate)}`), RIGHT, 17, {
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
       GRN & VENDOR INFO — 3-column grid
       ========================================================= */
    drawSectionTitle("GRN & Vendor Information");

    const infoRows = [
        [
            { label: "GRN No", value: record.docId },
            { label: "GRN Date", value: formatDate(record.docDate) },
            { label: "GRN Clear Time", value: record.grnClearTime },
        ],
        [
            { label: "Gate Pass No", value: record.gatePassNo },
            { label: "Schedule No", value: record.scheduleNo },
            { label: "Contract No", value: record.contractNo },
        ],
        [
            { label: "Belongs To", value: record.belongsTo },
            { label: "Department", value: department.departmentName || department.departmentCode },
            { label: "Financial Year", value: record.financialYear },
        ],
        [
            { label: "Vendor Name", value: vendor.customerName },
            { label: "Vendor Code", value: vendor.customerCode },
            { label: "Vendor Location", value: vendorLocation.locationName },
        ],
        [
            { label: "Vendor Address", value: vendor.address },
            { label: "GST No", value: vendor.gstNo },
            { label: "GST State", value: vendor.gstState || record.gstState },
        ],
        [
            { label: "GST Type", value: record.gstType },
            { label: "IGST Applicable", value: record.isIGSTAppl ? "Yes" : "No" },
            { label: "Reverse Charge", value: record.revsChrg ? "Yes" : "No" },
        ],
        [
            { label: "Service Name", value: serviceName.serviceName },
            { label: "Service Description", value: serviceName.serviceDescription },
            { label: "SAC / HSN Code", value: sacCode.hsn },
        ],
        [
            { label: "Supplier DC No", value: record.supplierDcNo },
            { label: "Supplier DC Date", value: formatDate(record.supplierDcDate) },
            { label: "Tax Type", value: record.taxType },
        ],
        [
            { label: "Tax Percentage", value: `${Number(record.taxPercentage || 0).toFixed(2)}%` },
            { label: "Schedule Start Date", value: formatDate(record.schStartDate) },
            { label: "Schedule End Date", value: formatDate(record.schEndDate) },
        ],
        [
            { label: "Rework", value: record.rework },
            { label: "Basic Amount", value: formatCurrency(record.basicAmount) },
            { label: "Total Tax", value: formatCurrency(record.totalTax) },
        ],
        [
            { label: "Total Amount", value: formatCurrency(record.totalAmount) },
            { label: "Created By", value: record.createdBy },
            { label: "Updated By", value: record.updatedBy },
        ],
        [
            { label: "Status", value: record.active ? "Active" : "Inactive" },
            { label: "Cancel", value: record.cancel ? "Yes" : "No" },
            { label: "Cancel Remarks", value: record.cancelRemarks },
        ],
        [
            { label: "Remarks", value: record.remarks },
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
            ? items.map((item, idx) => {
                const incoming = item?.incomingItem || {};
                const unit =
                    incoming?.unit?.unitId ||
                    item?.primaryUnit?.unitId ||
                    "-";
                const locationName = item?.location?.locationName || "-";

                return [
                    idx + 1,
                    safe(incoming.itemCode),
                    safe(incoming.itemDescription),
                    safe(unit),
                    safe(locationName),
                    safe(item.jobOrderNo),
                    formatCurrency(item.jobOrderQty),
                    formatCurrency(item.gatePassQty),
                    formatCurrency(item.receivedQty),
                    formatCurrency(item.acceptedQty),
                    formatCurrency(item.rejectedQty),
                    formatCurrency(item.joRate),
                    formatCurrency(item.amount),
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

    // Add totals row
    if (items.length > 0) {
        detailRows.push([
            "",
            "TOTAL",
            "",
            "",
            "",
            "",
            "",
            "",
            formatCurrency(totalReceivedQty),
            formatCurrency(totalAcceptedQty),
            formatCurrency(totalRejectedQty),
            "",
            formatCurrency(totalAmount),
        ]);
    }

    autoTable(doc, {
        startY: y,
        head: [
            [
                "#",
                "Item Code",
                "Description",
                "Unit",
                "Location",
                "JO No",
                "JO Qty",
                "Gate Pass Qty",
                "Received",
                "Accepted",
                "Rejected",
                "Rate",
                "Amount",
            ],
        ],
        body: detailRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W,
        styles: {
            fontSize: 6,
            cellPadding: { top: 1.4, bottom: 1.4, left: 1.1, right: 1.1 },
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
            1: { cellWidth: 16 },
            2: { cellWidth: 24 },
            3: { halign: "center", cellWidth: 9 },
            4: { cellWidth: 14 },
            5: { cellWidth: 18 },
            6: { halign: "right", cellWidth: 11 },
            7: { halign: "right", cellWidth: 13 },
            8: { halign: "right", cellWidth: 12 },
            9: { halign: "right", cellWidth: 12 },
            10: { halign: "right", cellWidth: 12 },
            11: { halign: "right", cellWidth: 12 },
            12: { halign: "right", cellWidth: 15 },
        },
        didParseCell: (data) => {
            if (
                data.row.index === detailRows.length - 1 &&
                items.length > 0
            ) {
                data.cell.styles.fontStyle = "bold";
                data.cell.styles.fillColor = [229, 231, 235];
            }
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
            formatCurrency(t.taxAmount),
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
            { label: "Basic Amount", value: formatCurrency(record.basicAmount) },
            { label: "Total Tax", value: formatCurrency(record.totalTax) },
            { label: "Total Amount", value: formatCurrency(record.totalAmount) },
        ],
        [
            { label: "Total Received Qty", value: formatCurrency(totalReceivedQty) },
            { label: "Total Accepted Qty", value: formatCurrency(totalAcceptedQty) },
            { label: "Total Rejected Qty", value: formatCurrency(totalRejectedQty) },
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
    if (record.remarks) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        doc.text("Remarks:", MARGIN, y);
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(
            safe(record.remarks),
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
            safe(a.name || a.fileName),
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
            `Sub Contracting GRN — ${safe(record.docId || record.id)}`,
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
    const fileName = `${(record.docId || `GRN_${record.id}` || "SubContractingGRN")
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

export default generateSubContractingGrnPDF;