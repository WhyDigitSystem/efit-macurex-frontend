import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import productionScheduleOrderShortCloseAPI from "../../../api/Production/productionScheduleOrderShortCloseAPI";
import { toast } from "../../../utils/toast";
import generateScheduleOrderShortClosePDF from "./ScheduleOrderShortClosePDF";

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

const ScheduleOrderShortCloseList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  const loadRecords = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) return;
    try {
      setLoading(true);
      const data =
        await productionScheduleOrderShortCloseAPI.getByOrgIdAndBranch({
          branch: BRANCH_ID,
          orgId: ORG_ID,
        });
      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(data);
    } catch (error) {
      console.error("Failed to fetch Short Close records:", error);
      setRecords([]);
      toast.error("Failed to fetch Production Schedule Order Short Closes");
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
        if (
          row?.id &&
          typeof productionScheduleOrderShortCloseAPI.getById === "function"
        ) {
          const response = await productionScheduleOrderShortCloseAPI.getById(
            row.id,
          );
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
          "Failed to fetch Short Close by ID. Using list data:",
          error,
        );
      }

      /* Production order detail rows */
      const rawRows =
        full.productionOrderDetailsDTO ||
        full.productionOrderDetails ||
        full.details ||
        [];

      const items = (Array.isArray(rawRows) ? rawRows : []).map((r) => ({
        scheduleOrderNo: safeStr(r.scheduleOrderNo),
        scheduleDate: r.scheduleDate,
        scheduleOrderQty: safeNum(r.scheduleOrderQty),
        balanceQty: safeNum(r.balanceQty),
        newReqQty: safeNum(r.newReqQty),
        shortClosedQty: safeNum(r.shortClosedQty),
        reason: safeStr(r.reason),
      }));

      const plantName = labelOf(full.branch, "branchName", "branchCode");

      const result = generateScheduleOrderShortClosePDF({
        company: { name: plantName || "Short Close" },

        doc: {
          shortCloseNo: safeStr(pick(full.docId, full.shortCloseNo)),
          date: pick(full.docDate, full.date),
          plantName,
          itemCode: labelOf(full.item, "itemCode", "id"),
          itemDescription: labelOf(full.item, "itemDescription"),
          unit: labelOf(full.unit, "unitId", "unitName", "name"),
        },

        items,

        summary: {
          narration: safeStr(full.narration),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Short Close PDF");
      }
    } catch (error) {
      console.error("Short Close PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  /* ---------------- Accessors ---------------- */

  const getBranchLabel = (row) =>
    row?.branch?.branchName || row?.branch?.branchCode || row?.branch?.id || "";

  const getItemCode = (row) => row?.item?.itemCode || row?.item?.id || "";

  const getItemDescription = (row) => row?.item?.itemDescription || "";

  const getUnitLabel = (row) => row?.unit?.unitId || row?.unit?.id || "";

  /* ---------------- Columns ---------------- */

  const columns = [
    {
      key: "docId",
      label: "Short Close No",
      accessor: (row) => row?.docId || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Date",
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
      key: "itemCode",
      label: "Item Code",
      accessor: (row) => getItemCode(row),
      type: "text",
    },
    {
      key: "itemDescription",
      label: "Item Description",
      accessor: (row) => getItemDescription(row),
      type: "text",
    },
    {
      key: "unit",
      label: "Unit",
      accessor: (row) => getUnitLabel(row),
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
    "item.itemCode",
    "item.itemDescription",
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
        title="Production Schedule Order Short-Closed"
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
        emptyMessage="No Short Close records found"
        loadingMessage="Loading Short Close records..."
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

export default ScheduleOrderShortCloseList;
