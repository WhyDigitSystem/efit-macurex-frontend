// src/components/Inventory/PhysicalStockReconciliation/PhysicalStockReconciliationList.jsx

import { useCallback, useEffect, useState } from "react";
import physicalStockReconciliationAPI from "../../../api/Inventory/physicalStockReconciliationAPI";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import { toast } from "../../../utils/toast";
import generatePhysicalStockReconciliationPDF from "./PhysicalStockReconciliationPDF";

const isObj = (v) => v !== null && typeof v === "object";

const formatAmount = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : "0.00";
};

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

const pick = (...values) => {
  for (const v of values) {
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return "";
};

/* Unit can be an object or a plain text */
const unitText = (u) =>
  isObj(u)
    ? String(pick(u.unitName, u.primaryUnit, u.name, u.unit))
    : String(u ?? "");

/* The API may return the array directly or inside paramObjectsMap */
const extractList = (response) => {
  if (Array.isArray(response)) return response;

  const map = response?.paramObjectsMap || response?.data?.paramObjectsMap;

  const list =
    map?.physicalStockReConcilationVO ??
    Object.values(map || {}).find((v) => Array.isArray(v));

  return Array.isArray(list) ? list : [];
};

/* The by-id API may return the record, a one-item array, or a paramObjectsMap */
const extractRecord = (response) => {
  if (!response) return null;

  if (Array.isArray(response)) {
    return isObj(response[0]) ? response[0] : null;
  }

  const map = response?.paramObjectsMap || response?.data?.paramObjectsMap;

  if (map) {
    let record =
      map.physicalStockReConcilationVO ??
      map.physicalStockReconciliationVO ??
      map.physicalStockReConcilation ??
      map.physicalStockReconciliation ??
      Object.values(map).find((v) => isObj(v));

    if (Array.isArray(record)) record = record[0];

    return isObj(record) ? record : null;
  }

  if (isObj(response?.data) && !Array.isArray(response.data)) {
    return response.data;
  }

  return isObj(response) ? response : null;
};

const findArray = (d, exactKeys, regex) => {
  for (const key of exactKeys) {
    if (Array.isArray(d[key]) && d[key].length) return d[key];
  }

  const found = Object.keys(d).find(
    (key) => regex.test(key) && Array.isArray(d[key]) && d[key].length,
  );

  return found ? d[found] : [];
};

const approvalClasses = {
  Approved:
    "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  Rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  Pending:
    "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
};

const PhysicalStockReconciliationList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [reconciliationData, setReconciliationData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  const loadReconciliations = useCallback(async () => {
    try {
      setLoading(true);

      if (!ORG_ID || !BRANCH_ID) {
        setReconciliationData([]);
        toast.error("Organization or Branch is missing");
        return;
      }

      const response =
        await physicalStockReconciliationAPI.getReconciliationByOrgId(
          ORG_ID,
          BRANCH_ID,
        );

      const list = extractList(response);

      const transformed = list.map((item) => {
        const details = Array.isArray(
          item.physicalStockReConcilationDetailsResponseDTO,
        )
          ? item.physicalStockReConcilationDetailsResponseDTO
          : [];

        const totalAmount = details.reduce(
          (sum, d) => sum + (Number(d.amount) || 0),
          0,
        );

        const itemCodes = details
          .map((d) => (isObj(d.item) ? d.item.itemCode : d.item))
          .filter(Boolean)
          .join(", ");

        return {
          /* keep everything untouched so the edit form gets the real objects */
          ...item,

          /* display-only fields */
          plantName: isObj(item.branch)
            ? item.branch.branchName || item.branch.branchCode || ""
            : String(item.branch ?? ""),

          locationTypeName: isObj(item.locationType)
            ? item.locationType.description || item.locationType.code || ""
            : String(item.locationType ?? ""),

          locationName: isObj(item.location)
            ? item.location.locationName || ""
            : String(item.location ?? ""),

          preparedByName: isObj(item.preparedBy)
            ? item.preparedBy.employeeName || item.preparedBy.employeeCode || ""
            : String(item.preparedBy ?? ""),

          itemCount: details.length,

          itemCodes,

          totalAmount: formatAmount(totalAmount),

          approvalStatus: isObj(item.approvedByPM)
            ? item.approvedByPM.employeeName || ""
            : item.approvedByPM || "Pending",

          timeShort: String(item.time || "").slice(0, 5),
        };
      });

      transformed.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));

      setReconciliationData(transformed);
    } catch (error) {
      console.error("Failed to load physical stock reconciliations:", error);
      setReconciliationData([]);
      toast.error("Failed to fetch physical stock reconciliations");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadReconciliations();
  }, [loadReconciliations, refreshTrigger]);

  /* ---------------------------------------------------------------------- */
  /* PDF Download                                                            */
  /* ---------------------------------------------------------------------- */

  const handleDownloadPDF = async (row) => {
    try {
      // Use the full record when the by-id API is available; otherwise the
      // list row (it already carries the details array)
      let full = row;

      try {
        const fetchById =
          physicalStockReconciliationAPI.getReconciliationById ||
          physicalStockReconciliationAPI.getPhysicalStockReconciliationById;

        if (typeof fetchById === "function") {
          const record = extractRecord(await fetchById(row.id));

          if (record) {
            const nonNull = Object.fromEntries(
              Object.entries(record).filter(
                ([, v]) => v !== null && v !== undefined,
              ),
            );
            full = { ...row, ...nonNull };
          }
        }
      } catch (error) {
        console.error("Failed to load record by id, using list row:", error);
      }

      const rawDetails = findArray(
        full,
        [
          "physicalStockReConcilationDetailsResponseDTO",
          "physicalStockReConcilationDetailsDTO",
          "physicalStockReConcilationDetailsVO",
          "physicalStockReconciliationDetailsVO",
          "physicalStockReconciliationDetailsDTO",
          "details",
        ],
        /detail/i,
      );

      const items = rawDetails.map((d) => {
        const itemObj = isObj(d.item) ? d.item : null;

        const bookStock = safeNum(pick(d.bookStock, d.bookQty));
        const actualQty = safeNum(pick(d.actualQty, d.actualStock));
        const rate = safeNum(d.rate);

        return {
          itemCode: safeStr(pick(itemObj?.itemCode, d.itemCode, itemObj?.code)),
          itemDescription: safeStr(
            pick(itemObj?.itemDescription, d.itemDescription, d.description),
          ),
          unit: safeStr(unitText(pick(d.unit, itemObj?.unit, itemObj?.uom))),
          bookStock,
          actualQty,
          // saved values if present, otherwise derived
          difference: safeNum(pick(d.difference, actualQty - bookStock)),
          lcRate: safeNum(d.lcRate),
          rate,
          reasonCode: safeStr(d.reasonCode),
          amount: safeNum(pick(d.amount, actualQty * rate)),
        };
      });

      const approvalStatus = isObj(full.approvedByPM)
        ? safeStr(full.approvedByPM.employeeName)
        : safeStr(full.approvedByPM) || "Pending";

      const result = generatePhysicalStockReconciliationPDF({
        company: {
          name:
            safeStr(isObj(full.branch) ? full.branch.branchName : "") ||
            "Company Name",
        },
        recon: {
          docId: safeStr(pick(full.docId, full.docNo)),
          docDate: full.docDate || "",
          time: safeStr(full.time).slice(0, 5),
          plantName: safeStr(
            isObj(full.branch)
              ? pick(full.branch.branchName, full.branch.branchCode)
              : full.plantName || full.branch,
          ),
          locationTypeName: safeStr(
            isObj(full.locationType)
              ? pick(full.locationType.description, full.locationType.code)
              : full.locationTypeName || full.locationType,
          ),
          locationName: safeStr(
            isObj(full.location)
              ? full.location.locationName
              : full.locationName || full.location,
          ),
          refNo: safeStr(full.refNo),
          refDate: full.refDate || "",
          belongsTo: safeStr(pick(full.belongsTo, full.belongTo)),
          financialYear: safeStr(
            pick(full.financialYear, localStorage.getItem("finYear")),
          ),
          approvalStatus,
        },
        items,
        summary: {
          narration: safeStr(full.narration),
          preparedBy: safeStr(
            isObj(full.preparedBy)
              ? pick(full.preparedBy.employeeName, full.preparedBy.employeeCode)
              : full.preparedByName || "",
          ),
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

  /* ---------------------------------------------------------------------- */
  /* Columns                                                                 */
  /* ---------------------------------------------------------------------- */

  const columns = [
    {
      key: "docId",
      label: "Doc No.",
      accessor: "docId",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Doc. Date",
      accessor: "docDate",
      type: "date",
    },
    {
      key: "timeShort",
      label: "Time",
      accessor: "timeShort",
      type: "text",
    },
    {
      key: "plantName",
      label: "Plant",
      accessor: "plantName",
      type: "text",
    },
    {
      key: "locationTypeName",
      label: "Location Type",
      accessor: "locationTypeName",
      type: "text",
    },
    {
      key: "locationName",
      label: "Location",
      accessor: "locationName",
      type: "text",
    },
    {
      key: "refNo",
      label: "Ref. No",
      accessor: "refNo",
      type: "text",
    },
    {
      key: "refDate",
      label: "Ref. Date",
      accessor: "refDate",
      type: "date",
    },
    {
      key: "belongsTo",
      label: "Belongs To",
      accessor: "belongsTo",
      type: "text",
    },
    {
      key: "itemCodes",
      label: "Items",
      accessor: "itemCodes",
      type: "text",
    },
    {
      key: "totalAmount",
      label: "Total Amount",
      accessor: "totalAmount",
      type: "text",
      align: "right",
    },
    {
      key: "preparedByName",
      label: "Prepared By",
      accessor: "preparedByName",
      type: "text",
      render: (value) => (
        <span className="text-xs text-gray-900 dark:text-white">
          {value || "-"}
        </span>
      ),
    },
    {
      key: "approvalStatus",
      label: "Approved By PM",
      accessor: "approvalStatus",
      type: "text",
      render: (value) => (
        <span
          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
            approvalClasses[value] ||
            "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200"
          }`}
        >
          {value || "-"}
        </span>
      ),
    },
    {
      key: "narration",
      label: "Narration",
      accessor: "narration",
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
    "plantName",
    "locationTypeName",
    "locationName",
    "refNo",
    "belongsTo",
    "itemCodes",
    "preparedByName",
    "approvalStatus",
    "narration",
    "createdBy",
  ];

  const filterOptions = [
    { value: "all", label: "All", field: null },
    {
      value: "pending",
      label: "Pending",
      field: "approvalStatus",
      filterValue: "Pending",
      activeValue: "Pending",
    },
    {
      value: "approved",
      label: "Approved",
      field: "approvalStatus",
      filterValue: "Approved",
      activeValue: "Approved",
    },
    {
      value: "rejected",
      label: "Rejected",
      field: "approvalStatus",
      filterValue: "Rejected",
      activeValue: "Rejected",
    },
    {
      value: "active",
      label: "Active",
      field: "active",
      filterValue: "Active",
      activeValue: "Active",
    },
    {
      value: "inactive",
      label: "Inactive",
      field: "active",
      filterValue: "Inactive",
      activeValue: "Inactive",
    },
  ];

  return (
    <>
      <CommonListViewTable
        title="Physical Stock Re-Conciliation"
        data={reconciliationData}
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
        emptyMessage="No Physical Stock Reconciliations found"
        loadingMessage="Loading Physical Stock Reconciliations..."
        enableRefresh={true}
        onRefresh={loadReconciliations}
        enableExport={true}
        exportFileName="PhysicalStockReconciliations"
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
    </>
  );
};

export default PhysicalStockReconciliationList;
