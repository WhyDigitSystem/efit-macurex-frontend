import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import materialTransferReturnNoteAPI from "../../../api/Production/materialTransferReturnNoteAPI";
import { useToast } from "../../Toast/ToastContext";
import generateMTRNPDF from "./MTRNPDF";

/* -------------------------------------------------------------------------- */
/* PDF helpers                                                                */
/* -------------------------------------------------------------------------- */

const isObj = (v) => v !== null && typeof v === "object";

const safeStr = (v) => {
  if (v === undefined || v === null) return "";
  const s = String(v).trim();
  return s.length ? s : "";
};

const safeNum = (v) => {
  if (v === undefined || v === null || v === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const pick = (...values) => {
  for (const v of values) {
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return "";
};

const labelOf = (value, ...keys) => {
  if (isObj(value) && !Array.isArray(value)) {
    return safeStr(pick(...keys.map((k) => value[k])));
  }
  return safeStr(value);
};

/* Detail rows can come back under different keys depending on the backend VO. */
const pickDetailRows = (note) => {
  const candidates = [
    note?.materialTransferReturnNoteDetailsResponseDTO,
    note?.materialTransferReturnNoteDetailsDTO,
    note?.materialTransferReturnNoteDetailsVO,
    note?.materialTransferReturnNoteDetails,
    note?.itemDetails,
    note?.details,
  ];

  return (
    candidates.find((rows) => Array.isArray(rows) && rows.length) ||
    candidates.find((rows) => Array.isArray(rows)) ||
    []
  );
};

const MTRNList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState({
    open: false,
    blobUrl: null,
    fileName: "",
  });
  const { addToast } = useToast();

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  const loadRecords = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) return;
    try {
      setLoading(true);

      const data = await materialTransferReturnNoteAPI.getByOrgIdAndBranch({
        branch: BRANCH_ID,
        orgId: ORG_ID,
      });

      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(data);
    } catch (error) {
      console.error("Failed to fetch MTRN records:", error);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  const handleDownloadPDF = async (row) => {
    try {
      const fullData = await materialTransferReturnNoteAPI.getById(row.id);
      if (!fullData) {
        addToast("Material Transfer/Return Note data not found", "error");
        return;
      }

      const note = Array.isArray(fullData) ? fullData[0] : fullData;

      /* Item rows */
      const items = pickDetailRows(note).map((d) => {
        const itemObj = isObj(d.item) ? d.item : null;
        const qty = safeNum(d.qty);
        const rate = safeNum(d.rate);

        return {
          itemCode: safeStr(pick(itemObj?.itemCode, d.itemCode)),
          itemDescription: safeStr(
            pick(itemObj?.itemDescription, d.itemDescription),
          ),
          unit: safeStr(
            pick(
              labelOf(d.unit, "unitId", "unitDescription", "unitName"),
              d.unitDisplay,
            ),
          ),
          availableQty: safeNum(d.availableQty),
          qty,
          rate,
          value: safeNum(pick(d.value, qty * rate)),
          reason: safeStr(d.reasonForRejectionTransfer),
          supplierId: safeStr(
            pick(
              isObj(d.supplier)
                ? pick(
                    d.supplier.supplierCode,
                    d.supplier.supplierId,
                    d.supplier.id,
                  )
                : d.supplier,
            ),
          ),
          supplierName: safeStr(
            pick(
              labelOf(d.supplier, "supplierName", "customerName"),
              d.supplierName,
            ),
          ),
        };
      });

      const plantName = labelOf(note.branch, "branchName", "branchCode");

      const { blobUrl, fileName } = generateMTRNPDF({
        company: { name: plantName || "Material Transfer/Return Note" },

        note: {
          mtrnNo: safeStr(pick(note.docId, note.mtrnNo)),
          mtrnDate: pick(note.docDate, note.mtrnDate),
          type: safeStr(note.type),
          plantName,
          belongsTo: labelOf(note.belongsTo, "valuesDescription", "id"),
          fromLocation: labelOf(
            note.fromLocation,
            "locationName",
            "locationCode",
          ),
          toLocation: labelOf(note.toLocation, "locationName", "locationCode"),
          time: safeStr(note.time),
          fgItemCode: labelOf(note.fgItem, "itemCode"),
          fgItemDescription: labelOf(note.fgItem, "itemDescription"),
          schOrderNo: safeStr(note.schOrderNo),
          preparedBy: labelOf(
            note.preparedBy,
            "employeeName",
            "employeeId",
            "name",
          ),
        },

        items,

        summary: {
          approvedByPm: safeStr(note.approvedByPm),
          approvedByQc: safeStr(note.approvedByQc),
          approvedByStores: safeStr(note.approvedByStores),
          narration: safeStr(note.narration),
        },
      });

      setPdfPreview({ open: true, blobUrl, fileName });
    } catch (error) {
      console.error("PDF generation error:", error);
      addToast("Failed to generate PDF", "error");
    }
  };

  /* ---------------- Accessors ---------------- */

  const getBranchLabel = (row) =>
    row?.branch?.branchName || row?.branch?.branchCode || row?.branch?.id || "";

  const getFgItemLabel = (row) =>
    row?.fgItem?.itemCode ||
    row?.fgItem?.itemDescription ||
    row?.fgItem?.id ||
    "";

  const getFromLocationLabel = (row) =>
    row?.fromLocation?.locationName || row?.fromLocation?.id || "";

  const getToLocationLabel = (row) =>
    row?.toLocation?.locationName || row?.toLocation?.id || "";

  /* ---------------- Columns ---------------- */

  const columns = [
    {
      key: "docId",
      label: "MTRN No",
      accessor: (row) => row?.docId || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "MTRN Date",
      accessor: (row) => row?.docDate || "",
      type: "date",
      noWrap: true,
    },
    {
      key: "type",
      label: "Type",
      accessor: (row) => row?.type || "",
      type: "text",
    },
    {
      key: "branch",
      label: "Branch",
      accessor: (row) => getBranchLabel(row),
      type: "text",
    },
    {
      key: "fgItem",
      label: "FG/SFG Part No",
      accessor: (row) => getFgItemLabel(row),
      type: "text",
    },
    {
      key: "schOrderNo",
      label: "Sub Order No",
      accessor: (row) => row?.schOrderNo || "",
      type: "text",
    },
    {
      key: "fromLocation",
      label: "From Location",
      accessor: (row) => getFromLocationLabel(row),
      type: "text",
    },
    {
      key: "toLocation",
      label: "To Location",
      accessor: (row) => getToLocationLabel(row),
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) =>
        row?.active === true || row?.active === "Active" || row?.active === "Y"
          ? "Active"
          : "Inactive",
      type: "status",
      statusVariants: {
        Active: {
          label: "Active",
          className:
            "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
        },
        Inactive: {
          label: "Inactive",
          className:
            "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
        },
      },
    },
    {
      key: "actions",
      label: "Actions",
      type: "actions",
      align: "center",
      width: "120px",
    },
  ];

  const searchFields = [
    "docId",
    "type",
    "branch.branchName",
    "fgItem.itemCode",
    "schOrderNo",
    "fromLocation.locationName",
    "toLocation.locationName",
  ];

  return (
    <>
      <CommonListViewTable
        title="Material Transfer/Return Note"
        data={records}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={onEdit}
        onDownload={handleDownloadPDF}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Material Transfer/Return Notes found"
        loadingMessage="Loading Material Transfer/Return Notes..."
        enableRefresh={true}
        onRefresh={loadRecords}
      />
      <PDFPreviewModal
        isOpen={pdfPreview.open}
        onClose={() => {
          if (pdfPreview.blobUrl) URL.revokeObjectURL(pdfPreview.blobUrl);
          setPdfPreview({ open: false, blobUrl: null, fileName: "" });
        }}
        blobUrl={pdfPreview.blobUrl}
        fileName={pdfPreview.fileName}
      />
    </>
  );
};

export default MTRNList;
