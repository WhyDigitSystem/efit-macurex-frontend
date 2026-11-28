import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Sub Contracting Delivery Challan.
 * Matches the Order Acceptance / Purchase Order / Purchase Contract /
 * Purchase Bill / Purchase Return / Direct Purchase / Scrap Material Return /
 * Job Order style.
 *
 * @param {Object} data - { company, dc, items, summary }
 * @param {Object} data.company - { name }
 * @param {Object} data.dc - raw backend DC object
 * @param {Array}  data.items - array of detail rows (from dc.details)
 * @param {Object} data.summary - optional summary overrides
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
const generateSubContractingDcPDF = (data) => {
    const { company = {}, dc = {}, items = [] } = data || {};

    if (!dc || typeof dc !== "object") {
        throw new Error("Invalid sub contracting DC object");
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
    const branch = dc?.branch || {};
    const department = dc?.department || {};
    const vendor = dc?.vendor || {};
    const partyLocation = dc?.partyLocation || {};
    const incomingItem = dc?.incomingItem || {};
    const preparedBy = dc?.preparedBy || {};
    const approvedBy = dc?.approvedBy || {};

    // ---------- Items ----------
    const detailItems = Array.isArray(items) ? items : [];

    // ---------- Calculate totals ----------
    const totalIssueQty = detailItems.reduce(
        (sum, item) => sum + (Number(item?.issueQty) || 0),
        0
    );
    const totalAmount = detailItems.reduce(
        (sum, item) => sum + (Number(item?.amount) || 0),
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
    doc.text("D.C FOR SUB CONTRACTING", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Sub Contracting Delivery Challan", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`DC No: ${dc.docId}`), RIGHT, 11, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(dc.docDate)}`), RIGHT, 17, {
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
       DC & VENDOR INFO — 3-column grid
       ========================================================= */
    drawSectionTitle("DC & Vendor Information");

    const infoRows = [
        [
            { label: "DC No", value: dc.docId },
            { label: "DC Date", value: formatDate(dc.docDate) },
            { label: "DC Type", value: dc.dcType },
        ],
        [
            { label: "Job Order No", value: dc.jobOrderNo },
            { label: "Belongs To", value: dc.belongsTo },
            { label: "Time of Issue", value: dc.timeOfIssue },
        ],
        [
            { label: "Branch", value: `${branch.branchCode || ""}${branch.branchName ? ` - ${branch.branchName}` : ""}`.trim() || "-" },
            { label: "Department", value: department.departmentName || department.departmentCode },
            { label: "Financial Year", value: dc.financialYear },
        ],
        [
            { label: "Vendor Name", value: vendor.customerName },
            { label: "Vendor Code", value: vendor.customerCode },
            { label: "Vendor Address", value: vendor.address },
        ],
        [
            { label: "GST No", value: vendor.gstNo },
            { label: "GST Type", value: vendor.gstType },
            { label: "Party Location", value: partyLocation.locationName },
        ],
        [
            { label: "Incoming Item Code", value: incomingItem.itemCode },
            { label: "Incoming Item Description", value: incomingItem.itemDescription },
            { label: "Incoming Item Unit", value: incomingItem.unit?.unitId },
        ],
        [
            { label: "Transport Name", value: dc.transportName },
            { label: "Vehicle No", value: dc.vehicleNo },
            { label: "SFG BOM", value: dc.sfgBom },
        ],
        [
            { label: "Quantity", value: formatCurrency(dc.qty) },
            { label: "Approval By Stores", value: dc.approvalByStores },
            { label: "Status", value: dc.active },
        ],
        [
            { label: "Prepared By", value: preparedBy.employeeName },
            { label: "Approved By", value: approvedBy.employeeName },
            { label: "Created By", value: dc.createdBy },
        ],
        [
            { label: "Updated By", value: dc.updatedBy },
            { label: "Remarks", value: dc.remarks },
            { label: "Cancel Remarks", value: dc.cancelRemarks },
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
    drawSectionTitle("Outgoing Item Details");

    const detailRows =
        detailItems.length > 0
            ? detailItems.map((item, idx) => {
                const outgoing = item?.outgoingItem || {};
                const unit = outgoing?.unit?.unitId || item?.unit?.unitId || "-";
                const fromLoc = item?.fromLocation?.locationName || "-";

                return [
                    idx + 1,
                    safe(outgoing.itemCode),
                    safe(outgoing.itemDescription),
                    safe(unit),
                    safe(fromLoc),
                    formatCurrency(item.availableStock),
                    formatCurrency(item.issueQty),
                    formatCurrency(item.unitRate),
                    formatCurrency(item.amount),
                    safe(item.contractNo),
                    safe(item.jobOrderFor),
                    safe(item.remarks),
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
                "From Location",
                "Avail. Stock",
                "Issue Qty",
                "Unit Rate",
                "Amount",
                "Contract No",
                "JO For",
                "Remarks",
            ],
        ],
        body: detailRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W,
        styles: {
            fontSize: 6.3,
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
            fontSize: 6.2,
            halign: "center",
        },
        bodyStyles: { fontSize: 6.3 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        columnStyles: {
            0: { halign: "center", cellWidth: 7 },
            1: { cellWidth: 18 },
            2: { cellWidth: 30 },
            3: { halign: "center", cellWidth: 11 },
            4: { cellWidth: 18 },
            5: { halign: "right", cellWidth: 14 },
            6: { halign: "right", cellWidth: 13 },
            7: { halign: "right", cellWidth: 13 },
            8: { halign: "right", cellWidth: 16 },
            9: { cellWidth: 20 },
            10: { halign: "center", cellWidth: 12 },
            11: { cellWidth: 14 },
        },
    });

    y = doc.lastAutoTable.finalY + 5;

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
            { label: "Total Issue Qty", value: formatCurrency(totalIssueQty) },
            { label: "Total Amount", value: formatCurrency(totalAmount) },
            { label: "Total Items", value: String(detailItems.length) },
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
    if (dc.remarks) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...DARK);
        doc.text("Remarks:", MARGIN, y);
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(safe(dc.remarks), CONTENT_W - 25);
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
            `D.C for Sub Contracting — ${safe(dc.docId)}`,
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
    const fileName = `${(dc.docId || "SubContractingDC")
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

export default generateSubContractingDcPDF;