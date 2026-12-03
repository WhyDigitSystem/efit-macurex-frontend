import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import reconcileConsumptionStockAPI from "../../../api/Production/reconcileConsumptionStockAPI";
import { toast } from "../../../utils/toast";
import generateReconcileConsumptionStockPDF from "./ReconcileConsumptionStockPDF";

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

const ReconcileConsumptionStockList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  const loadData = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      setData([]);
      return;
    }

    try {
      setLoading(true);

      const list = await reconcileConsumptionStockAPI.getByOrgIdAndBranch({
        orgId: ORG_ID,
        branch: BRANCH_ID,
      });

      const sortedData = (list || []).sort((a, b) => (b.id || 0) - (a.id || 0));

      setData(sortedData);
    } catch (error) {
      console.error("Failed to load reconcile records:", error);
      setData([]);
      toast.error("Failed to fetch reconcile records");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTrigger]);

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* Refresh from the by-id API; the list row is the fallback. */
      try {
        if (row?.id) {
          const response = await reconcileConsumptionStockAPI.getById(row.id);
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
          "Failed to fetch Reconcile record by ID. Using list data:",
          error,
        );
      }

      /* Item rows */
      const rawRows = Array.isArray(full.details) ? full.details : [];

      const items = rawRows.map((d) => {
        const differenceQty = safeNum(d.differenceQty);
        const rate = safeNum(d.rate);
        return {
          itemCode: labelOf(d.item, "itemCode", "code"),
          itemDescription: labelOf(d.item, "itemDescription", "itemName"),
          unit: labelOf(d.unit, "unitId", "unitName", "name"),
          availableQty: safeNum(d.availableQty),
          consumptionQty: safeNum(d.consumptionQty),
          postedQty: safeNum(d.postedQty),
          differenceQty,
          rate,
          value:
            d.value !== undefined && d.value !== null && d.value !== ""
              ? safeNum(d.value)
              : differenceQty * rate,
        };
      });

      const plantName = labelOf(full.branch, "branchName", "branchCode");

      const result = generateReconcileConsumptionStockPDF({
        company: { name: plantName || "Reconcile Consumption Stock" },

        record: {
          docId: safeStr(full.docId),
          docDate: full.docDate,
          reconcileDate: full.reconcileDate,
          plantName,
          shopFloor: labelOf(full.shopFloor, "locationName", "locationId"),
          rmLocation: labelOf(full.rmLocation, "locationName", "locationId"),
          fgItemCode: labelOf(full.fgItem, "itemCode", "id"),
          fgItemDescription: labelOf(full.fgItem, "itemDescription"),
        },

        items,
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Reconcile PDF");
      }
    } catch (error) {
      console.error("Reconcile PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  /* ---------------- Accessors ---------------- */

  const getPlantLabel = (row) =>
    row?.branch?.branchName || row?.branch?.branchCode || row?.branch?.id || "";

  const getShopFloorLabel = (row) =>
    row?.shopFloor?.locationName || row?.shopFloor?.id || "";

  const getFgItemLabel = (row) =>
    row?.fgItem?.itemCode ||
    row?.fgItem?.itemDescription ||
    row?.fgItem?.id ||
    "";

  const getRmLocationLabel = (row) =>
    row?.rmLocation?.locationName || row?.rmLocation?.id || "";

  const getTotalValue = (row) =>
    (row?.details || []).reduce((sum, d) => sum + (Number(d.value) || 0), 0);

  /* ---------------- Columns ---------------- */

  const columns = [
    {
      key: "docId",
      label: "Doc.ID",
      accessor: (row) => row?.docId || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Doc Date",
      accessor: (row) => row?.docDate || "",
      type: "text",
    },
    {
      key: "reconcileDate",
      label: "Reconcile Date",
      accessor: (row) => row?.reconcileDate || "",
      type: "text",
    },
    {
      key: "branch",
      label: "Plant",
      accessor: (row) => getPlantLabel(row),
      type: "text",
    },
    {
      key: "shopFloor",
      label: "Shop Floor",
      accessor: (row) => getShopFloorLabel(row),
      type: "text",
    },
    {
      key: "fgItem",
      label: "FG Item",
      accessor: (row) => getFgItemLabel(row),
      type: "text",
    },
    {
      key: "rmLocation",
      label: "RM Location",
      accessor: (row) => getRmLocationLabel(row),
      type: "text",
    },
    {
      key: "totalValue",
      label: "Total Value",
      accessor: (row) => getTotalValue(row),
      type: "number",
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
    "branch.branchName",
    "shopFloor.locationName",
    "fgItem.itemCode",
    "rmLocation.locationName",
  ];

  return (
    <>
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="Reconcile Consumption Stock"
          data={data}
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
          emptyMessage="No reconcile records found"
          loadingMessage="Loading reconcile records..."
          enableRefresh={true}
          onRefresh={loadData}
          enableExport={true}
          exportFileName="ReconcileConsumptionStock"
          onDownload={handleDownloadPDF}
        />
      </div>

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

export default ReconcileConsumptionStockList;
