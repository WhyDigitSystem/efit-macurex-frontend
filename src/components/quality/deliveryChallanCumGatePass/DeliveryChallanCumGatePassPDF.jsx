// generateDeliveryChallanCumGatePassPDF.js
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const generateDeliveryChallanCumGatePassPDF = ({
    company,
    challan,
}) => {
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
    const h = challan.header || {};
    const docId = challan.docId || h.docId || "-";

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("DELIVERY CHALLAN CUM GATE PASS", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(company?.name || "Delivery Challan Document", MARGIN, 18);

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
       CHALLAN INFORMATION — 3-column grid
       ========================================================= */
    drawSectionTitle("Challan Information");

    const infoRows = [
        [
            { label: "Doc ID", value: docId },
            { label: "Doc Date", value: formatDate(h.docDate) },
            { label: "Plant / Branch", value: h.plant },
        ],
        [
            { label: "Department", value: h.department },
            { label: "Belongs To", value: h.belongsTo },
            { label: "Type", value: h.type },
        ],
        [
            { label: "Party / Customer", value: h.partyName },
            { label: "Party Address", value: h.partyAddress },
            { label: "GST No", value: h.gstNo },
        ],
        [
            { label: "From Location", value: h.fromLocation },
            { label: "Mode of Transport", value: h.modeOfTransport },
            { label: "Vehicle No", value: h.vehicleNo },
        ],
        [
            { label: "Work Order No", value: h.workOrderNo },
            { label: "Prepared By", value: h.preparedBy },
            { label: "Financial Year", value: h.financialYear },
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
       ITEMS DETAILS TABLE
       ========================================================= */
    drawSectionTitle("Item Details");

    const details = challan.details || [];
    const detailRows =
        Array.isArray(details) && details.length > 0
            ? details.map((d, idx) => {
                return [
                    idx + 1,
                    safe(d.item?.itemCode),
                    safe(d.item?.itemDescription),
                    safe(d.hsnSacCode?.hsn),
                    safe(d.unit?.unitId || d.unit?.unitDescription),
                    Number(d.stock) || 0,
                    Number(d.qty) || 0,
                    formatCurrency(d.rate),
                    formatCurrency(d.amount),
                    formatDate(d.dueDate),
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
                "HSN/SAC",
                "Unit",
                "Stock",
                "Qty",
                "Rate",
                "Amount",
                "Due Date",
            ],
        ],
        body: detailRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W,
        styles: {
            fontSize: 7.5,
            cellPadding: { top: 1.5, bottom: 1.5, left: 1.5, right: 1.5 },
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
            0: { halign: "center", cellWidth: 8 },
            1: { cellWidth: 20 },
            2: { cellWidth: 44 },
            3: { cellWidth: 16 },
            4: { halign: "center", cellWidth: 14 },
            5: { halign: "right", cellWidth: 16 },
            6: { halign: "right", cellWidth: 14 },
            7: { halign: "right", cellWidth: 18 },
            8: { halign: "right", cellWidth: 20 },
            9: { halign: "center", cellWidth: 18 },
        },
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       TOTAL SUMMARY BAR
       ========================================================= */
    if (y + 14 > pageHeight - 20) {
        doc.addPage();
        y = MARGIN;
    }

    const totalAmount = details.reduce(
        (a, c) => a + (Number(c.amount) || 0),
        0,
    );
    const totalQty = details.reduce((a, c) => a + (Number(c.qty) || 0), 0);

    const boxW = 100;
    const boxX = RIGHT - boxW;

    // Total Qty line
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("Total Quantity", boxX + 3, y + 4);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK);
    doc.text(`${totalQty}`, RIGHT - 3, y + 4, { align: "right" });
    y += 6;

    // Grand total bar
    doc.setFillColor(...PRIMARY);
    doc.rect(boxX, y, boxW, 9, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...WHITE);
    doc.text("TOTAL AMOUNT", boxX + 3, y + 5.8);
    doc.setFontSize(10);
    doc.text(`Rs. ${formatCurrency(totalAmount)}`, RIGHT - 3, y + 5.8, {
        align: "right",
    });

    y += 14;

    /* =========================================================
       REMARKS
       ========================================================= */
    if (h.remarks && h.remarks !== "-") {
        drawSectionTitle("Remarks");

        const remarksLines = doc.splitTextToSize(
            safe(h.remarks),
            CONTENT_W - CELL_PAD_X * 2,
        );

        const remarksH = Math.max(
            CELL_PAD_TOP + remarksLines.length * VALUE_H + CELL_PAD_BOTTOM,
            8,
        );

        if (y + remarksH > pageHeight - 20) {
            doc.addPage();
            y = MARGIN;
        }

        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.1);
        doc.rect(MARGIN, y, CONTENT_W, remarksH);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        let vy = y + CELL_PAD_TOP + 2.5;
        remarksLines.forEach((line) => {
            doc.text(String(line), MARGIN + CELL_PAD_X, vy);
            vy += VALUE_H;
        });

        y += remarksH + 4;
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
    if (h.preparedBy) {
        doc.text(h.preparedBy, MARGIN + SIGN_W / 2, sigY + 9, {
            align: "center",
        });
    }

    doc.text(
        "Authorised Signatory",
        MARGIN + SIGN_W + 20 + SIGN_W / 2,
        sigY + 5,
        { align: "center" },
    );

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
            `Delivery Challan Cum Gate Pass — ${safe(docId)}`,
            pageWidth / 2,
            pageHeight - 7,
            { align: "center" },
        );
        doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
            align: "right",
        });
    }

    const safeName = (docId || "Delivery_Challan_Cum_Gate_Pass")
        .replace(/[^a-zA-Z0-9-_]/g, "_")
        .replace(/_+/g, "_");

    const blob = doc.output("blob");
    const blobUrl = URL.createObjectURL(blob);

    return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateDeliveryChallanCumGatePassPDF;