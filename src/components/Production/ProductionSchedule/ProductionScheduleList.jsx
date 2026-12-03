import React, { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import productionScheduleAPI from "../../../api/Production/productionScheduleAPI";
import { toast } from "../../../utils/toast";
import generateProductionSchedulePDF from "./ProductionSchedulePDF";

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

const MONTH_KEYS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const ProductionScheduleList = ({ onAddNew, onEdit, onBack }) => {
  const [itemData, setItemData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const loadItems = useCallback(async (orgId, branchId) => {
    setLoading(true);

    try {
      if (!orgId || !branchId) {
        console.error("Missing orgId or branchId");
        setItemData([]);
        return;
      }

      const schedules = await productionScheduleAPI.getAllForNextThreeMonth(
        branchId,
        orgId,
      );

      if (!Array.isArray(schedules) || schedules.length === 0) {
        setItemData([]);
        return;
      }

      const transformedData = schedules.map((item) => {
        const firstDetail =
          item.productionScheduleForNextThreeMonthDetails?.[0] || null;

        return {
          ...item,
          id: item.id,
          monthYear: item.monthYear || "",
          fromMonthYear: item.monthYear || "",
          toMonthYear: item.monthYear || "",
          itemCode: firstDetail?.item?.itemCode || "",
          itemDescription: firstDetail?.item?.itemDescription || "",
          active:
            item.active === true ||
            String(item.active).toLowerCase() === "true" ||
            String(item.active).toLowerCase() === "active",
          activeStatus: item.active,
          createdBy: item.createdBy || "",
          productionScheduleForNextThreeMonthDetails:
            item.productionScheduleForNextThreeMonthDetails || [],
        };
      });

      transformedData.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));

      setItemData(transformedData);
    } catch (error) {
      console.error("Error loading production schedules:", error);
      setItemData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const orgId = localStorage.getItem("orgId");
    const branchId = localStorage.getItem("branchId");

    loadItems(orgId, branchId);
  }, [loadItems]);

  const handleRefresh = () => {
    const orgId = localStorage.getItem("orgId");
    const branchId = localStorage.getItem("branchId");
    loadItems(orgId, branchId);
  };

  const handleEdit = (item) => {
    onEdit(item);
  };

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* Refresh from the by-id API (same call the form uses); the list row
         is the fallback and already carries the detail rows. */
      try {
        if (row?.id) {
          const response = await productionScheduleAPI.getByIdForNextThreeMonth(
            row.id,
          );
          const record = Array.isArray(response) ? response[0] : response;

          if (isObj(record)) {
            const nonEmpty = Object.fromEntries(
              Object.entries(record).filter(
                ([, value]) =>
                  value !== null && value !== undefined && value !== "",
              ),
            );
            full = { ...full, ...nonEmpty };
          }
        }
      } catch (error) {
        console.error(
          "Failed to fetch Production Schedule by ID. Using list data:",
          error,
        );
      }

      /* Schedule rows (one column per month) */
      const rawRows = Array.isArray(
        full.productionScheduleForNextThreeMonthDetails,
      )
        ? full.productionScheduleForNextThreeMonthDetails
        : [];

      const items = rawRows.map((r) => {
        const row = {
          date: r.date,
          itemCode: labelOf(r.item, "itemCode", "code") || safeStr(r.itemCode),
          itemDescription: safeStr(
            pick(labelOf(r.item, "itemDescription"), r.itemDescription),
          ),
        };
        MONTH_KEYS.forEach((key) => {
          row[key] = safeNum(r[key]);
        });
        return row;
      });

      const result = generateProductionSchedulePDF({
        company: {
          name:
            labelOf(full.branch, "branchName", "branchCode") ||
            "Production Schedule (for next 3 months)",
        },

        schedule: {
          monthYear: safeStr(full.monthYear),
          financialYear: safeStr(full.financialYear),
          plantName: labelOf(full.branch, "branchName", "branchCode"),
          status:
            full.active === true ||
            String(full.active).toLowerCase() === "true" ||
            String(full.active).toLowerCase() === "active"
              ? "Active"
              : "Inactive",
          createdBy: safeStr(full.createdBy),
        },

        items,
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Production Schedule PDF");
      }
    } catch (error) {
      console.error("Production Schedule PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  const columns = [
    {
      key: "monthYear",
      label: "Month-Year",
      accessor: "monthYear",
      type: "text",
      noWrap: true,
    },

    {
      key: "itemCode",
      label: "Item Code",
      accessor: "itemCode",
      type: "text",
      noWrap: true,
    },

    {
      key: "itemDescription",
      label: "Item Description",
      accessor: "itemDescription",
      type: "text",
    },

    {
      key: "active",
      label: "Status",
      accessor: "active",
      type: "status",

      statusVariants: {
        true: {
          label: "Active",
          className:
            "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
        },

        false: {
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

  const searchFields = ["monthYear", "itemCode", "itemDescription"];

  const filterOptions = [
    {
      value: "all",
      label: "All",
      field: null,
    },

    {
      value: "active",
      label: "Active",
      field: "active",
      filterValue: true,
      activeValue: true,
    },

    {
      value: "inactive",
      label: "Inactive",
      field: "active",
      filterValue: false,
      activeValue: false,
    },
  ];

  return (
    <>
      <CommonListViewTable
        title="Production Schedule (for next 3 months)"
        data={itemData}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        filterOptions={filterOptions}
        defaultFilter="all"
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={handleEdit}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Production Schedules found"
        loadingMessage="Loading Production Schedules..."
        enableRefresh={true}
        onRefresh={handleRefresh}
        enableExport={true}
        exportFileName="ProductionSchedules"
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

export default ProductionScheduleList;
