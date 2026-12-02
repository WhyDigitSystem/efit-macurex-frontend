import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import scrapNoteAPI from "../../../api/Production/scrapNoteAPI";
import { toast } from "../../../utils/toast";
import generateScrapNotePDF from "./ScrapNotePDF";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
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

/* Object-or-plain-value relation to a label. */
const labelOf = (value, ...keys) => {
  if (isObj(value)) return safeStr(pick(...keys.map((k) => value[k])));
  return safeStr(value);
};

const ScrapNoteList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  const loadRecords = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) return;
    try {
      setLoading(true);
      const data = await scrapNoteAPI.getByOrgIdAndBranch({
        branch: BRANCH_ID,
        orgId: ORG_ID,
      });
      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(data);
    } catch (error) {
      console.error("Failed to fetch Scrap Note records:", error);
      setRecords([]);
      toast.error("Failed to fetch Scrap Notes");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row may not carry the detail rows, so try the full record. */
      try {
        if (row?.id && typeof scrapNoteAPI.getById === "function") {
          const response = await scrapNoteAPI.getById(row.id);
          const record = Array.isArray(response) ? response[0] : response;

          if (isObj(record)) {
            const nonNull = Object.fromEntries(
              Object.entries(record).filter(
                ([, value]) => value !== null && value !== undefined,
              ),
            );
            full = { ...full, ...nonNull };
          }
        }
      } catch (error) {
        console.error(
          "Failed to fetch Scrap Note by ID. Using list data:",
          error,
        );
      }

      /* Scrap detail rows */
      const rawScrap =
        full.scrapNoteDetailsDTO ||
        full.scrapNoteDetails ||
        full.scrapDetails ||
        full.details ||
        [];

      const scrapItems = (Array.isArray(rawScrap) ? rawScrap : []).map((r) => {
        const quantity = safeNum(r.quantity);
        const rate = safeNum(r.rate);
        return {
          itemCode: labelOf(r.item, "itemCode", "code"),
          itemDescription: safeStr(
            pick(r.itemDescription, labelOf(r.item, "itemDescription")),
          ),
          unit: labelOf(r.primaryUnit, "unitId", "unitName", "name"),
          stock: safeNum(r.stock),
          quantity,
          weight: safeNum(r.weight),
          rate,
          value:
            r.value !== undefined && r.value !== null && r.value !== ""
              ? safeNum(r.value)
              : quantity * rate,
        };
      });

      /* Reason detail rows */
      const rawReasons =
        full.scrapNoteReasonDetailsDTO ||
        full.scrapNoteReasonDetails ||
        full.reasonDetails ||
        [];

      const reasons = (Array.isArray(rawReasons) ? rawReasons : []).map(
        (r) => ({
          reasonCode: safeStr(r.reasonCode),
          reasonDescription: safeStr(r.reasonDescription),
          rejQty: safeNum(r.rejQty ?? r.rejectedQty),
        }),
      );

      const plantName = labelOf(full.branch, "branchName", "branchCode");

      const result = generateScrapNotePDF({
        company: { name: plantName || "Scrap Note" },

        note: {
          scrapNoteNo: safeStr(pick(full.docId, full.scrapNoteNo)),
          scrapNoteDate: pick(full.docDate, full.scrapNoteDate),
          time: safeStr(full.time),
          plantName,
          belongsTo: safeStr(full.belongsTo),
          department: labelOf(
            full.department,
            "departmentName",
            "departmentCode",
          ),
          fromLocation: labelOf(
            full.fromLocation,
            "locationName",
            "locationCode",
          ),
          toLocation: labelOf(full.toLocation, "locationName", "locationCode"),
          scheduleOrderNo: safeStr(pick(full.schOrderNo, full.scheduleOrderNo)),
          fgPartNo: labelOf(full.fgPart, "itemCode"),
          bomId: labelOf(full.bom, "docId", "id"),
          scrapPartNo: labelOf(full.scrapPart, "itemCode"),
        },

        scrapItems,
        reasons,

        summary: {
          preparedBy: labelOf(
            full.preparedBy,
            "employeeName",
            "employeeCode",
            "id",
          ),
          authorisedBy: labelOf(
            full.authorisedBy,
            "employeeName",
            "employeeCode",
            "id",
          ),
          scrapId: labelOf(full.scrapId, "valuesDescription", "value", "id"),
          pmApproval: safeStr(full.pmApproval),
          qualityApproval: safeStr(full.qualityApproval),
          storeApproval: safeStr(full.storeApproval),
          narration: safeStr(full.narration),
          totalScrapValue:
            full.totalScrapValue !== undefined &&
            full.totalScrapValue !== null &&
            full.totalScrapValue !== ""
              ? safeNum(full.totalScrapValue)
              : undefined,
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Scrap Note PDF");
      }
    } catch (error) {
      console.error("Scrap Note PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  /* ---------------- Accessors ---------------- */

  const getBranchLabel = (row) =>
    row?.branch?.branchName || row?.branch?.branchCode || row?.branch?.id || "";

  const getDepartmentLabel = (row) =>
    row?.department?.departmentName ||
    row?.department?.departmentCode ||
    row?.department?.id ||
    "";

  const getFgPartLabel = (row) =>
    row?.fgPart?.itemCode || row?.fgPart?.id || "";

  const getBomLabel = (row) => row?.bom?.docId || row?.bom?.id || "";

  const getScrapPartLabel = (row) =>
    row?.scrapPart?.itemCode || row?.scrapPart?.id || "";

  const getFromLocationLabel = (row) =>
    row?.fromLocation?.locationName || row?.fromLocation?.id || "";

  const getToLocationLabel = (row) =>
    row?.toLocation?.locationName || row?.toLocation?.id || "";

  /* ---------------- Columns ---------------- */

  const columns = [
    {
      key: "docId",
      label: "Scrap Note No",
      accessor: (row) => row?.docId || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Scrap Note Date",
      accessor: (row) => row?.docDate || "",
      type: "date",
      noWrap: true,
    },
    {
      key: "branch",
      label: "Branch",
      accessor: (row) => getBranchLabel(row),
      type: "text",
    },
    {
      key: "department",
      label: "Department",
      accessor: (row) => getDepartmentLabel(row),
      type: "text",
    },
    {
      key: "fgPart",
      label: "FG Part No",
      accessor: (row) => getFgPartLabel(row),
      type: "text",
    },
    {
      key: "schOrderNo",
      label: "Schedule Order No",
      accessor: (row) => row?.schOrderNo || "",
      type: "text",
    },
    {
      key: "bom",
      label: "BOM ID",
      accessor: (row) => getBomLabel(row),
      type: "text",
    },
    {
      key: "scrapPart",
      label: "Scrap Part No",
      accessor: (row) => getScrapPartLabel(row),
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
        row?.active === true || row?.active === "Active"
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
    "docDate",
    "branch.branchName",
    "department.departmentName",
    "fgPart.itemCode",
    "schOrderNo",
    "bom.docId",
    "scrapPart.itemCode",
    "narration",
  ];

  const filterOptions = [
    { value: "all", label: "All", field: null },
    {
      value: "active",
      label: "Active",
      field: "active",
      filterValue: "active",
      activeValue: "Active",
    },
    {
      value: "inactive",
      label: "Inactive",
      field: "active",
      filterValue: "inactive",
      activeValue: "Active",
    },
  ];

  return (
    <>
      <CommonListViewTable
        title="Scrap Note"
        data={records}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        filterOptions={filterOptions}
        defaultFilter="all"
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={onEdit}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Scrap Notes found"
        loadingMessage="Loading Scrap Notes..."
        enableRefresh={true}
        onRefresh={loadRecords}
        onDownload={handleDownloadPDF}
      />

      {pdfPreview && (
        <PDFPreviewModal
          blobUrl={pdfPreview.blobUrl}
          fileName={pdfPreview.fileName}
          onClose={() => {
            if (pdfPreview.blobUrl) {
              URL.revokeObjectURL(pdfPreview.blobUrl);
            }
            setPdfPreview(null);
          }}
        />
      )}
    </>
  );
};

export default ScrapNoteList;
