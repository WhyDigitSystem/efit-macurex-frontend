import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Supplier Change Request (SCR).
 * Matches the visual style of all other PDFs in this app.
 *
 * Accepts EITHER:
 *   - raw record           : { id, docId, branch, ... }
 *   - wrapped envelope     : { paramObjectsMap: { supplierChangeRequestVO: [ ... ] } }
 *   - single-element array : [ { id, docId, ... } ]
 *
 * @param {Object|Array} input
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generateScrPDF = (input) => {
    if (!input) {
        throw new Error("Invalid supplier change request payload");
    }

    // ---------- Defensive unwrap ----------
    const record =
        input?.paramObjectsMap?.supplierChangeRequestVO?.[0] ||
        input?.paramObjectsMap?.supplierChangeRequestVO ||
        input?.data?.paramObjectsMap?.supplierChangeRequestVO?.[0] ||
        input?.data?.paramObjectsMap?.supplierChangeRequestVO ||
        (Array.isArray(input) ? input[0] : null) ||
        input;

    if (!record || typeof record !== "object" || !record.docId) {
        throw new Error("Supplier change request not found in payload");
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

    const getEmployeeName = (obj) =>
        (obj && typeof obj === "object" ? obj.employeeName || obj.employeeId : obj) ||
        "-";

    // ---------- Extract nested data ----------
    const branch = record?.branch || {};
    const vendorCode = record?.vendorCode || {};
    const buyerName = record?.buyerName || {};
    const sourceTriggeredBy = record?.sourceTriggeredBy || {};
    const signByPurchase = record?.signByPurchase || {};
    const signByTDC = record?.signByTDC || {};
    const signByProduction = record?.signByProduction || {};
    const signByQuality = record?.signByQuality || {};

    let y = MARGIN;

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("SUPPLIER CHANGE REQUEST", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Supplier Change Request (SCR) Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`SCR No: ${record.docId}`), RIGHT, 11, { align: "right" });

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
       SECTION 1 — SCR BASICS
       ========================================================= */
    drawSectionTitle("SCR Basics");

    renderInfoGrid([
        [
            { label: "SCR No", value: record.docId },
            { label: "SCR Date", value: formatDate(record.docDate) },
            {
                label: "Branch",
                value:
                    `${branch.branchCode || ""}${branch.branchName ? ` - ${branch.branchName}` : ""
                        }`.trim() || "-",
            },
        ],
        [
            { label: "Vendor Name", value: vendorCode.customerName },
            { label: "Part No", value: record.partNo },
            { label: "Part Description", value: record.partDescription },
        ],
        [
            { label: "Financial Year", value: record.financialYear },
            { label: "Active Status", value: record.active },
            { label: "Created By", value: record.createdBy },
        ],
    ]);

    /* =========================================================
       SECTION 2 — CONTACT DETAILS
       ========================================================= */
    drawSectionTitle("Contact Details");

    renderInfoGrid([
        [
            { label: "Supplier Contact", value: record.supplierContact },
            { label: "Supplier Phone No", value: record.supplierPhoneNo },
            { label: "Supplier Email", value: record.supplierEmailId },
        ],
        [
            { label: "Buyer Name", value: buyerName.employeeName },
            { label: "Buyer Phone No", value: record.buyerPhoneNo },
            { label: "Buyer Email", value: record.buyerEmailId },
        ],
        [
            { label: "Source Triggered By", value: sourceTriggeredBy.employeeName },
            { label: "Source Phone No", value: record.sourcePhoneNo },
            { label: "Source Email", value: record.sourceEmailId },
        ],
    ]);

    /* =========================================================
       SECTION 3 — REASON FOR CHANGE
       ========================================================= */
    drawSectionTitle("Reason For Change");

    renderInfoGrid([
        [
            {
                label: "Capacity Issue With Existing Supplier",
                value: record.capacityIssueWithExisitingSupplier,
            },
            {
                label: "Customer Requirement / Demand Increased",
                value: record.customerRequirementDemandIncreased,
            },
            {
                label: "Alternative / Additional RM Source",
                value: record.alternativeRMSourceorAdditionalRMSource,
            },
        ],
        [
            { label: "Internal Capacity Issue", value: record.internalCapacityIssue },
            {
                label: "Change In Supplier Base / Quality Issue",
                value: record.changeInSupplierBaseQualityIssueinExisitingSupplier,
            },
            { label: "Supplier Commercial Issue", value: record.supplierCommercialIssue },
        ],
        [
            { label: "Customer Approved Source", value: record.customeApprovedSource },
            { label: "Others", value: record.others },
            { label: "Change Description In Details", value: record.changeDescriptionInDetails },
        ],
    ]);

    /* =========================================================
       SECTION 4 — PROPOSED PROCESS / BENEFITS
       ========================================================= */
    drawSectionTitle("Proposed Process / Benefits");

    renderInfoGrid([
        [
            {
                label: "Detail Of Proposed Process Of Outsourced",
                value: record.detailOfProposedProcessOfOutSourced,
            },
            { label: "Quality Improvement", value: record.qualityImprovement },
            { label: "Reduced Lead Time", value: record.reducedLeadTime },
        ],
        [
            { label: "Cost Reduction", value: record.costReduction },
            {
                label: "Increase Manufacturing Efficiency",
                value: record.increaseManufacturingEfficiency,
            },
            { label: "Others Please Specify", value: record.othersPleaseSpecify },
        ],
    ]);

    /* =========================================================
       SECTION 5 — EFFECT & RISK
       ========================================================= */
    drawSectionTitle("Effect & Risk");

    renderInfoGrid([
        [
            { label: "Effect Of Changes", value: record.effectOfChanges },
            { label: "Risk Assessment", value: record.riskAssessment },
            {
                label: "Proposed Implementation Date",
                value: formatDate(record.proposedIntroductionImplementationDate),
            },
        ],
    ]);

    /* =========================================================
       SECTION 6 — SUPPORTING DOCUMENTS
       ========================================================= */
    drawSectionTitle("Supporting Documents");

    renderInfoGrid([
        [
            { label: "Supplier Evaluation Report", value: record.supplierEvaluationReport },
            {
                label: "Reliability Functional Report From TDC",
                value: record.reliabilityFunctionalReportFromTDC,
            },
            { label: "Customer Approval", value: record.customerApproval },
        ],
        [
            { label: "On Job Training Report From Mfg", value: record.onJobTrainingReportFromMfg },
            { label: "Process Audit Report", value: record.processAuditReport },
            { label: "Supplier Registration Form", value: record.supplierRegistrationFrom },
        ],
        [
            { label: "PPAP / ISIR Required", value: record.ppapIsirRequired },
            { label: "Change Request Approval", value: record.changeRequestApproval },
        ],
    ]);

    /* =========================================================
       SECTION 7 — APPROVALS & DISPOSITIONS
       ========================================================= */
    drawSectionTitle("Approvals & Dispositions");

    renderInfoGrid([
        [
            { label: "Sign By Purchase", value: getEmployeeName(signByPurchase) },
            { label: "Purchase Disposition", value: record.purchaseDisposition },
            { label: "Purchase Email", value: signByPurchase.email },
        ],
        [
            { label: "Sign By TDC", value: getEmployeeName(signByTDC) },
            { label: "TDC Disposition", value: record.tdcDisposition },
            { label: "TDC Email", value: signByTDC.email },
        ],
        [
            { label: "Sign By Production", value: getEmployeeName(signByProduction) },
            { label: "Production Disposition", value: record.productionDisposition },
            { label: "Production Email", value: signByProduction.email },
        ],
        [
            { label: "Sign By Quality", value: getEmployeeName(signByQuality) },
            { label: "Quality Disposition", value: record.qualityDisposition },
            { label: "Quality Email", value: signByQuality.email },
        ],
        [
            { label: "Note", value: record.note },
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
        `Buyer: ${safe(getEmployeeName(buyerName))}`,
        MARGIN + SIGN_W / 2,
        sigY + 5,
        { align: "center" }
    );
    doc.text(
        `Source Triggered By: ${safe(getEmployeeName(sourceTriggeredBy))}`,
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
            `Supplier Change Request — ${safe(record.docId)}`,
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
    const fileName = `${(record.docId || "SupplierChangeRequest")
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

export default generateScrPDF;