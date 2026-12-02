import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import stockOrderAPI from "../../../api/Production/stockOrderAPI";
import { toast } from "../../../utils/toast";
import generateStockOrderPDF from "./StockOrderPDF";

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

const StockOrderList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const data = await stockOrderAPI.getByOrgId(ORG_ID, BRANCH_ID);
      const sorted = [...data].sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(sorted);
    } catch (error) {
      console.error("Failed to fetch Stock Order records:", error);
      setRecords([]);
      toast.error("Failed to fetch Stock Orders");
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

      /* The list row does not carry the detail rows, so fetch the full record. */
      try {
        if (row?.id) {
          const response = await stockOrderAPI.getById(row.id);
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
          "Failed to fetch Stock Order by ID. Using list data:",
          error,
        );
      }

      /* Stock detail rows */
      const rawRows = full.details || full.stockDetails || [];

      const items = (Array.isArray(rawRows) ? rawRows : []).map((r) => {
        const requiredQty = safeNum(r.requiredQty);
        const rate = safeNum(r.rate);
        return {
          itemCode: labelOf(r.item, "itemCode", "code"),
          itemDescription: safeStr(
            pick(
              labelOf(r.item, "itemDescription", "itemName"),
              r.itemDescription,
            ),
          ),
          unit: labelOf(r.unit, "unitId", "unitName", "name"),
          requiredQty,
          rate,
          amount:
            r.amount !== undefined && r.amount !== null && r.amount !== ""
              ? safeNum(r.amount)
              : requiredQty * rate,
        };
      });

      const plantName = labelOf(full.branch, "branchName", "branchCode");

      const result = generateStockOrderPDF({
        company: { name: plantName || "Stock Order" },

        order: {
          stockOrderNo: safeStr(pick(full.docId, full.stockOrderNo)),
          date: pick(full.docDate, full.date),
          plantName,
          financialYear: safeStr(full.financialYear),
        },

        items,

        summary: {
          totalAmount:
            full.totalAmount !== undefined &&
            full.totalAmount !== null &&
            full.totalAmount !== ""
              ? safeNum(full.totalAmount)
              : undefined,
          remarks: safeStr(full.remarks),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Stock Order PDF");
      }
    } catch (error) {
      console.error("Stock Order PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  const columns = [
    {
      key: "docId",
      label: "Stock Order No",
      accessor: (row) => row.docId || row.stockOrderNo || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "financialYear",
      label: "Financial Year",
      accessor: (row) => row.financialYear || "",
      type: "text",
    },
    {
      key: "totalAmount",
      label: "Total Amount",
      accessor: (row) => row.totalAmount ?? 0,
      type: "text",
    },
    {
      key: "active",
      label: "Active",
      accessor: (row) => (row.active === false ? "No" : "Yes"),
      type: "text",
    },
    {
      key: "actions",
      label: "Actions",
      type: "actions",
      align: "center",
      width: "120px",
    },
  ];

  const searchFields = ["docId", "financialYear", "totalAmount", "active"];

  return (
    <>
      <CommonListViewTable
        title="Stock Order"
        data={records}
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
        emptyMessage="No Stock Orders found"
        loadingMessage="Loading Stock Orders..."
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

export default StockOrderList;
