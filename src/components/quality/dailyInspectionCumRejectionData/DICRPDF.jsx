// generateDICRPDF.js
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const generateDICRPDF = ({ company, dicr }) => {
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

    let y = MARGIN;

    // Extract header for brevity
    const h = dicr.header || {};
    const docId = dicr.docId || h.docId || "-";

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("DAILY INSPECTION CUM REJECTION DATA", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(company?.name || "DICR Document", MARGIN, 18);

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
       DICR INFORMATION — 3-column grid
       ========================================================= */
    drawSectionTitle("DICR Information");

    const infoRows = [
        [
            { label: "Doc ID", value: docId },
            { label: "Doc Date", value: formatDate(h.docDate) },
            { label: "Plant / Branch", value: h.plant },
        ],
        [
            { label: "Belongs To", value: h.belongsTo },
            { label: "Financial Year", value: h.financialYear },
            { label: "Prepared By", value: h.preparedBy },
        ],
        [
            { label: "From Location", value: h.fromLocation },
            { label: "To Location", value: h.toLocation },
            { label: "Active", value: h.active },
        ],
        [
            { label: "Rework Location", value: h.reworkLocation },
            { label: "Rejection Location", value: h.rejectionLocation },
            { label: "Scrap Location", value: h.scrapLocation },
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
       INSPECTION & REJECTION DETAILS TABLE
       ========================================================= */
    drawSectionTitle("Inspection & Rejection Details");

    const details = dicr.details || [];
    const detailRows =
        Array.isArray(details) && details.length > 0
            ? details.map((d, idx) => {
                return [
                    idx + 1,
                    safe(d.fgItem?.itemCode),
                    safe(d.fgItem?.itemDescription),
                    Number(d.stock) || 0,
                    Number(d.rate) || 0,
                    Number(d.inspectionQty) || 0,
                    Number(d.acceptedQty) || 0,
                    Number(d.reworkQty) || 0,
                    Number(d.rejectionQty) || 0,
                    Number(d.scrapQty) || 0,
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
                "Stock",
                "Rate",
                "Inspection Qty",
                "Accepted Qty",
                "Rework Qty",
                "Rejection Qty",
                "Scrap Qty",
            ],
        ],
        body: detailRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W,
        styles: {
            fontSize: 7,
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
            fontSize: 7,
            halign: "center",
        },
        bodyStyles: { fontSize: 7 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        columnStyles: {
            0: { halign: "center", cellWidth: 8 },
            1: { cellWidth: 20 },
            2: { cellWidth: 42 },
            3: { halign: "right", cellWidth: 14 },
            4: { halign: "right", cellWidth: 14 },
            5: { halign: "right", cellWidth: 18 },
            6: { halign: "right", cellWidth: 18 },
            7: { halign: "right", cellWidth: 16 },
            8: { halign: "right", cellWidth: 18 },
            9: { halign: "right", cellWidth: 14 },
        },
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       TOTALS SUMMARY
       ========================================================= */
    if (y + 14 > pageHeight - 20) {
        doc.addPage();
        y = MARGIN;
    }

    const totalInspection = details.reduce(
        (a, c) => a + (Number(c.inspectionQty) || 0),
        0,
    );
    const totalAccepted = details.reduce(
        (a, c) => a + (Number(c.acceptedQty) || 0),
        0,
    );
    const totalRework = details.reduce(
        (a, c) => a + (Number(c.reworkQty) || 0),
        0,
    );
    const totalRejection = details.reduce(
        (a, c) => a + (Number(c.rejectionQty) || 0),
        0,
    );
    const totalScrap = details.reduce(
        (a, c) => a + (Number(c.scrapQty) || 0),
        0,
    );

    const boxW = 120;
    const boxX = RIGHT - boxW;

    // Summary rows
    const summaryRows = [
        { label: "Total Inspection Qty", value: totalInspection },
        { label: "Total Accepted Qty", value: totalAccepted },
        { label: "Total Rework Qty", value: totalRework },
        { label: "Total Rejection Qty", value: totalRejection },
        { label: "Total Scrap Qty", value: totalScrap },
    ];

    summaryRows.forEach((row) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(...MUTED);
        doc.text(row.label, boxX + 3, y + 4);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        doc.text(String(row.value), RIGHT - 3, y + 4, { align: "right" });
        y += 5;
    });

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
            `Daily Inspection Cum Rejection Data — ${safe(docId)}`,
            pageWidth / 2,
            pageHeight - 7,
            { align: "center" },
        );
        doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
            align: "right",
        });
    }

    const safeName = (docId || "DICR")
        .replace(/[^a-zA-Z0-9-_]/g, "_")
        .replace(/_+/g, "_");

    const blob = doc.output("blob");
    const blobUrl = URL.createObjectURL(blob);

    return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateDICRPDF;