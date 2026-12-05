// generateInwardInspectionPDF.js
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const generateInwardInspectionPDF = ({ company, inspection }) => {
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

    let y = MARGIN;

    // Extract header for brevity
    const h = inspection.header || {};
    const docId = inspection.docId || h.docId || "-";

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("INWARD INSPECTION", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(company?.name || "Inward Inspection Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`Doc ID: ${docId}`), RIGHT, 11, {
        align: "right",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(h.docDate)}`), RIGHT, 17, {
        align: "right",
    });
    doc.text(safe(`Branch: ${h.plant}`), RIGHT, 22, {
        align: "right",
    });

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
       INSPECTION INFORMATION — 3-column grid
       ========================================================= */
    drawSectionTitle("Inspection Information");

    const infoRows = [
        [
            { label: "Doc ID", value: docId },
            { label: "Doc Date", value: formatDate(h.docDate) },
            { label: "Inward Type", value: h.inwardType },
        ],
        [
            { label: "Plant / Branch", value: h.plant },
            { label: "MRIN / GRN No", value: h.mrinGrnNo },
            { label: "MRIN / GRN Date", value: formatDate(h.mrinGrnDate) },
        ],
        [
            { label: "Time of Inspection", value: h.timeOfInspection },
            { label: "GRN Time", value: h.grnTime },
            { label: "ISO Expiry Date", value: formatDate(h.isoExpiaryDate) },
        ],
        [
            { label: "PO / PC / JO No", value: h.poPcJoNo },
            { label: "PPAP Sample", value: h.ppapSample },
            { label: "Schedule No", value: h.scheduleNo },
        ],
        [
            { label: "Supplier Invoice No", value: h.supInvNo },
            { label: "Supplier Invoice Date", value: formatDate(h.supInvDt) },
            { label: "Financial Year", value: h.financialYear },
        ],
        [
            { label: "Checked By", value: h.checkedBy },
            { label: "Approved By", value: h.approvedBy },
            { label: "Result", value: h.result },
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
                COL_W - CELL_PAD_X * 2,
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
                COL_W - CELL_PAD_X * 2,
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
       SUPPLIER INFORMATION — 3-column grid
       ========================================================= */
    drawSectionTitle("Supplier Information");

    const supplierRows = [
        [
            { label: "Supplier Name", value: h.supplierName },
            { label: "Supplier Code", value: h.supplierCode },
            { label: "GST No", value: h.gstNo },
        ],
        [
            { label: "Address", value: h.address },
            { label: "GST Approval", value: h.gstApproval },
            { label: "GST State", value: h.gstState },
        ],
    ];

    supplierRows.forEach((row) => {
        const cellHeights = row.map((cell) => {
            const valueLines = doc.splitTextToSize(
                safe(cell.value),
                COL_W - CELL_PAD_X * 2,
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
                COL_W - CELL_PAD_X * 2,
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
       INSPECTION DETAILS TABLE
       ========================================================= */
    drawSectionTitle("Inspection Details");

    const details = inspection.details || [];
    const detailRows =
        Array.isArray(details) && details.length > 0
            ? details.map((d, idx) => {
                return [
                    idx + 1,
                    safe(d.item?.itemCode),
                    safe(d.item?.itemDescription),
                    safe(d.drawingNo),
                    Number(d.orderQty) || 0,
                    Number(d.receivedQty) || 0,
                    Number(d.acceptQty) || 0,
                    Number(d.reworkQty) || 0,
                    Number(d.rejectQty) || 0,
                    formatCurrency(d.rate),
                    formatCurrency(d.amount),
                ];
            })
            : [["-", "-", "No items", "-", "-", "-", "-", "-", "-", "-", "-"]];

    autoTable(doc, {
        startY: y,
        head: [
            [
                "#",
                "Item Code",
                "Description",
                "Drawing No",
                "Order Qty",
                "Received Qty",
                "Accept Qty",
                "Rework Qty",
                "Reject Qty",
                "Rate",
                "Amount",
            ],
        ],
        body: detailRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W,
        styles: {
            fontSize: 6.5,
            cellPadding: { top: 1.2, bottom: 1.2, left: 1, right: 1 },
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
            fontSize: 6.5,
            halign: "center",
        },
        bodyStyles: { fontSize: 6.5 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        columnStyles: {
            0: { halign: "center", cellWidth: 8 },
            1: { cellWidth: 18 },
            2: { cellWidth: 40 },
            3: { cellWidth: 16 },
            4: { halign: "right", cellWidth: 14 },
            5: { halign: "right", cellWidth: 16 },
            6: { halign: "right", cellWidth: 14 },
            7: { halign: "right", cellWidth: 14 },
            8: { halign: "right", cellWidth: 14 },
            9: { halign: "right", cellWidth: 16 },
            10: { halign: "right", cellWidth: 16 },
        },
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       MEASUREMENTS TABLE (if any)
       ========================================================= */
    const measurements = inspection.measurements || [];
    if (Array.isArray(measurements) && measurements.length > 0) {
        if (y > pageHeight - 60) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Inspection Measurements");

        const measureRows = measurements.map((m, idx) => [
            idx + 1,
            safe(m.parameters),
            safe(m.type),
            safe(m.spec),
            safe(m.accCriteria),
            safe(m.uom),
            safe(m.test1),
            safe(m.test2),
            safe(m.test3),
            safe(m.test4),
            safe(m.test5),
            safe(m.status),
            safe(m.remarks),
        ]);

        autoTable(doc, {
            startY: y,
            head: [
                [
                    "#",
                    "Parameters",
                    "Type",
                    "Spec",
                    "Acc Criteria",
                    "UOM",
                    "Test 1",
                    "Test 2",
                    "Test 3",
                    "Test 4",
                    "Test 5",
                    "Status",
                    "Remarks",
                ],
            ],
            body: measureRows,
            theme: "grid",
            margin: { left: MARGIN, right: MARGIN },
            tableWidth: CONTENT_W,
            styles: {
                fontSize: 6.5,
                cellPadding: { top: 1.2, bottom: 1.2, left: 1, right: 1 },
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
                fontSize: 6.5,
                halign: "center",
            },
            bodyStyles: { fontSize: 6.5 },
            alternateRowStyles: { fillColor: [249, 250, 251] },
            columnStyles: {
                0: { halign: "center", cellWidth: 6 },
                1: { cellWidth: 22 },
                2: { cellWidth: 22 },
                3: { cellWidth: 16 },
                4: { cellWidth: 18 },
                5: { halign: "center", cellWidth: 10 },
                6: { halign: "center", cellWidth: 10 },
                7: { halign: "center", cellWidth: 10 },
                8: { halign: "center", cellWidth: 10 },
                9: { halign: "center", cellWidth: 10 },
                10: { halign: "center", cellWidth: 10 },
                11: { halign: "center", cellWidth: 14 },
                12: { cellWidth: 18 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       REMARKS / NOTES / CONSIDERATIONS
       ========================================================= */
    const textBlocks = [
        { label: "Considerations", value: h.considerations },
        { label: "Disposal Action", value: h.disposalAction },
        { label: "Notes", value: h.notes },
    ];

    textBlocks.forEach((block) => {
        if (!block.value || block.value === "-") return;

        const valueLines = doc.splitTextToSize(
            safe(block.value),
            CONTENT_W - CELL_PAD_X * 2,
        );
        const blockH = Math.max(
            CELL_PAD_TOP + LABEL_H + LABEL_TO_VALUE_GAP + valueLines.length * VALUE_H + CELL_PAD_BOTTOM,
            12
        );

        if (y + blockH > pageHeight - 20) {
            doc.addPage();
            y = MARGIN;
        }

        doc.setFillColor(...LIGHT_BG);
        doc.rect(MARGIN, y, CONTENT_W, LABEL_H + CELL_PAD_TOP, "F");

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(...MUTED);
        doc.text(safe(block.label).toUpperCase(), MARGIN + CELL_PAD_X, y + CELL_PAD_TOP + 2.3);

        y += LABEL_H + CELL_PAD_TOP;

        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.1);
        doc.rect(MARGIN, y, CONTENT_W, blockH - (LABEL_H + CELL_PAD_TOP));

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        let vy = y + LABEL_TO_VALUE_GAP;
        valueLines.forEach((line) => {
            doc.text(String(line), MARGIN + CELL_PAD_X, vy);
            vy += VALUE_H;
        });

        y += blockH - (LABEL_H + CELL_PAD_TOP) + 4;
    });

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

    doc.text("Checked By", MARGIN + SIGN_W / 2, sigY + 5, {
        align: "center",
    });
    if (h.checkedBy) {
        doc.text(h.checkedBy, MARGIN + SIGN_W / 2, sigY + 9, {
            align: "center",
        });
    }

    doc.text(
        "Approved By",
        MARGIN + SIGN_W + 20 + SIGN_W / 2,
        sigY + 5,
        { align: "center" },
    );
    if (h.approvedBy) {
        doc.text(
            h.approvedBy,
            MARGIN + SIGN_W + 20 + SIGN_W / 2,
            sigY + 9,
            { align: "center" },
        );
    }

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
            `Inward Inspection — ${safe(docId)}`,
            pageWidth / 2,
            pageHeight - 7,
            { align: "center" },
        );
        doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
            align: "right",
        });
    }

    const safeName = (docId || "Inward_Inspection")
        .replace(/[^a-zA-Z0-9-_]/g, "_")
        .replace(/_+/g, "_");

    const blob = doc.output("blob");
    const blobUrl = URL.createObjectURL(blob);

    return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateInwardInspectionPDF;