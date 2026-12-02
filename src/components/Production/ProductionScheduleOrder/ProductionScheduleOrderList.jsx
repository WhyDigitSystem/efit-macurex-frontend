import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import productionScheduleOrderAPI from "../../../api/Production/productionScheduleOrderAPI";
import { toast } from "../../../utils/toast";
import generateProductionScheduleOrderPDF from "./ProductionScheduleOrderPDF";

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

/* Works for both objects ({ unitId, unitName ... }) and plain values */
const labelOf = (value, ...keys) => {
  if (isObj(value)) return safeStr(pick(...keys.map((k) => value[k])));
  return safeStr(value);
};

const ProductionScheduleOrderList = ({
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
      const data = await productionScheduleOrderAPI.getByOrgIdAndBranch({
        branch: BRANCH_ID,
        orgId: ORG_ID,
      });
      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(data);
    } catch (error) {
      console.error("Failed to load production schedule orders:", error);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  /* ---------------- Accessors ---------------- */

  const getPlantLabel = (row) =>
    row?.branch?.branchName || row?.branch?.branchCode || row?.branch?.id || "";

  const getFgItemCode = (row) => row?.fgItem?.itemCode || "";

  const getFgItemDescription = (row) => row?.fgItem?.itemDescription || "";

  const getCompRouteLabel = (row) =>
    row?.compRouteNo?.docId || row?.compRouteNo?.id || "";

  const getBomLabel = (row) => row?.bom?.docId || row?.bom?.id || "";

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = (row) => {
    try {
      const full = row || {};

      const items = (full.productionDetails || []).map((d) => {
        const itemObj = isObj(d.item) ? d.item : null;

        return {
          itemCode: safeStr(pick(itemObj?.itemCode, d.itemCode)),
          itemDescription: safeStr(
            pick(itemObj?.itemDescription, d.itemDescription),
          ),
          itemType: safeStr(pick(d.itemType, itemObj?.itemType)),
          bomQty: safeNum(d.bomQty),
          qtyRequired: safeNum(d.qtyRequired),
          unit: labelOf(d.unit, "unitId", "unitName", "name", "unit"),
          scrapQty: safeNum(d.scrapQty),
          scrapUnit: labelOf(d.scrapUnit, "unitId", "unitName", "name", "unit"),
        };
      });

      const schedules = (full.schedules || []).map((s) => ({
        scheduledDate: pick(s.scheduleDate, s.scheduledDate),
        qty: safeNum(s.qty),
        remarks: safeStr(s.remarks),
      }));

      const shortClosedRaw = pick(full.shortClose, full.shortClosed, "No");
      const shortClosed =
        shortClosedRaw === true || shortClosedRaw === "true"
          ? "Yes"
          : shortClosedRaw === false || shortClosedRaw === "false"
            ? "No"
            : safeStr(shortClosedRaw) || "No";

      const result = generateProductionScheduleOrderPDF({
        company: {
          name: safeStr(getPlantLabel(full)) || "Production Schedule Order",
        },

        order: {
          scheduleOrderNo: safeStr(pick(full.docId, full.scheduleOrderNo)),
          orderType: safeStr(pick(full.orderType, full.scheduleOrderType)),
          date: pick(full.docDate, full.date),
          plantName: safeStr(getPlantLabel(full)),
          lcPoNo: safeStr(full.lcPoNo),
          lcPoDate: full.lcPoDate,
          fgItemCode: safeStr(getFgItemCode(full)),
          fgItemDescription: safeStr(getFgItemDescription(full)),
          compRouteNo: safeStr(getCompRouteLabel(full)),
          bomId: safeStr(getBomLabel(full)),
          scheduleStartDate: full.scheduleStartDate,
          scheduleEndDate: full.scheduleEndDate,
          batchQty: safeNum(full.batchQty),
          shortClosed,
        },

        items,
        schedules,

        summary: {
          totalQty:
            full.totalQty !== undefined &&
            full.totalQty !== null &&
            full.totalQty !== ""
              ? safeNum(full.totalQty)
              : undefined,
          shortClosed,
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Production Schedule Order PDF");
      }
    } catch (error) {
      console.error("Production Schedule Order PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  /* ---------------- Columns ---------------- */

  const columns = [
    {
      key: "docId",
      label: "Sch. Order No",
      accessor: (row) => row?.docId || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "orderType",
      label: "Sch. Order Type",
      accessor: (row) => row?.orderType || "",
      type: "text",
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
      label: "Plant",
      accessor: (row) => getPlantLabel(row),
      type: "text",
    },
    {
      key: "fgItem",
      label: "FG / SFG Item Code",
      accessor: (row) => getFgItemCode(row),
      type: "text",
    },
    {
      key: "fgItemDescription",
      label: "FG / SFG Item Desc.",
      accessor: (row) => getFgItemDescription(row),
      type: "text",
    },
    {
      key: "compRouteNo",
      label: "Comp.Route No.",
      accessor: (row) => getCompRouteLabel(row),
      type: "text",
    },
    {
      key: "bom",
      label: "BOM Id",
      accessor: (row) => getBomLabel(row),
      type: "text",
    },
    {
      key: "batchQty",
      label: "Batch Qty",
      accessor: (row) => row?.batchQty ?? "",
      type: "text",
      noWrap: true,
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
      width: "90px",
    },
  ];

  const searchFields = [
    "docId",
    "orderType",
    "docDate",
    "branch.branchName",
    "fgItem.itemCode",
    "fgItem.itemDescription",
    "lcPoNo",
    "compRouteNo.docId",
    "bom.docId",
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
        title="Production Schedule Order"
        subtitle="Manage Production Schedule Orders"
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
        emptyMessage="No Production Schedule Orders found"
        loadingMessage="Loading Production Schedule Orders..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="ProductionScheduleOrders"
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

export default ProductionScheduleOrderList;
