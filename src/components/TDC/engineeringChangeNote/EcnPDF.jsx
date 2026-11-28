import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Engineering Change Note (ECN).
 * Matches the visual style of all other PDFs in this app.
 *
 * Accepts EITHER:
 *   - raw record            : { id, docId, branch, ... }
 *   - wrapped envelope      : { paramObjectsMap: { engineeringChangeNoteVO: [ ... ] } }
 *   - single-element array  : [ { id, docId, ... } ]
 *
 * @param {Object|Array} input
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generateEcnPDF = (input) => {
    if (!input) {
        throw new Error("Invalid engineering change note payload");
    }

    // ---------- Defensive unwrap ----------
    const record =
        input?.paramObjectsMap?.engineeringChangeNoteVO?.[0] ||
        input?.paramObjectsMap?.engineeringChangeNoteVO ||
        input?.data?.paramObjectsMap?.engineeringChangeNoteVO?.[0] ||
        input?.data?.paramObjectsMap?.engineeringChangeNoteVO ||
        (Array.isArray(input) ? input[0] : null) ||
        input;

    if (!record || typeof record !== "object" || !record.docId) {
        throw new Error("Engineering change note record not found in payload");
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

    // ---------- Sub-tables ----------
    const remarksRows = Array.isArray(record?.remarksResponseDTO)
        ? record.remarksResponseDTO
        : [];
    const changeRequiredRows = Array.isArray(record?.changeRequiredResponseDTO)
        ? record.changeRequiredResponseDTO
        : [];
    const docChangesRows = Array.isArray(record?.documentsChangesResponseDTO)
        ? record.documentsChangesResponseDTO
        : [];
    const documentsRows = Array.isArray(record?.documentsResponseDTO)
        ? record.documentsResponseDTO
        : [];
    const processChangesRows = Array.isArray(record?.processChangesResponseDTO)
        ? record.processChangesResponseDTO
        : [];
    const inspectionRows = Array.isArray(record?.inspectionTestingResponseDTO)
        ? record.inspectionTestingResponseDTO
        : [];

    // ---------- Attachments ----------
    const drawingAttachments = Array.isArray(
        record?.pdfAttachmentDrawingResponseDTO
    )
        ? record.pdfAttachmentDrawingResponseDTO
        : [];
    const bomAttachments = Array.isArray(record?.pdfAttachmentBomResponseDTO)
        ? record.pdfAttachmentBomResponseDTO
        : [];
    const allAttachments = [...drawingAttachments, ...bomAttachments];

    let y = MARGIN;

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("ENGINEERING CHANGE NOTE", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Engineering Change Note (ECN) Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`ECN No: ${record.docId}`), RIGHT, 11, { align: "right" });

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
       SECTION 1 — ECN BASICS
       ========================================================= */
    drawSectionTitle("ECN Basics");

    renderInfoGrid([
        [
            { label: "ECN No", value: record.docId },
            { label: "ECN Date", value: formatDate(record.docDate) },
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
            { label: "Product Name", value: record.productName },
        ],
        [
            { label: "Product No", value: record.productNo },
            { label: "Customer Part No", value: record.customerPartNo },
            { label: "Part No", value: record.partNo },
        ],
        [
            { label: "Part Description", value: record.partDescription },
            { label: "Customer Requirements", value: record.customerRequirements },
            { label: "Value Engineering", value: record.valueEngineering },
        ],
        [
            { label: "Quality Requirements", value: record.qualityRequirements },
            { label: "Purchase Requirements", value: record.purchaseRequirements },
            {
                label: "Others (Please Mention)",
                value: record.inCaseOthersPleaseMentionDetails,
            },
        ],
    ]);

    /* =========================================================
       SECTION 2 — CHANGE IMPACT
       ========================================================= */
    drawSectionTitle("Change Impact");

    renderInfoGrid([
        [
            {
                label: "Does Change Change The Part?",
                value: record.doesChangeChangeThePart,
            },
            { label: "If Yes, Action", value: record.ifYesAction },
            { label: "Part To Be Reworked", value: record.partToBeReworked },
        ],
        [
            { label: "Part To Be Scrapped", value: record.partToBeScrapped },
            { label: "Stores", value: record.stores },
            { label: "Supplier Include PO", value: record.supplierIncludePo },
        ],
        [
            {
                label: "Cost of Stock + WIP",
                value: formatCurrency(record.costOfStockPlusWIP),
            },
            {
                label: "Control Plan Reviewed",
                value: record.controlPlanReviewedAndUpdated,
            },
            {
                label: "Work Instruction / SOP Change",
                value: record.anyChangeInWorkInstructionSOP,
            },
        ],
        [
            {
                label: "Existing Stock Usable",
                value: record.existingStockCanBeUsedTillStockIsExhausted,
            },
            {
                label: "If No, Cost of Obsolescence",
                value: record.ifNoCostOfObselecence,
            },
            {
                label: "BOM Change Required",
                value: record.isThereanyBillOfMaterialChangeRequired,
            },
        ],
        [
            {
                label: "Process Validation Required",
                value: record.processValidationRequired,
            },
            { label: "Validation Detail", value: record.validationDetail },
            {
                label: "Validation Report Attached",
                value: record.validationReportToBeAttached,
            },
        ],
        [
            {
                label: "Expected Completion Date",
                value: formatDate(record.expectedDateOfCompletion),
            },
            { label: "Changes Accepted", value: record.changesAccepted },
            { label: "Changes Rejected", value: record.changesRejected },
        ],
        [
            {
                label: "Changes Involving Cost",
                value: formatCurrency(record.changesInvolvingCost),
            },
            {
                label: "Changes Can Be Implemented By",
                value: record.changesCanBeImplementedBy,
            },
            {
                label: "Confirmation On Impl. By QAD",
                value: record.conformationOnImplementationByQAD,
            },
        ],
    ]);

    /* =========================================================
       SECTION 3 — APPROVALS
       ========================================================= */
    drawSectionTitle("Approvals");

    renderInfoGrid([
        [
            { label: "Customer Approval", value: record.customerApproval },
            { label: "Approval By TDC Mgr", value: record.approvalByTDCMgr },
            { label: "Accepted By QAD Mgr", value: record.acceptedByQADMgr },
        ],
        [
            { label: "Non-Accepted QAD Reason", value: record.nonAcceptedQADReason },
            { label: "Accepted By PUR Mgr", value: record.acceptedByPURMgr },
            {
                label: "Non-Accepted PUR Reason",
                value: record.nonAcceptedPURReason,
            },
        ],
        [
            { label: "Accepted By PROD Mgr", value: record.acceptedbyPRODMgr },
            {
                label: "Non-Accepted PROD Reason",
                value: record.nonAcceptedPRODReason,
            },
            { label: "Accepted By Stores Mgr", value: record.acceptedByStoresMgr },
        ],
        [
            {
                label: "Non-Accepted Store Reason",
                value: record.nonAcceptedStoreReason,
            },
            { label: "Active Status", value: record.activeStatus },
            { label: "Cancel Status", value: record.cancelStatus },
        ],
        [
            { label: "Created By", value: record.createdBy },
            { label: "Updated By", value: record.updatedBy },
            { label: "Cancel Remarks", value: record.cancelRemarks },
        ],
    ]);

    /* =========================================================
       SECTION 4 — REMARKS
       ========================================================= */
    if (remarksRows.length > 0) {
        drawSectionTitle("Remarks");

        autoTable(doc, {
            startY: y,
            head: [["#", "Indicate 1", "Indicate 2"]],
            body: remarksRows.map((r, idx) => [
                idx + 1,
                safe(r.indicate1),
                safe(r.indicate2),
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
                0: { halign: "center", cellWidth: 14 },
                1: { cellWidth: 86 },
                2: { cellWidth: 86 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       SECTION 5 — CHANGE REQUIRED
       ========================================================= */
    if (changeRequiredRows.length > 0) {
        if (y > pageHeight - 60) {
            doc.addPage();
            y = MARGIN;
        }
        drawSectionTitle("Change Required");

        autoTable(doc, {
            startY: y,
            head: [
                [
                    "#",
                    "Fixtures",
                    "Any Changes",
                    "Estimated Cost",
                    "Lead Time",
                ],
            ],
            body: changeRequiredRows.map((r, idx) => [
                idx + 1,
                safe(r.fixtures),
                safe(r.anyChanges),
                formatCurrency(r.estimatedCost),
                formatCurrency(r.leadTime),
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
                1: { cellWidth: 34 },
                2: { cellWidth: 50 },
                3: { halign: "right", cellWidth: 45 },
                4: { halign: "right", cellWidth: 45 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       SECTION 6 — DOCUMENTS CHANGES
       ========================================================= */
    if (docChangesRows.length > 0) {
        if (y > pageHeight - 60) {
            doc.addPage();
            y = MARGIN;
        }
        drawSectionTitle("Documents Changes");

        autoTable(doc, {
            startY: y,
            head: [["#", "SOP No", "Station No", "Completion Date", "Remarks"]],
            body: docChangesRows.map((r, idx) => [
                idx + 1,
                safe(r.sopNo),
                safe(r.stationNo),
                formatDate(r.completionDate),
                safe(r.remarks),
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
                1: { cellWidth: 34 },
                2: { cellWidth: 34 },
                3: { halign: "center", cellWidth: 40 },
                4: { cellWidth: 66 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       SECTION 7 — DOCUMENTS
       ========================================================= */
    if (documentsRows.length > 0) {
        if (y > pageHeight - 60) {
            doc.addPage();
            y = MARGIN;
        }
        drawSectionTitle("Documents");

        autoTable(doc, {
            startY: y,
            head: [["#", "Drawing", "Part No", "Issue", "Remarks"]],
            body: documentsRows.map((r, idx) => [
                idx + 1,
                safe(r.drawing),
                safe(r.partNo),
                safe(r.issue),
                safe(r.remarks),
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
                1: { cellWidth: 40 },
                2: { cellWidth: 40 },
                3: { cellWidth: 30 },
                4: { cellWidth: 64 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       SECTION 8 — PROCESS CHANGES
       ========================================================= */
    if (processChangesRows.length > 0) {
        if (y > pageHeight - 60) {
            doc.addPage();
            y = MARGIN;
        }
        drawSectionTitle("Process Changes");

        autoTable(doc, {
            startY: y,
            head: [
                [
                    "#",
                    "Process Change",
                    "Lay Out",
                    "Actions",
                    "Estimated Cost",
                    "Lead Time",
                ],
            ],
            body: processChangesRows.map((r, idx) => [
                idx + 1,
                safe(r.processChange),
                safe(r.layOut),
                safe(r.actions),
                formatCurrency(r.estimatedCost),
                formatCurrency(r.leadTime),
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
                1: { cellWidth: 40 },
                2: { cellWidth: 30 },
                3: { cellWidth: 40 },
                4: { halign: "right", cellWidth: 32 },
                5: { halign: "right", cellWidth: 32 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       SECTION 9 — INSPECTION / TESTING
       ========================================================= */
    if (inspectionRows.length > 0) {
        if (y > pageHeight - 60) {
            doc.addPage();
            y = MARGIN;
        }
        drawSectionTitle("Inspection / Testing");

        autoTable(doc, {
            startY: y,
            head: [["#", "New Gauge", "Estimated Cost", "Lead Time"]],
            body: inspectionRows.map((r, idx) => [
                idx + 1,
                safe(r.newGauge),
                formatCurrency(r.estimatedCost),
                formatCurrency(r.leadTime),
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
                1: { cellWidth: 90 },
                2: { halign: "right", cellWidth: 42 },
                3: { halign: "right", cellWidth: 42 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       SECTION 10 — ATTACHMENTS
       ========================================================= */
    if (allAttachments.length > 0) {
        if (y > pageHeight - 40) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Attachments");

        autoTable(doc, {
            startY: y,
            head: [["#", "File Name", "Size", "Type"]],
            body: allAttachments.map((a, idx) => [
                idx + 1,
                safe(a.name || a.fileName),
                formatFileSize(a.fileSize),
                safe(a.contentType),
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
    doc.text("Prepared / Requested By", MARGIN + SIGN_W / 2, sigY + 5, {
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
            `Engineering Change Note — ${safe(record.docId)}`,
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
    const fileName = `${(record.docId || "EngineeringChangeNote")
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

export default generateEcnPDF;