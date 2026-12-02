import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import fgTransferSlipAPI from "../../../api/Production/fgTransferSlipAPI";
import { useToast } from "../../Toast/ToastContext";
import generateFGTransferSlipPDF from "./FGTransferSlipPDF";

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

const FGTransferSlipList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [transferData, setTransferData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const { addToast } = useToast();

  const ORG_ID = Number(localStorage.getItem("orgId"));
  const BRANCH_ID = Number(localStorage.getItem("branchId"));

  const loadTransferSlips = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      setTransferData([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const list = await fgTransferSlipAPI.getFGTransferSlipByOrgId(
        BRANCH_ID,
        ORG_ID,
      );

      const sorted = (list || []).sort(
        (a, b) => Number(b.id || 0) - Number(a.id || 0),
      );

      setTransferData(sorted);
    } catch (error) {
      console.error("Failed to load FG transfer slips:", error);
      addToast("Failed to fetch FG transfer slips", "error");
      setTransferData([]);
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID, addToast]);

  useEffect(() => {
    loadTransferSlips();
  }, [loadTransferSlips, refreshTrigger]);

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row does not carry the detail rows, so fetch the full record. */
      try {
        if (row?.id) {
          const response = await fgTransferSlipAPI.getById(row.id);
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
          "Failed to fetch FG transfer slip by ID. Using list data:",
          error,
        );
      }

      /* Transfer detail rows */
      const rawRows = Array.isArray(full.fgTransferSlipDetailsResponseDTO)
        ? full.fgTransferSlipDetailsResponseDTO
        : [];

      const items = rawRows.map((r) => ({
        itemCode: labelOf(r.item, "itemCode", "code"),
        itemDescription: labelOf(r.item, "itemDescription", "description"),
        unit: labelOf(r.unit, "unitId", "unitName", "name"),
        bomQty: safeNum(r.bomQty),
        availableStock: safeNum(r.availableStock),
        consumptionAsPerBom: safeNum(r.consumptionAsPerBom),
        wastageQty: safeNum(r.wastageQty),
        consumedQty: safeNum(r.consumedQty),
        rate: safeNum(r.rate),
        value: safeNum(r.value),
        scrapId: labelOf(r.scrap, "itemCode", "code", "itemDescription", "id"),
        scrapQty: safeNum(r.scrapQty),
        scrapUnit: labelOf(r.scrapUnit, "unitId", "unitName", "name"),
        scrapTotal: safeNum(r.scrapTotal),
      }));

      const plantName = labelOf(full.branch, "branchName", "branchCode");

      const result = generateFGTransferSlipPDF({
        company: { name: plantName || "FG Transfer Slip" },

        slip: {
          transferNo: safeStr(pick(full.transferNo, full.docId)),
          transferDate: pick(full.transferDate, full.docDate),
          plantName,
          belongsTo: safeStr(full.belongsTo),
          fromLocation: labelOf(
            full.fromLocation,
            "locationName",
            "locationCode",
          ),
          toLocation: labelOf(full.toLocation, "locationName", "locationCode"),
          scrapLocation: labelOf(
            full.scrapLocation,
            "locationName",
            "locationCode",
          ),
          rate: safeNum(full.rate),
          fgItemCode: labelOf(full.fgItem, "itemCode"),
          fgItemDescription: labelOf(full.fgItem, "itemDescription"),
          bomId: labelOf(full.bom, "docId", "id"),
          scheduleNo: safeStr(full.scheduleNo),
          scheduleDate: full.scheduleDate,
          scheduledQty: safeNum(full.scheduledQty),
          qtyForInspection: safeNum(full.qtyForInspection),
          customerCode: labelOf(full.customer, "customerCode"),
          customerName: labelOf(full.customer, "customerName"),
        },

        items,

        summary: {
          totalQty:
            full.totalQty !== undefined &&
            full.totalQty !== null &&
            full.totalQty !== ""
              ? safeNum(full.totalQty)
              : undefined,
          remarks: safeStr(full.remarks),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        addToast("Failed to generate FG Transfer Slip PDF", "error");
      }
    } catch (error) {
      console.error("FG Transfer Slip PDF generation failed:", error);
      addToast(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
        "error",
      );
    }
  };

  const columns = [
    {
      key: "transferNo",
      label: "Transfer No",
      accessor: (row) => row.transferNo || row.docId || "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "transferDate",
      label: "Transfer Date",
      accessor: (row) => row.transferDate || row.docDate || "-",
      type: "date",
    },
    {
      key: "branchName",
      label: "Plant",
      accessor: (row) => row.branch?.branchName || "-",
      type: "text",
    },
    {
      key: "fromLocation",
      label: "From Location",
      accessor: (row) => row.fromLocation?.locationName || "-",
      type: "text",
    },
    {
      key: "toLocation",
      label: "To Location",
      accessor: (row) => row.toLocation?.locationName || "-",
      type: "text",
    },
    {
      key: "fgItemCode",
      label: "FG Item",
      accessor: (row) =>
        row.fgItem?.itemCode
          ? `${row.fgItem.itemCode} - ${row.fgItem.itemDescription || ""}`
          : "-",
      type: "text",
    },
    {
      key: "customerName",
      label: "Customer",
      accessor: (row) => row.customer?.customerName || "-",
      type: "text",
    },
    {
      key: "scheduledQty",
      label: "Scheduled Qty",
      accessor: (row) => row.scheduledQty ?? "-",
      type: "text",
      align: "right",
    },
    {
      key: "totalQty",
      label: "Total Qty",
      accessor: (row) => row.totalQty ?? "-",
      type: "text",
      align: "right",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) =>
        row.active === "Active" || row.active === true ? "Active" : "Inactive",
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

  const searchFields = ["transferNo", "fgItem.itemCode", "scheduleNo"];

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
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="FG Transfer Slip"
          data={transferData}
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
          emptyMessage="No FG Transfer Slips found"
          loadingMessage="Loading FG Transfer Slips..."
          enableRefresh={true}
          onRefresh={loadTransferSlips}
          enableExport={true}
          exportFileName="FGTransferSlips"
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

export default FGTransferSlipList;
