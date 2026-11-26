import { useCallback, useEffect, useState } from "react";

import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import openingStockEntryAPI from "../../../api/Inventory/openingStockEntryAPI";
import itemAPI from "../../../api/itemAPI";
import { toast } from "../../../utils/toast";
import generateOpeningStockEntryPDF from "./OpeningStockEntryPDF";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const isObj = (v) => v !== null && typeof v === "object";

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

/* Value of the first exact key with a primitive value, else first key matching the pattern */
const pickKey = (obj, exactKeys, regex) => {
  if (!isObj(obj)) return "";

  const usable = (v) => v !== undefined && v !== null && v !== "" && !isObj(v);

  for (const key of exactKeys) {
    if (usable(obj[key])) return obj[key];
  }

  if (regex) {
    const found = Object.keys(obj).find(
      (key) => regex.test(key) && usable(obj[key]),
    );
    if (found) return obj[found];
  }

  return "";
};

const getItemCode = (item) => {
  if (!item) return "";

  if (typeof item === "string") {
    return item;
  }

  return item?.itemCode || item?.code || item?.item_code || "";
};

const getItemDescription = (item) => {
  if (!item || typeof item === "string") {
    return "";
  }

  return (
    item?.itemDescription ||
    item?.description ||
    item?.itemName ||
    item?.name ||
    ""
  );
};

/* Unit can be an object, an id or a plain text */
const unitText = (u) => {
  if (isObj(u)) {
    return String(
      pick(u.unitName, u.primaryUnit, u.name, u.unit, u.unitId, u.id),
    );
  }
  return String(u ?? "");
};

const getItemUnit = (item) => {
  if (!isObj(item)) return "";

  const direct = unitText(
    pick(
      item.unit,
      item.primaryUnits,
      item.primaryUnit,
      item.uom,
      item.unitName,
      item.unitId,
    ),
  );

  if (direct) return direct;

  const key = Object.keys(item).find(
    (k) => /unit|uom/i.test(k) && item[k] !== null && item[k] !== "",
  );

  return key ? unitText(item[key]) : "";
};

/* getById may return the record, a one-item array, or a raw paramObjectsMap */
const extractRecord = (response) => {
  if (!response) return null;

  if (Array.isArray(response)) {
    return isObj(response[0]) ? response[0] : null;
  }

  const map = response?.paramObjectsMap || response?.data?.paramObjectsMap;

  if (map) {
    let record =
      map.openStockEntryResponseVO ??
      map.openStockEntryVO ??
      map.openStockEntry ??
      Object.values(map).find((v) => isObj(v));

    if (Array.isArray(record)) record = record[0];

    return isObj(record) ? record : null;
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

const QTY_KEYS = [
  "quantity",
  "qty",
  "openingQty",
  "openQty",
  "openingQuantity",
  "stockQty",
  "stockQuantity",
];
const RATE_KEYS = ["rate", "unitRate", "itemRate", "price", "unitPrice"];
const AMOUNT_KEYS = ["amount", "totalAmount", "value", "stockValue"];

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

const OpeningStockEntryList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [stockData, setStockData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId"));

  const BRANCH_ID = Number(localStorage.getItem("branchId"));

  /* ---------------------------------------------------------------------- */
  /* Load Opening Stock Entries                                             */
  /* ---------------------------------------------------------------------- */

  const loadStockEntries = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      console.warn("Opening Stock Entry: orgId or branchId missing");

      setStockData([]);

      return;
    }

    try {
      setLoading(true);

      const response = await openingStockEntryAPI.getByOrgId(ORG_ID, BRANCH_ID);

      // API already returns an array
      const list = Array.isArray(response) ? response : [];

      const transformedList = list.map((row) => {
        const item = row?.item;

        const itemCode =
          getItemCode(item) || row?.itemCode || row?.item_code || "";

        const itemDescription =
          getItemDescription(item) ||
          row?.itemDescription ||
          row?.itemDesc ||
          row?.description ||
          "";

        const quantity = row?.qty ?? row?.quantity ?? "";

        return {
          // keep the original backend response
          ...row,

          id: row?.id ?? "",

          branchId: row?.branch?.id ?? row?.branchId ?? null,
          branchCode: row?.branch?.branchCode || row?.branchCode || "",
          branchName: row?.branch?.branchName || row?.branchName || "",

          asOnDate: row?.asOnDate || "",
          docDate: row?.docDate || "",
          docId: row?.docId || "",

          locationId: row?.location?.id ?? row?.locationId ?? null,
          locationName:
            row?.location?.locationName ||
            row?.location?.name ||
            row?.locationName ||
            "",

          itemId: row?.item?.id ?? row?.itemId ?? null,
          itemCode,
          itemDescription,

          unit:
            row?.unit?.unitName ||
            row?.unit?.name ||
            row?.unitName ||
            row?.unit ||
            "",

          quantity,
          rate: row?.rate ?? "",
          amount: row?.amount ?? "",
          remarks: row?.remarks || "",
          active: Boolean(row?.active),
          orgId: row?.orgId ?? null,
          createdBy: row?.createdBy || "",
          cancelRemarks: row?.cancelRemarks || "",
        };
      });

      const sortedList = [...transformedList].sort(
        (a, b) => Number(b?.id || 0) - Number(a?.id || 0),
      );

      setStockData(sortedList);
    } catch (error) {
      console.error("Failed to load Opening Stock Entry:", error);

      console.error("Error response:", error?.response?.data);

      setStockData([]);

      toast.error("Failed to fetch Opening Stock Entry records");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadStockEntries();
  }, [loadStockEntries, refreshTrigger]);

  /* ---------------------------------------------------------------------- */
  /* PDF Download                                                           */
  /* ---------------------------------------------------------------------- */

  const handleDownloadPDF = async (row) => {
    try {
      // Fetch the full record; fall back to the list row for anything missing
      let full = row;

      try {
        const response = await openingStockEntryAPI.getById(row.id);
        const record = extractRecord(response);

        if (record) {
          const nonNull = Object.fromEntries(
            Object.entries(record).filter(
              ([, v]) => v !== null && v !== undefined,
            ),
          );
          full = { ...row, ...nonNull };
        }
      } catch (error) {
        console.error("Failed to load entry by id, using list row:", error);
      }

      /* Header + details array, or a flat record with a single item */
      const rawDetails = findArray(
        full,
        [
          "openStockEntryDetailsResponseDTO",
          "openStockEntryDetailsVO",
          "openStockEntryDetailsDTO",
          "openingStockEntryDetailsVO",
          "stockDetails",
          "stockDetailList",
          "openStockEntryDetails",
          "details",
        ],
        /detail/i,
      );

      const sources = rawDetails.length ? rawDetails : [full];

      const items = await Promise.all(
        sources.map(async (src) => {
          let item = isObj(src.item)
            ? src.item
            : isObj(full.item)
              ? full.item
              : null;

          let itemCode = safeStr(
            pick(
              getItemCode(item),
              typeof src.item === "string" ? src.item : "",
              src.itemCode,
              full.itemCode,
            ),
          );

          let itemDescription = safeStr(
            pick(
              getItemDescription(item),
              src.itemDescription,
              src.itemDesc,
              src.description,
              full.itemDescription,
            ),
          );

          let unit = safeStr(
            pick(
              getItemUnit(item),
              getItemUnit(src),
              typeof full.unit === "string" ? full.unit : getItemUnit(full),
            ),
          );

          // Unit / description missing → look the item up in the item master
          const itemId = pick(item?.id, item?.itemId, src.itemId, full.itemId);

          if ((!unit || !itemDescription) && /^\d+$/.test(String(itemId))) {
            try {
              const fetched = await itemAPI.getItemById(itemId);

              if (isObj(fetched)) {
                itemCode = itemCode || safeStr(getItemCode(fetched));
                itemDescription =
                  itemDescription || safeStr(getItemDescription(fetched));
                unit = unit || safeStr(getItemUnit(fetched));
              }
            } catch (error) {
              console.error("Failed to load item for PDF:", error);
            }
          }

          const quantity = safeNum(
            pick(
              pickKey(src, QTY_KEYS, /qty|quantity/i),
              pickKey(full, QTY_KEYS, /qty|quantity/i),
            ),
          );

          const rate = safeNum(
            pick(
              pickKey(src, RATE_KEYS, /^(.*rate|price)$/i),
              pickKey(full, RATE_KEYS, /^(.*rate|price)$/i),
            ),
          );

          // saved amount if present, otherwise Qty x Rate
          const amount = safeNum(
            pick(
              pickKey(src, AMOUNT_KEYS, /amount/i),
              pickKey(full, AMOUNT_KEYS, /amount/i),
              quantity * rate,
            ),
          );

          return { itemCode, itemDescription, unit, quantity, rate, amount };
        }),
      );

      const active =
        full.active === true ||
        full.active === "Yes" ||
        full.active === "Active";

      const result = generateOpeningStockEntryPDF({
        company: {
          name:
            safeStr(
              isObj(full.branch) ? full.branch.branchName : full.branchName,
            ) || "Company Name",
        },
        entry: {
          docId: safeStr(pick(full.docId, full.docNo)),
          docDate: full.docDate || "",
          asOnDate: full.asOnDate || "",
          plantName: safeStr(
            pick(
              isObj(full.branch) ? full.branch.branchName : "",
              full.branchName,
              full.branchCode,
            ),
          ),
          locationName: safeStr(
            pick(
              isObj(full.location) ? full.location.locationName : "",
              full.locationName,
            ),
          ),
          financialYear: safeStr(
            pick(full.financialYear, localStorage.getItem("finYear")),
          ),
          statusLabel: active ? "Active" : "Inactive",
        },
        items,
        summary: { remarks: safeStr(full.remarks) },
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
  /* Columns                                                                */
  /* ---------------------------------------------------------------------- */

  const columns = [
    {
      key: "id",
      label: "ID",
      accessor: (row) => row?.id ?? "",
      type: "text",
    },

    {
      key: "branchName",
      label: "Plant",
      accessor: (row) => row?.branchName || row?.branchCode || "",
      type: "text",
    },

    {
      key: "asOnDate",
      label: "As On Date",
      accessor: (row) => String(row?.asOnDate || "").slice(0, 10),
      type: "text",
    },

    {
      key: "locationName",
      label: "Location",
      accessor: (row) => row?.locationName || "",
      type: "text",
    },

    // {
    //   key: "quantity",
    //   label: "Qty",
    //   accessor: (row) => row?.quantity ?? "",
    //   type: "text",
    // },

    {
      key: "rate",
      label: "Rate",
      accessor: (row) => row?.rate ?? "",
      type: "text",
    },

    {
      key: "amount",
      label: "Amount",
      accessor: (row) => row?.amount ?? "",
      type: "text",
    },

    {
      key: "remarks",
      label: "Remarks",
      accessor: (row) => row?.remarks || "",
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
            "bg-green-100 text-green-700 " +
            "dark:bg-green-900/30 " +
            "dark:text-green-300",
        },

        Inactive: {
          label: "Inactive",
          className:
            "bg-red-100 text-red-700 " +
            "dark:bg-red-900/30 " +
            "dark:text-red-300",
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
    "id",
    "docId",
    "branchName",
    "branchCode",
    "locationName",
    "itemCode",
    "itemDescription",
    "asOnDate",
    "docDate",
    "quantity",
    "rate",
    "amount",
    "remarks",
  ];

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

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <>
      <CommonListViewTable
        title="Opening Stock Entry"
        data={stockData}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        filterOptions={filterOptions}
        defaultFilter="all"
        filterInHeader={true}
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={onEdit}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Opening Stock Entry records found"
        loadingMessage="Loading Opening Stock Entry..."
        enableRefresh={true}
        onRefresh={loadStockEntries}
        enableExport={true}
        exportFileName="OpeningStockEntry"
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

export default OpeningStockEntryList;
