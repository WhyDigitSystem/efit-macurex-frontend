import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";

import branchAPI from "../../../api/branchAPI";
import itemAPI from "../../../api/itemAPI";
import locationMasterAPI from "../../../api/locationMasterAPI";
import unitMasterAPI from "../../../api/unitAPI";
import productionTransferSlipAPI from "../../../api/Production/productionTransferSlipAPI";
import { useToast } from "../../Toast/ToastContext";
import generateProductionTransferSlipPDF from "./ProductionTransferSlipPDF";

// ============================================================
// HELPERS
// ============================================================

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

/* Detail rows can come back under different keys depending on the backend VO. */
const pickDetailRows = (slip) => {
  const candidates = [
    slip?.productionTransferSlipDetailsResponseDTO,
    slip?.productionTransferSlipDetailsVO,
    slip?.productionTransferSlipDetailsVOs,
    slip?.productionTransferSlipDetails,
    slip?.productionTransferSlipDetailsDTO,
    slip?.inputBOM,
    slip?.details,
  ];

  return candidates.find((rows) => Array.isArray(rows)) || [];
};

/* Turns an object-or-id relation into a label, using a lookup map for plain ids. */
const resolveLabel = (value, map, ...keys) => {
  if (isObj(value)) {
    const label = safeStr(pick(...keys.map((k) => value[k])));
    return label || safeStr(map?.[value.id]);
  }
  if (value === undefined || value === null || value === "") return "";
  return safeStr(map?.[value] ?? value);
};

const toMap = (list, labelFn) => {
  const map = {};
  (Array.isArray(list) ? list : []).forEach((x) => {
    if (x?.id !== undefined && x?.id !== null) map[x.id] = labelFn(x);
  });
  return map;
};

const ProductionTransferSlipList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const { addToast } = useToast();

  const [records, setRecords] = useState([]);

  const [loading, setLoading] = useState(false);

  const [branchMap, setBranchMap] = useState({});

  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");

  const BRANCH_ID = localStorage.getItem("branchId");

  // ============================================================
  // LOAD BRANCHES
  // ============================================================

  const loadBranches = useCallback(async () => {
    try {
      if (!ORG_ID) {
        return;
      }

      const response = await branchAPI.getBranchByOrgId(ORG_ID);

      const list = Array.isArray(response)
        ? response
        : response?.paramObjectsMap?.branchVO ||
          response?.paramObjectsMap?.branches ||
          [];

      const map = {};

      list.forEach((branch) => {
        if (!branch?.id) {
          return;
        }

        map[branch.id] =
          branch.branchName || branch.branchCode || `Branch ${branch.id}`;
      });

      setBranchMap(map);
    } catch (error) {
      console.error("Failed to load branches:", error);

      setBranchMap({});
    }
  }, [ORG_ID]);

  // ============================================================
  // LOAD PRODUCTION TRANSFER SLIPS
  // ============================================================

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);

      if (!ORG_ID || !BRANCH_ID) {
        setRecords([]);

        addToast("Organization or Branch is missing", "error");

        return;
      }

      /*
       * IMPORTANT:
       *
       * API method:
       * getByOrgId(branch, orgId)
       *
       * Swagger:
       * branch = 1000000016
       * orgId  = 1000000017
       */

      const data = await productionTransferSlipAPI.getByOrgId(
        BRANCH_ID,
        ORG_ID,
      );

      console.log("Production Transfer Slip List:", data);

      const list = Array.isArray(data) ? data : [];

      const sortedList = [...list].sort(
        (a, b) => (Number(b?.id) || 0) - (Number(a?.id) || 0),
      );

      setRecords(sortedList);
    } catch (error) {
      console.error("Failed to load production transfer slips:", error);

      setRecords([]);

      addToast("Failed to fetch Production Transfer Slips", "error");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID, addToast]);

  // ============================================================
  // INITIAL LOAD
  // ============================================================

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  // ============================================================
  // PDF PREVIEW
  // ============================================================

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row does not carry the Input BOM rows, so fetch the full record. */
      try {
        if (row?.id) {
          const response = await productionTransferSlipAPI.getById(row.id);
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
          "Failed to fetch production transfer slip by ID. Using list data:",
          error,
        );
      }

      /* Lookups used only when relations come back as plain ids. */
      const orgId = Number(ORG_ID) || 0;
      const branchId = Number(BRANCH_ID) || 0;

      const [unitsRes, locationsRes, scrapRes, itemsRes] =
        await Promise.allSettled([
          unitMasterAPI.getUnits(branchId, orgId),
          locationMasterAPI.getLocationMasterByOrgId(orgId, branchId),
          productionTransferSlipAPI.getListValuesGroup("SCRAP ID", orgId),
          itemAPI.getItems(orgId, branchId),
        ]);

      const unitMap = toMap(
        unitsRes.status === "fulfilled" ? unitsRes.value : [],
        (u) => u.unitId || u.unitName || String(u.id),
      );

      const locationMap = toMap(
        locationsRes.status === "fulfilled" ? locationsRes.value : [],
        (l) => l.locationName || l.locationCode || String(l.id),
      );

      const scrapMap = toMap(
        scrapRes.status === "fulfilled" ? scrapRes.value : [],
        (s) => s.valuesDescription || String(s.id),
      );

      const itemMap = {};
      (itemsRes.status === "fulfilled" && Array.isArray(itemsRes.value)
        ? itemsRes.value
        : []
      ).forEach((it) => {
        itemMap[it.id] = it;
      });

      /* Input BOM rows */
      const items = pickDetailRows(full).map((d) => {
        const rawItem = pick(d.item, d.inputItem, d.itemId);
        const itemObj = isObj(rawItem) ? rawItem : itemMap[rawItem] || null;

        return {
          inputItemCode: safeStr(
            pick(itemObj?.itemCode, d.itemCode, d.inputItemCode),
          ),
          inputItemDesc: safeStr(
            pick(itemObj?.itemDescription, d.itemDescription, d.inputItemDesc),
          ),
          itemType: safeStr(pick(itemObj?.itemType, d.itemType)),
          stock: safeNum(d.stock),
          bomQty: safeNum(pick(d.bomQty, d.qty)),
          inputQty: safeNum(d.inputQty),
          rate: safeNum(d.rate),
          value: safeNum(d.value),
          primaryUnit: resolveLabel(
            pick(d.primaryUnit, d.unit),
            unitMap,
            "unitId",
            "unitName",
            "name",
          ),
          scrapId: resolveLabel(
            pick(d.scrap, d.scrapId),
            scrapMap,
            "valuesDescription",
            "name",
          ),
          scrapQty: safeNum(d.scrapQty),
          scrapTotal: safeNum(d.scrapTotal),
          lcoequal:
            d.lcoequal === true ||
            d.lcoequal === "Yes" ||
            d.lcoequal === "true",
        };
      });

      const plantName =
        resolveLabel(
          pick(full.branch, full.plant, full.branchId, full.plantId),
          branchMap,
          "branchName",
          "branchCode",
        ) || safeStr(isObj(full.plant) ? full.plant.plantName : "");

      const fgObj = pick(full.fgPartNo, full.fgItem);
      const sfgObj = pick(full.sfgPartNo, full.sfgItem);

      const alterRaw = full.alterInputItem;
      const alterInputItem =
        alterRaw === true || alterRaw === "Yes" ? "Yes" : "No";

      const result = generateProductionTransferSlipPDF({
        company: { name: plantName || "Production Transfer Slip" },

        slip: {
          issueNo: safeStr(pick(full.docId, full.issueNo, full.transferNo)),
          issueDate: pick(full.docDate, full.issueDate, full.date),
          plantName,
          belongsTo: safeStr(full.belongsTo),
          fromLocation: resolveLabel(
            full.fromLocation,
            locationMap,
            "locationName",
            "locationCode",
          ),
          toLocation: resolveLabel(
            full.toLocation,
            locationMap,
            "locationName",
            "locationCode",
          ),
          scrapToLocation: resolveLabel(
            full.scrapToLocation,
            locationMap,
            "locationName",
            "locationCode",
          ),
          alterInputItem,
          fgPartNo: resolveLabel(fgObj, {}, "itemCode"),
          sfgPartNo: resolveLabel(sfgObj, {}, "itemCode"),
          sfgDescription: safeStr(
            pick(
              full.sfgDescription,
              isObj(sfgObj) ? sfgObj.itemDescription : "",
            ),
          ),
          schOrderNo: resolveLabel(
            pick(full.schOrderNo, full.scheduleOrderNo),
            {},
            "docId",
          ),
          bomId: resolveLabel(pick(full.bom, full.bomId), {}, "docId", "id"),
          schDates: full.schDates,
          issueQty: safeNum(full.issueQty),
          unit: resolveLabel(full.unit, unitMap, "unitId", "unitName", "name"),
          itemType: resolveLabel(full.itemType, {}, "itemType", "id"),
          rate: safeNum(full.rate),
          value: safeNum(full.value),
        },

        items,

        summary: {
          totalValue:
            full.totalValue !== undefined &&
            full.totalValue !== null &&
            full.totalValue !== ""
              ? safeNum(full.totalValue)
              : undefined,
          remarks: safeStr(full.remarks),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        addToast("Failed to generate Production Transfer Slip PDF", "error");
      }
    } catch (error) {
      console.error("Production Transfer Slip PDF generation failed:", error);

      addToast(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
        "error",
      );
    }
  };

  // ============================================================
  // TABLE COLUMNS
  // ============================================================

  const columns = [
    {
      key: "issueNo",
      label: "Issue No.",
      accessor: (row) => row?.docId || row?.issueNo || row?.transferNo || "",
      type: "text",
      noWrap: true,
    },

    {
      key: "issueDate",
      label: "Issue Date",
      accessor: (row) => row?.docDate || row?.issueDate || row?.date || "",
      type: "text",
      noWrap: true,
    },

    {
      key: "plant",
      label: "Plant",
      accessor: (row) => {
        if (row?.branch?.branchName) {
          return row.branch.branchName;
        }

        if (row?.plant?.plantName) {
          return row.plant.plantName;
        }

        const branchId =
          row?.branch?.id ??
          row?.branch ??
          row?.plant?.id ??
          row?.plant ??
          row?.branchId ??
          row?.plantId;

        return branchMap[branchId] || branchId || "";
      },
      type: "text",
    },

    {
      key: "fgPartNo",
      label: "FG Part No.",
      accessor: (row) => row?.fgPartNo?.itemCode || "",
      type: "text",
    },

    {
      key: "sfgPartNo",
      label: "SFG Part No",
      accessor: (row) => row?.sfgPartNo?.itemCode || "",
      type: "text",
    },

    {
      key: "belongsTo",
      label: "Belongs To",
      accessor: (row) => row?.belongsTo || "",
      type: "text",
    },

    {
      key: "issueQty",
      label: "Issue Qty",
      accessor: (row) => row?.issueQty ?? "",
      type: "text",
      noWrap: true,
    },

    {
      key: "totalValue",
      label: "Total Value",
      accessor: (row) => row?.totalValue ?? "",
      type: "text",
      noWrap: true,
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

  // ============================================================
  // SEARCH FIELDS
  // ============================================================

  const searchFields = [
    "docId",
    "issueNo",
    "docDate",
    "issueDate",

    "branch.branchName",
    "branch.branchCode",

    "plant.plantName",

    "fgItem.itemCode",
    "fgPartNo",
    "fgItemCode",

    "sfgItem.itemCode",
    "sfgPartNo",
    "sfgItemCode",

    "belongsTo",
  ];

  // ============================================================
  // FILTER
  // ============================================================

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

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <>
      <CommonListViewTable
        title="Production Transfer Slip"
        subtitle="Manage Production Transfer Slips"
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
        emptyMessage="No Production Transfer Slips found"
        loadingMessage="Loading Production Transfer Slips..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="ProductionTransferSlips"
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

export default ProductionTransferSlipList;
