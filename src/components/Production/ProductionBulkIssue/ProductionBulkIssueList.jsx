import React, { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import productionBulkIssueAPI from "../../../api/Production/productionBulkIssueAPI";
import { toast } from "../../../utils/toast";
import generateProductionBulkIssuePDF from "./ProductionBulkIssuePDF";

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

const hasValue = (v) => v !== undefined && v !== null && v !== "";

/* Object-or-plain-value relation to a label. */
const labelOf = (value, ...keys) => {
  if (isObj(value)) return safeStr(pick(...keys.map((k) => value[k])));
  return safeStr(value);
};

/* First candidate that is a NON-EMPTY array. */
const firstNonEmptyArray = (...candidates) =>
  candidates.find((c) => Array.isArray(c) && c.length > 0) || [];

const ProductionBulkIssueList = ({ onAddNew, onEdit, onBack }) => {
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

      const response = await productionBulkIssueAPI.getByOrgId(orgId, branchId);

      if (response?.status === false) {
        console.warn(
          response?.paramObjectsMap?.errorMessage ||
            response?.paramObjectsMap?.message ||
            "Failed to load production bulk issues",
        );
        setItemData([]);
        return;
      }

      const issues = Array.isArray(
        response?.paramObjectsMap?.productionBulkIssues,
      )
        ? response.paramObjectsMap.productionBulkIssues
        : [];

      if (issues.length === 0) {
        setItemData([]);
        return;
      }

      const transformedData = issues.map((item) => ({
        id: item.id,

        /* Backend may return docId = null; show a temporary PBI-<id>.
           The form strips this placeholder before saving. */
        issueNo:
          item.docId !== null && item.docId !== undefined
            ? item.docId
            : item.id
              ? `PBI-${item.id}`
              : "",
        docId: item.docId || "",

        /* Raw backend values — the form reads these when editing. */
        date: item.date || "",
        docDate: item.docDate || "",
        issueDate: item.issueDate || "",

        /* Column display only */
        displayDate: item.docDate || item.date || "",

        plant: item.branch?.branchName || item.branch?.branchCode || "",
        plantCode: item.branch?.branchCode || "",
        plantId: item.branch?.id || null,
        branch: item.branch || null,

        belongsTo: item.belongsTo || "",

        fgItemCode: item.fgItem?.itemCode || "",
        fgItemDescription: item.fgItem?.itemDescription || "",
        fgItemId: item.fgItem?.id || null,
        fgItemUnit: item.fgItem?.unit || "",
        fgItem: item.fgItem || null,

        indentNo: item.indentNo || "",
        purchaseMaterialRef: item.purchaseMaterialRef || "",

        /* Backend names are refNo / type */
        refNo: item.refNo || "",
        referenceNo: item.refNo || "",
        type: item.type || "",
        issueType: item.type || "",

        /* Display names are separate from the objects the form reads */
        fromLocationName:
          item.fromLocation?.locationName ||
          item.fromLocation?.locationCode ||
          "",
        fromLocationCode: item.fromLocation?.locationCode || "",
        fromLocationId: item.fromLocation?.id || null,
        fromLocation: item.fromLocation || null,

        toLocationName:
          item.toLocation?.locationName || item.toLocation?.locationCode || "",
        toLocationCode: item.toLocation?.locationCode || "",
        toLocationId: item.toLocation?.id || null,
        toLocation: item.toLocation || null,

        remarks: item.remarks || "",

        createdBy: item.createdBy || "",
        updatedBy: item.updatedBy || "",

        active:
          item.active === true ||
          String(item.active).toLowerCase() === "active",
        activeStatus: item.active,

        cancel:
          item.cancel === true || String(item.cancel).toUpperCase() === "T",
        cancelRemarks: item.cancelRemarks || "",

        screenName: item.screenName || "",
        screenCode: item.screenCode || "",

        orgId: item.orgId || null,
        financialYear: item.financialYear || "",

        details: Array.isArray(item.details) ? item.details : [],
        productionBulkIssueDetailsResponseDTO: Array.isArray(
          item.productionBulkIssueDetailsResponseDTO,
        )
          ? item.productionBulkIssueDetailsResponseDTO
          : [],
      }));

      transformedData.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));

      setItemData(transformedData);
    } catch (error) {
      console.error("Error loading production bulk issues:", error);
      setItemData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  /* Initial load + refresh button (which calls with no arguments) */
  const handleRefresh = useCallback(
    () =>
      loadItems(
        localStorage.getItem("orgId"),
        localStorage.getItem("branchId"),
      ),
    [loadItems],
  );

  useEffect(() => {
    handleRefresh();
  }, [handleRefresh]);

  const handleEdit = (item) => {
    onEdit(item);
  };

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* Refresh from the by-id API (same call the form uses); the list row
         is the fallback and fills any gaps. */
      try {
        if (row?.id) {
          const response = await productionBulkIssueAPI.getById(row.id);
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
          "Failed to fetch Production (Bulk) Issue by ID. Using list data:",
          error,
        );
      }

      /* Detail rows */
      const rawRows = firstNonEmptyArray(
        full.details,
        full.productionBulkIssueDetailsResponseDTO,
        full.productionBulkIssueDetails,
        full.productionBulkIssueDetailsDTO,
        full.itemDetails,
      );

      const items = rawRows.map((r) => {
        const availableQty = safeNum(r.availableQty);
        const indentRequiredQty = safeNum(
          r.indReqQty ?? r.indentReqQty ?? r.indentRequiredQty,
        );
        const pendingRaw =
          r.indPendQty ?? r.indPendingQty ?? r.indentPendingQty;
        const issueQty = safeNum(r.issueQty);
        const rate = safeNum(r.rate);

        return {
          itemCode: labelOf(r.item, "itemCode", "code") || safeStr(r.itemCode),
          itemDescription: safeStr(
            pick(labelOf(r.item, "itemDescription"), r.itemDescription),
          ),
          unit: safeStr(
            pick(
              labelOf(r.unit, "unitId", "unitName", "name"),
              r.unitDescription,
              r.unitLabel,
              r.unitCode,
            ),
          ),
          availableQty,
          indentRequiredQty,
          /* Pending = Available - Req., as the form computes */
          indentPendingQty: hasValue(pendingRaw)
            ? safeNum(pendingRaw)
            : availableQty - indentRequiredQty,
          issueQty,
          rate,
          amount: hasValue(r.amount) ? safeNum(r.amount) : issueQty * rate,
        };
      });

      const plantName =
        labelOf(full.branch, "branchName", "branchCode") || safeStr(full.plant);

      const result = generateProductionBulkIssuePDF({
        company: { name: plantName || "Production (Bulk) Issue" },

        issue: {
          issueNo: safeStr(pick(full.docId, full.issueNo)),
          date: pick(full.docDate, full.date),
          issueDate: full.issueDate,
          plantName,
          belongsTo: safeStr(full.belongsTo),
          type: safeStr(pick(full.type, full.issueType)),
          fgItemCode:
            labelOf(full.fgItem, "itemCode") || safeStr(full.fgItemCode),
          fgItemDescription:
            labelOf(full.fgItem, "itemDescription") ||
            safeStr(full.fgItemDescription),
          indentNo: safeStr(full.indentNo),
          purchaseMaterialRef: safeStr(full.purchaseMaterialRef),
          refNo: safeStr(pick(full.refNo, full.referenceNo)),
          fromLocation:
            labelOf(full.fromLocation, "locationName", "locationCode") ||
            safeStr(full.fromLocationName),
          toLocation:
            labelOf(full.toLocation, "locationName", "locationCode") ||
            safeStr(full.toLocationName),
        },

        items,

        /* The form's Remarks box is stored as cancelRemarks */
        summary: {
          remarks: safeStr(pick(full.cancelRemarks, full.remarks)),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Production (Bulk) Issue PDF");
      }
    } catch (error) {
      console.error("Production (Bulk) Issue PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  const columns = [
    {
      key: "issueNo",
      label: "Issue No",
      accessor: "issueNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "displayDate",
      label: "Date",
      accessor: "displayDate",
      type: "date",
    },
    { key: "plant", label: "Plant", accessor: "plant", type: "text" },
    {
      key: "belongsTo",
      label: "Belongs To",
      accessor: "belongsTo",
      type: "text",
    },
    {
      key: "fgItemCode",
      label: "FG Item Code",
      accessor: "fgItemCode",
      type: "text",
    },
    {
      key: "fgItemDescription",
      label: "FG Item Description",
      accessor: "fgItemDescription",
      type: "text",
    },
    {
      key: "indentNo",
      label: "Indent No",
      accessor: "indentNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "purchaseMaterialRef",
      label: "Purchase Material Ref",
      accessor: "purchaseMaterialRef",
      type: "text",
    },
    {
      key: "fromLocationName",
      label: "From Location",
      accessor: "fromLocationName",
      type: "text",
    },
    {
      key: "toLocationName",
      label: "To Location",
      accessor: "toLocationName",
      type: "text",
    },
    {
      key: "createdBy",
      label: "Created By",
      accessor: "createdBy",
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

  const searchFields = [
    "issueNo",
    "displayDate",
    "plant",
    "belongsTo",
    "fgItemCode",
    "fgItemDescription",
    "indentNo",
    "purchaseMaterialRef",
    "fromLocationName",
    "toLocationName",
    "createdBy",
  ];

  const filterOptions = [
    { value: "all", label: "All", field: null },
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
        title="Production (Bulk) Issue"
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
        emptyMessage="No Production (Bulk) Issues found"
        loadingMessage="Loading Production (Bulk) Issues..."
        enableRefresh={true}
        onRefresh={handleRefresh}
        enableExport={true}
        exportFileName="ProductionBulkIssues"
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

export default ProductionBulkIssueList;
