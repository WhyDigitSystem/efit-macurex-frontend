import { useCallback, useEffect, useState } from "react";
import goodsReceivedNoteAPI from "../../../api/Inventory/goodsReceivedNoteAPI";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import { toast } from "../../../utils/toast";
import generateGoodsReceivedNotePDF from "./GoodsReceivedNotePDF";

const safeStr = (v) => {
  if (v === undefined || v === null) return "";
  const s = String(v).trim();
  return s.length === 0 ? "" : s;
};

const safeNum = (v) => {
  if (v === undefined || v === null || v === "") return 0;
  const n = Number(v);
  return isNaN(n) ? 0 : n;
};

// Returns the first defined value among the given keys
const pick = (obj, ...keys) => {
  for (const k of keys) {
    if (obj?.[k] !== undefined && obj?.[k] !== null) return obj[k];
  }
  return undefined;
};

const GoodsReceivedNoteList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [grnData, setGrnData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId"));
  const BRANCH_ID = Number(localStorage.getItem("branchId"));

  const loadGrns = useCallback(async () => {
    try {
      setLoading(true);

      const response = await goodsReceivedNoteAPI.getGrnByOrgId(
        BRANCH_ID,
        ORG_ID,
      );

      // response is already the grnVO array from the API helper
      const sortedData = (response || []).sort(
        (a, b) => (b.id || 0) - (a.id || 0),
      );

      setGrnData(sortedData);
    } catch (error) {
      console.error("Failed to load GRNs:", error);
      setGrnData([]);
      toast.error("Failed to fetch GRNs");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadGrns();
  }, [loadGrns, refreshTrigger]);

  /* =========================================================
     PDF DOWNLOAD
     ========================================================= */
  const handleDownloadPDF = async (row) => {
    try {
      // Use the detail API if available, otherwise fall back to the list row
      const full = (await goodsReceivedNoteAPI.getGrnById?.(row.id)) || row;

      if (!full) {
        toast.error("GRN data not found");
        return;
      }

      const detailList =
        pick(
          full,
          "grnDetailsVO",
          "grnDetailsDTO",
          "grnDetails",
          "purchaseDetails",
          "grnDetailVO",
        ) || [];

      const items = detailList.map((d) => {
        const itemMaster = d.item || {};
        const sgst = safeNum(pick(d, "sgstAmount", "sgstAmt"));
        const cgst = safeNum(pick(d, "cgstAmount", "cgstAmt"));
        const igst = safeNum(pick(d, "igstAmount", "igstAmt"));

        return {
          itemCode: safeStr(pick(d, "itemCode") ?? itemMaster.itemCode),
          itemDescription: safeStr(
            pick(d, "itemDescription", "itemDesc") ??
              itemMaster.itemDescription,
          ),
          hsnSacCode: safeStr(
            pick(d, "hsnSacCode", "hsnCode") ?? itemMaster.hsnCode,
          ),
          primaryUnit: safeStr(
            pick(d, "primaryUnit", "unit") ??
              (typeof itemMaster.unit === "object"
                ? itemMaster.unit?.unitId || itemMaster.unit?.unitDescription
                : itemMaster.unit),
          ),
          poRate: safeNum(pick(d, "poRate", "orderRate")),
          poQty: safeNum(pick(d, "poQty", "orderQty")),
          challanQty: safeNum(d.challanQty),
          receivedQty: safeNum(pick(d, "receivedQty", "recQty")),
          acceptQty: safeNum(pick(d, "acceptQty", "accQty")),
          rejectQty: safeNum(pick(d, "rejectQty", "rejQty")),
          amount: safeNum(d.amount),
          taxPct: safeNum(pick(d, "taxPct", "taxPercentage")),
          totalTaxAmount: sgst + cgst + igst,
          landedValue: safeNum(d.landedValue),
        };
      });

      const taxDetails = (
        pick(
          full,
          "grnTaxDetailsVO",
          "grnTaxDetailsDTO",
          "taxDetails",
          "grnTaxDetails",
        ) || []
      ).map((t) => {
        let particulars = t.particulars;
        if (particulars && typeof particulars === "object") {
          particulars = particulars.description || particulars.code || "";
        }
        return {
          particulars: safeStr(particulars),
          taxPct: safeNum(pick(t, "taxPct", "taxPercentage")),
          taxableValue: safeNum(pick(t, "taxableValue", "taxval1")),
          taxAmount: safeNum(t.taxAmount),
        };
      });

      const supplier =
        typeof full.supplierCode === "object" ? full.supplierCode : {};

      const result = generateGoodsReceivedNotePDF({
        company: {
          name: full.branch?.branchName || "Company Name",
        },
        grn: {
          grnNo: safeStr(pick(full, "docId", "grnNo")),
          grnDate: pick(full, "docDate", "grnDate") || "",
          plantName: safeStr(
            full.branch?.branchName || full.plantId || full.branchName,
          ),
          belongsTo: safeStr(full.belongsTo),
          location: safeStr(
            full.location?.locationName ||
              (typeof full.location === "string" ? full.location : ""),
          ),
          gatePassNo: safeStr(full.gatePassNo),
          partyDcNoInvNo: safeStr(full.partyDcNoInvNo),
          supplierDcDate: full.supplierDcDate || "",
          supplierName: safeStr(supplier.supplierName || full.supplierName),
          supplierCode: safeStr(
            supplier.supplierCode ||
              (typeof full.supplierCode === "string" ? full.supplierCode : ""),
          ),
          gstnNo: safeStr(full.gstnNo || supplier.gstNo),
          gstState: safeStr(full.gstState),
          address: safeStr(full.address),
          dealerType: safeStr(full.dealerType),
          country: safeStr(full.country),
          poNo: safeStr(full.poNo),
          scheduleNo: safeStr(full.scheduleNo),
          scheduleDate: full.scheduleDate || "",
          schStartDate: full.schStartDate || "",
          schEndDate: full.schEndDate || "",
          isIgstAppl: safeStr(full.isIgstAppl),
          isReverseChrg: safeStr(full.isReverseChrg),
          currency: safeStr(full.currency),
          exchangeRate: safeStr(full.exchangeRate),
          grossAmt: safeNum(pick(full, "grossAmt", "grossAmount")),
          totalQtyInKg: safeNum(full.totalQtyInKg),
          discountPct: safeStr(full.discountPct),
          taxCode: safeStr(full.taxCode),
          modvatCopyReceived: safeStr(full.modvatCopyReceived),
          eSugamNo: safeStr(full.eSugamNo),
          eSugamNoYesNo: safeStr(full.eSugamNoYesNo),
          grnClearTime: safeStr(full.grnClearTime),
        },
        items,
        taxDetails,
        summary: {
          netAmount: safeNum(full.netAmount),
          totAmtTax: safeNum(full.totAmtTax),
          basicAmount: safeNum(full.basicAmount),
          invoiceSentOn: full.invoiceSentOn || "",
          remarks: safeStr(full.remarks),
        },
      });

      if (result && result.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate PDF preview");
      }
    } catch (error) {
      console.error("PDF generation failed:", error);
      toast.error("Failed to generate PDF: " + error.message);
    }
  };

  const columns = [
    {
      key: "docId",
      label: "GRN No",
      accessor: (row) => row.docId,
      type: "text",
    },
    {
      key: "docDate",
      label: "GRN Date",
      accessor: (row) => row.docDate,
      type: "date",
    },
    {
      key: "supplierName",
      label: "Supplier Name",
      accessor: (row) => row.supplierCode?.supplierName || "",
      type: "text",
    },
    {
      key: "supplierCode",
      label: "Supplier Code",
      accessor: (row) => row.supplierCode?.supplierCode || "",
      type: "text",
    },
    {
      key: "poNo",
      label: "PO No/ PC No",
      accessor: (row) => row.poNo,
      type: "text",
    },
    {
      key: "plantId",
      label: "Plant ID",
      accessor: (row) =>
        row.branch?.branchName || row.location?.locationName || "",
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: "active",
      type: "status",
    },
    {
      key: "actions",
      label: "Actions",
      type: "actions",
      align: "center",
      width: "90px",
    },
  ];

  const searchFields = [
    "docId",
    "supplierCode.supplierName",
    "supplierCode.supplierCode",
    "poNo",
  ];

  return (
    <div className="h-full flex flex-col">
      <CommonListViewTable
        title="Goods Received Note"
        data={grnData}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={onEdit}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Goods Received Notes found"
        loadingMessage="Loading Goods Received Notes..."
        enableRefresh={true}
        onRefresh={loadGrns}
        enableExport={true}
        exportFileName="GoodsReceivedNotes"
        onDownload={handleDownloadPDF}
      />

      {pdfPreview && (
        <PDFPreviewModal
          blobUrl={pdfPreview.blobUrl}
          fileName={pdfPreview.fileName}
          onClose={() => {
            if (pdfPreview.blobUrl) URL.revokeObjectURL(pdfPreview.blobUrl);
            setPdfPreview(null);
          }}
        />
      )}
    </div>
  );
};

export default GoodsReceivedNoteList;
