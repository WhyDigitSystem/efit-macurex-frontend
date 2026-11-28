import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Engineering Change Record (ECR).
 * Matches the visual style of all other PDFs in this app.
 *
 * Accepts EITHER:
 *   - raw record           : { id, docId, branch, ... }
 *   - wrapped envelope     : { paramObjectsMap: { engineeringChangeRecordVO: [ ... ] } }
 *   - single-element array : [ { id, docId, ... } ]
 *
 * @param {Object|Array} input
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generateEcrPDF = (input) => {
    if (!input) {
        throw new Error("Invalid engineering change record payload");
    }

    // ---------- Defensive unwrap ----------
    const record =
        input?.paramObjectsMap?.engineeringChangeRecordVO?.[0] ||
        input?.paramObjectsMap?.engineeringChangeRecordVO ||
        input?.data?.paramObjectsMap?.engineeringChangeRecordVO?.[0] ||
        input?.data?.paramObjectsMap?.engineeringChangeRecordVO ||
        (Array.isArray(input) ? input[0] : null) ||
        input;

    if (!record || typeof record !== "object" || !record.docId) {
        throw new Error("Engineering change record not found in payload");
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

    const formatFileSize = (bytes) => {
        if (!bytes) return "-";
        const b = Number(bytes);
        if (b < 1024) return `${b} B`;
        if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
        return `${(b / (1024 * 1024)).toFixed(1)} MB`;
    };

    // ---------- Extract nested data ----------
    const branch = record?.branch || {};
    const requestedBy = record?.requestedBy || {};
    const approvedBy = record?.approvedBy || {};

    // ---------- Attachments ----------
    const attachments = Array.isArray(
        record?.engineeringChangeRecordAttachmentDTO
    )
        ? record.engineeringChangeRecordAttachmentDTO
        : [];

    let y = MARGIN;

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("ENGINEERING CHANGE RECORD", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Engineering Change Record (ECR) Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`ECR No: ${record.docId}`), RIGHT, 11, { align: "right" });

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

    const COL_W = CONTENT_W / 3;
    const CELL_PAD_X = 1.5;
    const CELL_PAD_TOP = 1.5;
    const CELL_PAD_BOTTOM = 0;
    const LABEL_H = 3;
    const LABEL_TO_VALUE_GAP = 3.5;
    const VALUE_H = 3.6;
    const MIN_ROW_H = 6;

    /* =========================================================
       REUSABLE 3-COLUMN INFO GRID RENDERER
       ========================================================= */
    const renderInfoGrid = (rows) => {
        rows.forEach((row) => {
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
    };

    /* =========================================================
       SECTION 1 — ECR & REQUESTER INFORMATION
       ========================================================= */
    drawSectionTitle("ECR & Requester Information");

    renderInfoGrid([
        [
            { label: "ECR No", value: record.docId },
            { label: "ECR Date", value: formatDate(record.docDate) },
            { label: "From Department", value: record.fromDepartment },
        ],
        [
            {
                label: "Branch",
                value:
                    `${branch.branchCode || ""}${branch.branchName ? ` - ${branch.branchName}` : ""
                        }`.trim() || "-",
            },
            { label: "Customer Name", value: record.customerName },
            { label: "Customer Product No", value: record.customerProductNo },
        ],
        [
            { label: "Company Product No", value: record.companyProductNo },
            { label: "Part No", value: record.partNo },
            { label: "Part Description", value: record.partDescription },
        ],
        [
            { label: "Product Description", value: record.productDescription },
            { label: "Reason For Change", value: record.reasonForChange },
            { label: "Customer Approval", value: record.customerApproval },
        ],
    ]);

    /* =========================================================
       SECTION 2 — REQUESTER & APPROVAL DETAILS
       ========================================================= */
    drawSectionTitle("Requester & Approval Details");

    renderInfoGrid([
        [
            { label: "Requested By", value: requestedBy.employeeName },
            { label: "Employee Code", value: requestedBy.employeeCode },
            { label: "Email", value: requestedBy.email },
        ],
        [
            { label: "Approved By", value: approvedBy.employeeName },
            { label: "Approver Code", value: approvedBy.employeeCode },
            { label: "Approver Email", value: approvedBy.email },
        ],
        [
            { label: "Approved", value: record.approved },
            { label: "Accepted", value: record.accepted },
            { label: "Rejected", value: record.rejected },
        ],
        [
            { label: "Active Status", value: record.active },
            { label: "Created By", value: record.createdBy },
            { label: "Cancel Remarks", value: record.cancelRemarks },
        ],
    ]);

    /* =========================================================
       SECTION 3 — CHANGE DETAILS
       ========================================================= */
    drawSectionTitle("Change Details");

    renderInfoGrid([
        [
            {
                label: "Engineering Drawing Change",
                value: record.engineeringDrawingChange,
            },
            { label: "BOM Change", value: record.bomChange },
            {
                label: "Drawing Which Required Change",
                value: record.drawingWhichRequiredChange,
            },
        ],
        [
            {
                label: "Document Which Required Change",
                value: record.documentWhichRequiredChange,
            },
        ],
    ]);

    /* =========================================================
       SECTION 4 — ATTACHMENTS
       ========================================================= */
    if (attachments.length > 0) {
        if (y > pageHeight - 40) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Attachments");

        autoTable(doc, {
            startY: y,
            head: [["#", "File Name", "Size", "Type", "Uploaded On"]],
            body: attachments.map((a, idx) => [
                idx + 1,
                safe(a.name || a.fileName),
                formatFileSize(a.fileSize),
                safe(a.contentType),
                formatDate(a.uploadOn),
            ]),
            theme: "grid",
            margin: { left: MARGIN, right: MARGIN },
            tableWidth: CONTENT_W,
            styles: {
                fontSize: 8,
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
                fontSize: 8,
                halign: "center",
            },
            bodyStyles: { fontSize: 8 },
            alternateRowStyles: { fillColor: [249, 250, 251] },
            columnStyles: {
                0: { halign: "center", cellWidth: 12 },
                1: { cellWidth: 66 },
                2: { halign: "center", cellWidth: 24 },
                3: { halign: "center", cellWidth: 38 },
                4: { halign: "center", cellWidth: 34 },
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
    doc.text(
        `Requested By: ${safe(requestedBy.employeeName)}`,
        MARGIN + SIGN_W / 2,
        sigY + 5,
        { align: "center" }
    );
    doc.text(
        `Approved By: ${safe(approvedBy.employeeName)}`,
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
            `Engineering Change Record — ${safe(record.docId)}`,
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
    const fileName = `${(record.docId || "EngineeringChangeRecord")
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

export default generateEcrPDF;