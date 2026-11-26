import { useCallback, useEffect, useState } from "react";
import stockTransferAPI from "../../../api/Inventory/stockTransferAPI";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import { toast } from "../../../utils/toast";
import generateStockTransferPDF from "./StockTransferPDF";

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

const extractList = (response) => {
  if (Array.isArray(response)) return response;

  const map = response?.paramObjectsMap || response?.data?.paramObjectsMap;

  const list =
    map?.stockTransferResponseVO ??
    Object.values(map || {}).find((v) => Array.isArray(v));

  return Array.isArray(list) ? list : [];
};

const extractRecord = (response) => {
  if (!response) return null;

  if (Array.isArray(response)) {
    return isObj(response[0]) ? response[0] : null;
  }

  const map = response?.paramObjectsMap || response?.data?.paramObjectsMap;

  if (map) {
    let record =
      map.stockTransferResponseVO ??
      map.stockTransferVO ??
      map.stockTransfer ??
      Object.values(map).find((v) => isObj(v));

    if (Array.isArray(record)) record = record[0];

    return isObj(record) ? record : null;
  }

  if (isObj(response?.data)) return response.data;

  return isObj(response) ? response : null;
};

const findArray = (data, exactKeys, regex) => {
  for (const key of exactKeys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  const found = Object.keys(data || {}).find(
    (key) => regex.test(key) && Array.isArray(data[key]),
  );

  return found ? data[found] : [];
};

const getPlantName = (value) => {
  if (isObj(value)) {
    return safeStr(pick(value.branchName, value.branchCode, value.plantName));
  }
  return safeStr(value);
};

const getLocationName = (value) => {
  if (isObj(value)) {
    return safeStr(pick(value.locationName, value.description, value.code));
  }
  return safeStr(value);
};

const formatAmount = (value) => safeNum(value).toFixed(2);

const getActiveStatus = (value) => {
  if (value === true || value === 1 || value === "1" || value === "Active") {
    return "Active";
  }
  return "Inactive";
};

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

const StockTransferList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [transferData, setTransferData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  /* ------------------------------------------------------------------------ */
  /* Load Stock Transfers                                                     */
  /* ------------------------------------------------------------------------ */

  const loadTransfers = useCallback(async () => {
    try {
      setLoading(true);

      if (!ORG_ID || !BRANCH_ID) {
        setTransferData([]);
        toast.error("Organization or Branch is missing");
        return;
      }

      const response = await stockTransferAPI.getStockTransferByOrgId(
        ORG_ID,
        BRANCH_ID,
      );

      console.log("Stock Transfer List Response:", response);

      const list = extractList(response);

      const transformed = list.map((item) => {
        const details = findArray(
          item,
          [
            "stockTransferDetailsResponseDTO",
            "stockTransferDetailsDTO",
            "stockTransferDetailsVO",
            "stockTransferDetailVO",
            "binTransferDetails",
            "details",
          ],
          /detail/i,
        );

        const totalQty = details.reduce((sum, d) => sum + safeNum(d.qty), 0);

        const totalAmount = details.reduce(
          (sum, d) => sum + safeNum(d.amount),
          0,
        );

        const itemCodes = details
          .map((d) => {
            const itemObj = isObj(d.item) ? d.item : null;
            return pick(itemObj?.itemCode, d.itemCode, d.item?.code);
          })
          .filter(Boolean)
          .join(", ");

        return {
          ...item,

          stockTransferNo: safeStr(pick(item.docId, item.stockTransferNo)),

          stockTransferDate: pick(item.docDate, item.stockTransferDate),

          fromPlantName: getPlantName(pick(item.branch, item.fromPlant)),

          toPlantName: getPlantName(pick(item.toBranch, item.toPlant)),

          fromLocationName: getLocationName(
            pick(item.fromLocation, item.fromLocationName),
          ),

          toLocationName: getLocationName(
            pick(item.toLocation, item.toLocationName),
          ),

          belongsTo: safeStr(item.belongsTo),

          reason: safeStr(item.reason),

          narration: safeStr(item.narration),

          financialYear: safeStr(
            pick(item.financialYear, localStorage.getItem("finYear")),
          ),

          itemCount: details.length,

          itemCodes,

          totalQty: formatAmount(totalQty),

          totalAmount: formatAmount(totalAmount),

          active: getActiveStatus(item.active),

          createdBy: safeStr(item.createdBy),

          _fullData: item,
        };
      });

      transformed.sort((a, b) => Number(b.id || 0) - Number(a.id || 0));

      setTransferData(transformed);
    } catch (error) {
      console.error("Failed to load stock transfers:", error);
      setTransferData([]);
      toast.error("Failed to fetch stock transfers");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers, refreshTrigger]);

  /* ------------------------------------------------------------------------ */
  /* PDF Preview                                                              */
  /* ------------------------------------------------------------------------ */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row?._fullData || row;

      /* Fetch latest record when the API supports it */
      try {
        const fetchById =
          stockTransferAPI.getStockTransferById ||
          stockTransferAPI.getStockTransferByIdAndOrgId;

        if (typeof fetchById === "function" && row.id) {
          const response = await fetchById(row.id);
          const record = extractRecord(response);

          if (record) {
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
          "Failed to fetch stock transfer by ID. Using list data:",
          error,
        );
      }

      /* Extract transfer details */
      const rawDetails = findArray(
        full,
        [
          "stockTransferDetailsResponseDTO",
          "stockTransferDetailsDTO",
          "stockTransferDetailsVO",
          "stockTransferDetailVO",
          "binTransferDetails",
          "details",
        ],
        /detail/i,
      );

      const items = rawDetails.map((d) => {
        const itemObj = isObj(d.item) ? d.item : null;

        const unitValue = pick(
          d.unit,
          d.primaryUnit,
          itemObj?.unit,
          itemObj?.uom,
        );

        const unit = isObj(unitValue)
          ? pick(
              unitValue.unitName,
              unitValue.primaryUnit,
              unitValue.name,
              unitValue.unit,
            )
          : unitValue;

        const qty = safeNum(pick(d.qty, d.transferQty, d.quantity));

        const rate = safeNum(d.rate);

        return {
          itemCode: safeStr(pick(itemObj?.itemCode, d.itemCode, itemObj?.code)),

          itemDescription: safeStr(
            pick(
              itemObj?.itemDescription,
              d.itemDescription,
              d.description,
              itemObj?.description,
            ),
          ),

          unit: safeStr(unit),

          availableQty: safeNum(
            pick(d.availableQty, d.availableStock, d.bookStock),
          ),

          qty,

          rate,

          amount: safeNum(pick(d.amount, qty * rate)),
        };
      });

      const transferNo = safeStr(pick(full.docId, full.stockTransferNo));

      const result = generateStockTransferPDF({
        company: {
          name:
            safeStr(
              isObj(full.branch) ? full.branch.branchName : full.companyName,
            ) || "Stock Transfer",
        },

        transfer: {
          stockTransferNo: transferNo,

          stockTransferDate: pick(full.docDate, full.stockTransferDate),

          belongsTo: safeStr(full.belongsTo),

          fromPlantName: getPlantName(
            pick(full.branch, full.fromPlant, full.fromPlantName),
          ),

          toPlantName: getPlantName(
            pick(full.toBranch, full.toPlant, full.toPlantName),
          ),

          fromLocationName: getLocationName(
            pick(full.fromLocation, full.fromLocationName),
          ),

          toLocationName: getLocationName(
            pick(full.toLocation, full.toLocationName),
          ),

          reason: safeStr(full.reason),

          financialYear: safeStr(
            pick(full.financialYear, localStorage.getItem("finYear")),
          ),
        },

        items,

        summary: {
          narration: safeStr(full.narration),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Stock Transfer PDF");
      }
    } catch (error) {
      console.error("Stock Transfer PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  /* ------------------------------------------------------------------------ */
  /* Table Columns                                                            */
  /* ------------------------------------------------------------------------ */

  const columns = [
    {
      key: "stockTransferNo",
      label: "Stock Transfer No",
      accessor: "stockTransferNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "stockTransferDate",
      label: "Stock Transfer Date",
      accessor: "stockTransferDate",
      type: "date",
    },
    {
      key: "fromPlantName",
      label: "From Plant",
      accessor: "fromPlantName",
      type: "text",
    },
    {
      key: "toPlantName",
      label: "To Plant",
      accessor: "toPlantName",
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
      key: "belongsTo",
      label: "Belongs To",
      accessor: "belongsTo",
      type: "text",
    },
    {
      key: "reason",
      label: "Reason",
      accessor: "reason",
      type: "text",
    },
    {
      key: "itemCount",
      label: "Items",
      accessor: "itemCount",
      type: "text",
    },
    {
      key: "totalQty",
      label: "Total Transfer Qty",
      accessor: "totalQty",
      type: "text",
      align: "right",
    },
    {
      key: "totalAmount",
      label: "Total Amount",
      accessor: "totalAmount",
      type: "text",
      align: "right",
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

  /* ------------------------------------------------------------------------ */
  /* Search                                                                   */
  /* ------------------------------------------------------------------------ */

  const searchFields = [
    "stockTransferNo",
    "fromPlantName",
    "toPlantName",
    "fromLocationName",
    "toLocationName",
    "belongsTo",
    "reason",
    "createdBy",
  ];

  /* ------------------------------------------------------------------------ */
  /* Filters                                                                  */
  /* ------------------------------------------------------------------------ */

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

  /* ------------------------------------------------------------------------ */
  /* Render                                                                   */
  /* ------------------------------------------------------------------------ */

  return (
    <>
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="Stock Transfer"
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
          emptyMessage="No Stock Transfers found"
          loadingMessage="Loading Stock Transfers..."
          enableRefresh={true}
          onRefresh={loadTransfers}
          enableExport={true}
          exportFileName="StockTransfers"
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

export default StockTransferList;
