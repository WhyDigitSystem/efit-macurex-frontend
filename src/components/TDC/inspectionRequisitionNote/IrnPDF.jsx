import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Inspection Requisition Note (IRN).
 * Matches the visual style of all other PDFs in this app.
 *
 * Accepts EITHER:
 *   - raw record           : { id, requestedBy, branch, ... }
 *   - wrapped envelope     : { paramObjectsMap: { inspectionRequisitionNoteList: [ ... ] } }
 *   - single-element array : [ { id, requestedBy, ... } ]
 *
 * @param {Object|Array} input
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generateIrnPDF = (input) => {
    if (!input) {
        throw new Error("Invalid inspection requisition note payload");
    }

    // ---------- Defensive unwrap ----------
    const record =
        input?.paramObjectsMap?.inspectionRequisitionNoteList?.[0] ||
        input?.paramObjectsMap?.inspectionRequisitionNoteList ||
        input?.data?.paramObjectsMap?.inspectionRequisitionNoteList?.[0] ||
        input?.data?.paramObjectsMap?.inspectionRequisitionNoteList ||
        (Array.isArray(input) ? input[0] : null) ||
        input;

    if (!record || typeof record !== "object") {
        throw new Error("Inspection requisition note not found in payload");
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

    const getEmployeeName = (obj) =>
        (obj && typeof obj === "object"
            ? obj.employeeName || obj.employeeId
            : obj) || "-";

    const getEmployeeEmail = (obj) =>
        (obj && typeof obj === "object" ? obj.email : null) || "-";

    // ---------- Extract nested data ----------
    const branch = record?.branch || {};

    let y = MARGIN;

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("INSPECTION REQUISITION NOTE", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Inspection Requisition Note (IRN) Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`IRN No: ${record.id || "-"}`), RIGHT, 11, {
        align: "right",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(record.date)}`), RIGHT, 17, {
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
       SECTION 1 — IRN BASICS
       ========================================================= */
    drawSectionTitle("IRN Basics");

    renderInfoGrid([
        [
            { label: "IRN No", value: record.id },
            { label: "Date", value: formatDate(record.date) },
            { label: "Requested By", value: record.requestedBy },
        ],
        [
            {
                label: "Branch",
                value:
                    `${branch.branchCode || ""}${branch.branchName ? ` - ${branch.branchName}` : ""
                        }`.trim() || "-",
            },
            { label: "Product Category", value: record.productCategory },
            { label: "Financial Year", value: record.financialYear },
        ],
        [
            { label: "Product", value: record.product },
            { label: "Customer", value: record.customer },
            { label: "Supplier", value: record.supplier },
        ],
    ]);

    /* =========================================================
       SECTION 2 — PART DETAILS
       ========================================================= */
    drawSectionTitle("Part Details");

    renderInfoGrid([
        [
            { label: "Part Name", value: record.partName },
            { label: "Part Number", value: record.partNumber },
            { label: "Sample Quantity", value: formatCurrency(record.sampleQuantity) },
        ],
        [
            { label: "Samples Submitted To", value: record.samplesSubmittedTo },
            { label: "Reason For Inspection Request", value: record.reasonForInspectionRequest },
            { label: "Request Comments", value: record.requestComments },
        ],
    ]);

    /* =========================================================
       SECTION 3 — APPROVAL WORKFLOW
       ========================================================= */
    drawSectionTitle("Approval Workflow");

    renderInfoGrid([
        [
            { label: "Purchase Manager", value: getEmployeeName(record.purchaseManager) },
            { label: "Purchase Manager Date", value: formatDate(record.purchaseManagerDate) },
            { label: "Purchase Manager Email", value: getEmployeeEmail(record.purchaseManager) },
        ],
        [
            { label: "TDC Manager", value: getEmployeeName(record.tdcManager) },
            { label: "TDC Manager Date", value: formatDate(record.tdcManagerDate) },
            { label: "TDC Manager Email", value: getEmployeeEmail(record.tdcManager) },
        ],
        [
            { label: "Quality Manager", value: getEmployeeName(record.qualityManager) },
            { label: "Quality Manager Date", value: formatDate(record.qualityManagerDate) },
            { label: "Quality Manager Email", value: getEmployeeEmail(record.qualityManager) },
        ],
        [
            { label: "Production Manager", value: getEmployeeName(record.productionManager) },
            { label: "Production Manager Date", value: formatDate(record.productionManagerDate) },
            { label: "Production Manager Email", value: getEmployeeEmail(record.productionManager) },
        ],
        [
            { label: "Approval Requested By", value: getEmployeeName(record.approvalRequestedBy) },
            { label: "Approved By", value: getEmployeeName(record.approvedBy) },
            { label: "Approved By Email", value: getEmployeeEmail(record.approvedBy) },
        ],
        [
            { label: "Active Status", value: record.active ? "Active" : "Inactive" },
            { label: "Created By", value: record.createdBy },
            { label: "Updated By", value: record.updatedBy },
        ],
        [
            { label: "Cancel", value: record.cancel ? "Yes" : "No" },
            { label: "Cancel Remarks", value: record.cancelRemarks },
            { label: "Screen Code", value: record.screenCode },
        ],
    ]);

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
        `Requested By: ${safe(getEmployeeName(record.approvalRequestedBy))}`,
        MARGIN + SIGN_W / 2,
        sigY + 5,
        { align: "center" }
    );
    doc.text(
        `Approved By: ${safe(getEmployeeName(record.approvedBy))}`,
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
            `Inspection Requisition Note — ${safe(record.id)}`,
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
    const fileName = `${(record.id ? `IRN_${record.id}` : "InspectionRequisitionNote")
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

export default generateIrnPDF;