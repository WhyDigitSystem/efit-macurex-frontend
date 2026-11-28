import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Sub Contract Supply Schedule.
 * Matches the Order Acceptance / Purchase Order / Purchase Contract /
 * Purchase Bill / Purchase Return / Direct Purchase / Scrap Material Return /
 * Job Order / Sub Contracting DC style.
 *
 * @param {Object} input - The input object containing the sub contract supply schedule data
 * @returns {Promise<{ blobUrl: string, fileName: string, doc: Object }>}
 */
export const generateSubContractSupplySchedulePDF = async (input) => {
    if (!input  || typeof input  !== "object") {
        throw new Error("Invalid sub contract supply schedule object");
    }

    const record =
        input?.paramObjectsMap?.subContractSupplySchedule?.[0] ||
        input?.paramObjectsMap?.subContractSupplySchedule ||
        input?.data?.paramObjectsMap?.subContractSupplySchedule?.[0] ||
        input?.data?.paramObjectsMap?.subContractSupplySchedule ||
        (Array.isArray(input) ? input[0] : null) ||
        input;

    if (!record?.docId) {
        throw new Error(
            "Sub contract supply schedule record not found in payload"
        );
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
    const branch = record?.branch || {};
    const customer = record?.customer || {};
    const preparedBy = record?.preparedBy || {};
    const authorisedBy = record?.authorisedBy || {};

    // ---------- Items ----------
    const items = Array.isArray(record?.itemDetails)
        ? record.itemDetails
        : [];

    // ---------- Calculate totals ----------
    const totalQty = items.reduce(
        (sum, item) => sum + (Number(item?.qty) || 0),
        0
    );
    const totalAmount = items.reduce(
        (sum, item) =>
            sum + (Number(item?.qty) || 0) * (Number(item?.rate) || 0),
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
    doc.setFontSize(14);
    doc.text("SUB CONTRACT SUPPLY SCHEDULE", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Sub Contract Supply Schedule Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`Doc No: ${record.docId}`), RIGHT, 11, {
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
       SCHEDULE & PARTY INFO — 3-column grid
       ========================================================= */
    drawSectionTitle("Schedule & Party Information");

    const infoRows = [
        [
            { label: "Doc No", value: record.docId },
            { label: "Doc Date", value: formatDate(record.docDate) },
            { label: "Belongs To", value: record.belongsTo },
        ],
        [
            { label: "Schedule Start Date", value: formatDate(record.schStartDate) },
            { label: "Schedule End Date", value: formatDate(record.schEndDate) },
            { label: "Financial Year", value: record.financialYear },
        ],
        [
            { label: "Contract No", value: record.contractNo },
            { label: "Contract Date", value: formatDate(record.contractDate) },
            { label: "Job Order No", value: record.jobOrderNo },
        ],
        [
            { label: "Party Code", value: customer.customerCode },
            { label: "Party Name", value: customer.customerName },
            { label: "Party Address", value: customer.address },
        ],
        [
            { label: "GST No", value: customer.gstNo },
            { label: "GST Type", value: customer.gstType },
            { label: "IGST Applicable", value: customer.igstApplicable ? "Yes" : "No" },
        ],
        [
            { label: "Branch", value: `${branch.branchCode || ""}${branch.branchName ? ` - ${branch.branchName}` : ""}`.trim() || "-" },
            { label: "Prepared By", value: preparedBy.employeeName },
            { label: "Authorised By", value: authorisedBy.employeeName },
        ],
        [
            { label: "Created By", value: record.createdBy },
            { label: "Updated By", value: record.updatedBy },
            { label: "Status", value: record.active },
        ],
        [
            { label: "Remarks", value: record.remarks },
            { label: "Cancel Remarks", value: record.cancelRemarks },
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
                const itemMaster = item?.itemCode || {};
                const unit =
                    itemMaster?.unit?.unitId || item?.unit?.unitId || "-";

                return [
                    idx + 1,
                    safe(itemMaster.itemCode),
                    safe(itemMaster.itemDescription),
                    safe(unit),
                    formatCurrency(item.stock),
                    formatCurrency(item.qty),
                    formatCurrency(item.rate),
                    formatCurrency(
                        (Number(item.qty) || 0) * (Number(item.rate) || 0)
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
                ],
            ];

    autoTable(doc, {
        startY: y,
        head: [
            [
                "#",
                "Item Code",
                "Description",
                "Unit",
                "Stock",
                "Qty",
                "Rate",
                "Amount",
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
            1: { cellWidth: 24 },
            2: { cellWidth: 52 },
            3: { halign: "center", cellWidth: 14 },
            4: { halign: "right", cellWidth: 20 },
            5: { halign: "right", cellWidth: 18 },
            6: { halign: "right", cellWidth: 20 },
            7: { halign: "right", cellWidth: 30 },
        },
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       SCHEDULE PLAN TABLE (per item)
       ========================================================= */
    const hasSchedules = items.some(
        (item) =>
            Array.isArray(item?.scheduleDetails) &&
            item.scheduleDetails.length > 0
    );

    if (hasSchedules) {
        if (y > pageHeight - 70) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Schedule Plan");

        // Build rows: for each item, one row per schedule entry
        const scheduleRows = [];
        let srNo = 1;

        items.forEach((item) => {
            const itemMaster = item?.itemCode || {};
            const schedules = Array.isArray(item?.scheduleDetails)
                ? item.scheduleDetails
                : [];

            if (schedules.length === 0) {
                scheduleRows.push([
                    srNo++,
                    safe(itemMaster.itemCode),
                    safe(itemMaster.itemDescription),
                    "-",
                    "-",
                ]);
            } else {
                schedules.forEach((sch) => {
                    scheduleRows.push([
                        srNo++,
                        safe(itemMaster.itemCode),
                        safe(itemMaster.itemDescription),
                        formatDate(sch.planDate),
                        formatCurrency(sch.scheduleQty),
                    ]);
                });
            }
        });

        autoTable(doc, {
            startY: y,
            head: [
                [
                    "#",
                    "Item Code",
                    "Description",
                    "Plan Date",
                    "Schedule Qty",
                ],
            ],
            body: scheduleRows,
            theme: "grid",
            margin: { left: MARGIN, right: MARGIN },
            tableWidth: CONTENT_W,
            styles: {
                fontSize: 7.5,
                cellPadding: { top: 1.8, bottom: 1.8, left: 1.6, right: 1.6 },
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
                0: { halign: "center", cellWidth: 12 },
                1: { cellWidth: 32 },
                2: { cellWidth: 70 },
                3: { halign: "center", cellWidth: 34 },
                4: { halign: "right", cellWidth: 38 },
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

    drawSectionTitle("Summary");

    const summaryRows = [
        [
            { label: "Total Quantity", value: formatCurrency(totalQty) },
            { label: "Total Amount", value: formatCurrency(totalAmount) },
            { label: "Total Items", value: String(items.length) },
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
            `Sub Contract Supply Schedule — ${safe(record.docId)}`,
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
    const fileName = `${(record.docId || "SubContractSupplySchedule")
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

export default generateSubContractSupplySchedulePDF;