// generateMachineToolRectificationPDF.js
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const generateMachineToolRectificationPDF = ({ company, rectification }) => {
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

    const formatDateTime = (dt) => {
        if (!dt) return "-";
        try {
            const date = new Date(dt);
            if (isNaN(date.getTime())) return safe(dt);
            return date.toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {
            return safe(dt);
        }
    };

    let y = MARGIN;

    // Extract header for brevity
    const h = rectification.header || {};

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("MACHINE / TOOL RECTIFICATION", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(company?.name || "Machine Tool Rectification Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`Doc ID: ${rectification.docId || `MTR-${rectification.id}`}`), RIGHT, 11, {
        align: "right",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(h.date || rectification.date)}`), RIGHT, 17, {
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
       RECTIFICATION INFORMATION — 3-column grid
       ========================================================= */
    drawSectionTitle("Rectification Information");

    const infoRows = [
        [
            { label: "Plant / Branch", value: h.plant },
            { label: "Department", value: h.department },
            { label: "Machine / Tool No", value: h.machineToolNo },
        ],
        [
            { label: "Breakdown No", value: h.breakdownNo },
            { label: "Breakdown Date", value: formatDate(h.breakdownDate) },
            { label: "Maintenance Type", value: h.maintenanceType },
        ],
        [
            { label: "Time", value: h.time },
            { label: "Rectification Time", value: formatDateTime(h.rectificationTime) },
            { label: "Time Taken", value: h.timeTakenForRectification },
        ],
        [
            { label: "Attended By", value: h.attendBy },
            { label: "Carried Out By", value: h.carriedOutBy },
            { label: "Location", value: h.location },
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
       PROBLEM & RECTIFICATION DETAILS (Full width text blocks)
       ========================================================= */
    drawSectionTitle("Problem & Rectification Details");

    const textBlocks = [
        { label: "Description", value: h.description },
        { label: "Nature of Problem", value: h.natureOfProblem },
        { label: "Cause", value: h.cause },
        { label: "Action Taken", value: h.actionTaken },
        { label: "Spares Used", value: h.sparesUsed },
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

        // Draw Label background
        doc.setFillColor(...LIGHT_BG);
        doc.rect(MARGIN, y, CONTENT_W, LABEL_H + CELL_PAD_TOP, "F");

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(...MUTED);
        doc.text(safe(block.label).toUpperCase(), MARGIN + CELL_PAD_X, y + CELL_PAD_TOP + 2.3);

        y += LABEL_H + CELL_PAD_TOP;

        // Draw Value area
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
       SIGNATURE & REMARKS
       ========================================================= */
    if (y > pageHeight - 40) {
        doc.addPage();
        y = MARGIN;
    }

    // Remarks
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

        y += remarksH + 6;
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

    doc.text("Approved By", MARGIN + SIGN_W + 20 + SIGN_W / 2, sigY + 5, {
        align: "center",
    });
    if (h.approvedBy) {
        doc.text(h.approvedBy, MARGIN + SIGN_W + 20 + SIGN_W / 2, sigY + 9, {
            align: "center",
        });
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
            `Rectification — ${safe(rectification.docId || `MTR-${rectification.id}`)}`,
            pageWidth / 2,
            pageHeight - 7,
            { align: "center" },
        );
        doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
            align: "right",
        });
    }

    const safeName = (rectification.docId || `MTR-${rectification.id}`)
        .replace(/[^a-zA-Z0-9-_]/g, "_")
        .replace(/_+/g, "_");

    const blob = doc.output("blob");
    const blobUrl = URL.createObjectURL(blob);

    return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateMachineToolRectificationPDF;