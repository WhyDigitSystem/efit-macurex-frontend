// ActivitiesCarriedOutPDF.js
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export const generateActivitiesCarriedOutPDF = ({
    company,
    activity,
    details,
    components,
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

    const formatTime = (t) => {
        if (!t) return "-";
        return safe(t);
    };

    let y = MARGIN;

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("ACTIVITIES CARRIED OUT", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(company?.name || "Activities Carried Out Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`Doc ID: ${activity.docId}`), RIGHT, 11, {
        align: "right",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(activity.date)}`), RIGHT, 17, {
        align: "right",
    });
    doc.text(safe(`Branch: ${activity.branchName}`), RIGHT, 22, {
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
       ACTIVITY & MAINTENANCE INFO — 3-column grid
       ========================================================= */
    drawSectionTitle("Activity & Maintenance Information");

    const infoRows = [
        [
            { label: "Plant / Branch", value: activity.branchName },
            { label: "Department", value: activity.department },
            { label: "Doc ID", value: activity.docId },
        ],
        [
            { label: "Doc Date", value: formatDate(activity.date) },
            { label: "Maintenance Type", value: activity.maintenanceType },
            { label: "Financial Year", value: activity.financialYear },
        ],
        [
            { label: "Machine / Tool", value: activity.machineTool },
            { label: "Machine Tool Inst No", value: activity.machineToolInstNo },
            { label: "PM Check List No", value: activity.pmCheckListNo },
        ],
        [
            { label: "From Location", value: activity.fromLocation },
            { label: "Checked By", value: activity.checkedBy },
            { label: "Created By", value: activity.createdBy },
        ],
        [
            { label: "Status", value: activity.status },
            { label: "Active", value: activity.active },
            { label: "Cancel Remarks", value: activity.cancelRemarks },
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
       ACTIVITIES DETAILS TABLE
       ========================================================= */
    drawSectionTitle("Activities Details");

    const detailRows =
        Array.isArray(details) && details.length > 0
            ? details.map((d, idx) => {
                return [
                    idx + 1,
                    safe(d.item?.itemCode),
                    safe(d.item?.itemDescription),
                    safe(d.scheduledActivity),
                    formatTime(d.fromTime),
                    formatTime(d.toTime),
                    safe(d.checkingPoints),
                    safe(d.parameter),
                    safe(d.activitiesCarriedOut),
                    safe(d.status),
                    safe(d.frequency),
                    formatDate(d.nextScheduleDate),
                    Number(d.noOfHrs) || 0,
                ];
            })
            : [["-", "-", "No activities", "-", "-", "-", "-", "-", "-", "-", "-", "-", "-"]];

    autoTable(doc, {
        startY: y,
        head: [
            [
                "#",
                "Item Code",
                "Description",
                "Scheduled",
                "From",
                "To",
                "Check Pt",
                "Parameter",
                "Carried Out",
                "Status",
                "Freq",
                "Next Sched",
                "Hrs",
            ],
        ],
        body: detailRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W, // Force table to fit within content width
        styles: {
            fontSize: 6,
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
            fontSize: 6,
            halign: "center",
        },
        bodyStyles: { fontSize: 6 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        // Adjusted cellWidths so they total exactly 186mm (A4 width 210 - 24 margins)
        columnStyles: {
            0: { halign: "center", cellWidth: 6 },
            1: { cellWidth: 16 },
            2: { cellWidth: 32 },
            3: { cellWidth: 14 },
            4: { halign: "center", cellWidth: 10 },
            5: { halign: "center", cellWidth: 10 },
            6: { cellWidth: 14 },
            7: { cellWidth: 14 },
            8: { cellWidth: 16 },
            9: { halign: "center", cellWidth: 12 },
            10: { cellWidth: 10 },
            11: { halign: "center", cellWidth: 16 },
            12: { halign: "right", cellWidth: 8 },
        },
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       COMPONENTS DETAILS TABLE
       ========================================================= */
    if (Array.isArray(components) && components.length > 0) {
        if (y > pageHeight - 60) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Components Details");

        const componentRows = components.map((c, idx) => {
            return [
                idx + 1,
                safe(c.item?.itemCode),
                safe(c.item?.itemDescription),
                safe(c.item?.unit),
                Number(c.reqQty) || 0,
                formatCurrency(c.rate),
                formatCurrency(c.amount),
                safe(c.remarks),
            ];
        });

        autoTable(doc, {
            startY: y,
            head: [["#", "Item Code", "Description", "Unit", "Req Qty", "Rate", "Amount", "Remarks"]],
            body: componentRows,
            theme: "grid",
            margin: { left: MARGIN, right: MARGIN },
            tableWidth: CONTENT_W,
            styles: {
                fontSize: 7.5,
                cellPadding: { top: 1.8, bottom: 1.8, left: 1.5, right: 1.5 },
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
                0: { halign: "center", cellWidth: 10 },
                1: { cellWidth: 24 },
                2: { cellWidth: 50 },
                3: { halign: "center", cellWidth: 14 },
                4: { halign: "right", cellWidth: 16 },
                5: { halign: "right", cellWidth: 20 },
                6: { halign: "right", cellWidth: 24 },
                7: { cellWidth: 28 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       TOTAL SUMMARY BAR
       ========================================================= */
    if (y + 14 > pageHeight - 20) {
        doc.addPage();
        y = MARGIN;
    }

    const totalAmount = (Array.isArray(components) ? components : []).reduce(
        (a, c) => a + (Number(c.amount) || 0),
        0,
    );

    const boxW = 90;
    const boxX = RIGHT - boxW;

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
            `Activities Carried Out — ${safe(activity.docId)}`,
            pageWidth / 2,
            pageHeight - 7,
            { align: "center" },
        );
        doc.text(`Page ${i} of ${pageCount}`, RIGHT, pageHeight - 7, {
            align: "right",
        });
    }

    const safeName = (activity.docId || "Activities_Carried_Out")
        .replace(/[^a-zA-Z0-9-_]/g, "_")
        .replace(/_+/g, "_");

    const blob = doc.output("blob");
    const blobUrl = URL.createObjectURL(blob);

    return { blobUrl, fileName: `${safeName}.pdf` };
};

export default generateActivitiesCarriedOutPDF;