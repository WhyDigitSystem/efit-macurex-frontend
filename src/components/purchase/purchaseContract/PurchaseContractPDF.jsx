import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/**
 * Professional, well-aligned PDF for a single Purchase Contract.
 * Matches the Order Acceptance / Purchase Order PDF style.
 *
 * @param {Object} data - The payload from handleDownloadPDF
 * @param {Object} data.company - { name }
 * @param {Object} data.contract - flattened contract fields
 * @param {Array}  data.items - normalized item rows
 * @param {Array}  data.taxDetails - normalized tax rows
 * @param {Object} data.chargesSummary - terms / charges / signatories
 * @returns {{ blobUrl: string, fileName: string, doc: Object }}
 */
export const generatePurchaseContractPDF = (data) => {
    const { company = {}, contract = {}, items = [], taxDetails = [], chargesSummary = {} } = data || {};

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

    let y = MARGIN;

    /* =========================================================
       HEADER BAND
       ========================================================= */
    doc.setFillColor(...PRIMARY);
    doc.rect(0, 0, pageWidth, 26, "F");

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("PURCHASE CONTRACT", MARGIN, 12);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Purchase Contract Document", MARGIN, 18);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(safe(`Contract No: ${contract.contractNo}`), RIGHT, 11, {
        align: "right",
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(safe(`Date: ${formatDate(contract.date)}`), RIGHT, 17, {
        align: "right",
    });
    doc.text(safe(`Plant: ${contract.plantId}`), RIGHT, 22, {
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
       CONTRACT & SUPPLIER INFO — 3-column grid
       ========================================================= */
    drawSectionTitle("Contract & Supplier Information");

    const infoRows = [
        [
            { label: "Contract No", value: contract.contractNo },
            { label: "Doc Date", value: formatDate(contract.date) },
            { label: "Plant / Branch", value: contract.plantId },
        ],
        [
            { label: "Department", value: contract.department },
            { label: "Belongs To", value: contract.belongsTo },
            { label: "PO Type", value: contract.poType },
        ],
        [
            { label: "Supplier Name", value: contract.supplierName },
            { label: "Supplier Code", value: contract.supplierCode },
            { label: "Supplier Ref No", value: contract.supplierRefNo },
        ],
        [
            { label: "Ref Date", value: formatDate(contract.refDate) },
            { label: "GST State", value: contract.gstState },
            { label: "GSTIN No", value: contract.gstnNo },
        ],
        [
            { label: "Valid From", value: formatDate(contract.validFrom) },
            { label: "Valid To", value: formatDate(contract.validTo) },
            { label: "Currency", value: contract.currency },
        ],
        [
            { label: "IGST Applicable", value: contract.isIgstAppl },
            { label: "Prepared By", value: chargesSummary.preparedBy },
            { label: "Checked By", value: chargesSummary.checkedBy },
        ],
        [
            { label: "Authorised By", value: chargesSummary.authorisedBy },
            { label: "Tax Description", value: contract.taxDescription },
            { label: "Financial Year", value: contract.financialYear },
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
    drawSectionTitle("Contract Item Details");

    const detailRows =
        items.length > 0
            ? items.map((item, idx) => {
                const taxPct = Number(item.taxPercent) || 0;
                return [
                    idx + 1,
                    safe(item.itemCode),
                    safe(item.itemDescription),
                    safe(item.hsnSacCode),
                    safe(item.unit),
                    formatCurrency(item.rate),
                    `${taxPct.toFixed(0)}%`,
                    formatCurrency(item.sgstAmount),
                    formatCurrency(item.cgstAmount),
                    formatCurrency(item.igstAmount),
                    safe(formatDate(item.validFrom)),
                    safe(formatDate(item.validTo)),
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
                "HSN",
                "Unit",
                "Rate",
                "Tax %",
                "SGST",
                "CGST",
                "IGST",
                "Valid From",
                "Valid To",
            ],
        ],
        body: detailRows,
        theme: "grid",
        margin: { left: MARGIN, right: MARGIN },
        tableWidth: CONTENT_W,
        styles: {
            fontSize: 6.8,
            cellPadding: { top: 1.6, bottom: 1.6, left: 1.4, right: 1.4 },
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
            fontSize: 6.8,
            halign: "center",
        },
        bodyStyles: { fontSize: 6.8 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        columnStyles: {
            0: { halign: "center", cellWidth: 7 },
            1: { cellWidth: 20 },
            2: { cellWidth: 40 },
            3: { halign: "center", cellWidth: 15 },
            4: { halign: "center", cellWidth: 12 },
            5: { halign: "right", cellWidth: 16 },
            6: { halign: "center", cellWidth: 10 },
            7: { halign: "right", cellWidth: 16 },
            8: { halign: "right", cellWidth: 16 },
            9: { halign: "right", cellWidth: 16 },
            10: { halign: "center", cellWidth: 14 },
            11: { halign: "center", cellWidth: 14 },
        },
    });

    y = doc.lastAutoTable.finalY + 5;

    /* =========================================================
       TAX DETAILS TABLE
       ========================================================= */
    if (Array.isArray(taxDetails) && taxDetails.length > 0) {
        if (y > pageHeight - 70) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Tax Details");

        const taxRows = taxDetails.map((t, idx) => [
            idx + 1,
            safe(t.particular || t.particulars),
            `${Number(t.taxPercent || 0).toFixed(2)}%`,
            formatCurrency(t.amount),
        ]);

        autoTable(doc, {
            startY: y,
            head: [["#", "Particulars", "Tax %", "Amount"]],
            body: taxRows,
            theme: "grid",
            margin: { left: MARGIN, right: MARGIN },
            tableWidth: CONTENT_W,
            styles: {
                fontSize: 8,
                cellPadding: { top: 1.8, bottom: 1.8, left: 1.8, right: 1.8 },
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
                1: { cellWidth: 100 },
                2: { halign: "right", cellWidth: 34 },
                3: { halign: "right", cellWidth: 38 },
            },
        });

        y = doc.lastAutoTable.finalY + 5;
    }

    /* =========================================================
       TERMS & CHARGES — 3-column grid
       ========================================================= */
    const hasTerms =
        chargesSummary.modeOfDespatch ||
        chargesSummary.paymentTerms ||
        chargesSummary.delivery ||
        chargesSummary.freightType ||
        chargesSummary.packingType ||
        chargesSummary.insuranceAmount ||
        chargesSummary.bankAccounts ||
        chargesSummary.swiftCode ||
        chargesSummary.freightForwarder ||
        chargesSummary.notes ||
        chargesSummary.termsConditions;

    if (hasTerms) {
        if (y > pageHeight - 50) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Terms, Charges & Logistics");

        const termRows = [
            [
                { label: "Mode of Despatch", value: chargesSummary.modeOfDespatch },
                { label: "Payment Terms", value: chargesSummary.paymentTerms },
                { label: "Delivery", value: chargesSummary.delivery },
            ],
            [
                { label: "Freight Type", value: chargesSummary.freightType },
                { label: "Packing Type", value: chargesSummary.packingType },
                {
                    label: "Insurance Amount",
                    value: formatCurrency(chargesSummary.insuranceAmount),
                },
            ],
            [
                { label: "Bank Accounts", value: chargesSummary.bankAccounts },
                { label: "Swift Code", value: chargesSummary.swiftCode },
                { label: "Freight Forwarder", value: chargesSummary.freightForwarder },
            ],
            [
                { label: "Terms & Conditions", value: chargesSummary.termsConditions },
                { label: "Notes", value: chargesSummary.notes },
            ],
        ];

        termRows.forEach((row) => {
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

        y += 3;
    }

    /* =========================================================
       ATTACHMENTS
       ========================================================= */
    const attachments = Array.isArray(data?.attachments) ? data.attachments : [];

    if (attachments.length > 0) {
        if (y > pageHeight - 40) {
            doc.addPage();
            y = MARGIN;
        }

        drawSectionTitle("Attachments");

        const attachRows = attachments.map((a, idx) => [
            idx + 1,
            safe(a.fileName || a.name),
            formatFileSize(a.fileSize),
            safe(a.contentType),
        ]);

        autoTable(doc, {
            startY: y,
            head: [["#", "File Name", "Size", "Type"]],
            body: attachRows,
            theme: "grid",
            margin: { left: MARGIN, right: MARGIN },
            tableWidth: CONTENT_W,
            styles: {
                fontSize: 8,
                cellPadding: { top: 1.8, bottom: 1.8, left: 1.8, right: 1.8 },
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
            `Purchase Contract — ${safe(contract.contractNo)}`,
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
    const fileName = `${(contract.contractNo || "PurchaseContract")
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

export default generatePurchaseContractPDF;