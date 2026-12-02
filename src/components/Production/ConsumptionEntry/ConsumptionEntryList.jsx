import { useCallback, useEffect, useState } from "react";

import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import { toast } from "../../../utils/toast";
import consumptionEntryAPI from "../../../api/Production/consumptionEntryAPI";
import generateConsumptionEntryPDF from "./ConsumptionEntryPDF";

const formatDate = (value) => {
  if (!value) return "";
  if (Array.isArray(value)) {
    const [y, m, d] = value;
    return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
  }
  const s = String(value).slice(0, 10);
  const [y, m, d] = s.split("-");
  return y && m && d ? `${d}/${m}/${y}` : s;
};

/* -------------------------------------------------------------------------- */
/* PDF helpers                                                                */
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

const labelOf = (value, ...keys) => {
  if (isObj(value) && !Array.isArray(value)) {
    return safeStr(pick(...keys.map((k) => value[k])));
  }
  return safeStr(value);
};

const ConsumptionEntryList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [consumptionData, setConsumptionData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId"));
  // Logged-in branch (see getCurrentBranch in consumptionEntryAPI)
  const BRANCH_ID = consumptionEntryAPI.getCurrentBranch().id;

  const loadConsumptionEntries = useCallback(async () => {
    try {
      setLoading(true);

      // No branch stored locally -> fall back to the first branch of the org
      let branchId = BRANCH_ID;
      if (!branchId) {
        const branches = await consumptionEntryAPI.getBranches(ORG_ID);
        branchId = branches[0]?.id || 0;
      }

      const response = await consumptionEntryAPI.getConsumptionEntryByOrgId(
        branchId,
        ORG_ID,
      );

      // Flatten nested objects so search / columns are simple
      const rows = (response || [])
        .map((r) => ({
          ...r,
          // backend returns "Active"/"Inactive" strings
          active: r.active === true || r.active === "Active",
          plantName: r.branch?.branchName || r.branch?.branchCode || "",
          locationName: r.location?.locationName || "",
          entryTypeName: r.entryType?.listDescription || "",
          docDateText: formatDate(r.docDate),
        }))
        .sort((a, b) => (b.id || 0) - (a.id || 0));

      setConsumptionData(rows);
    } catch (error) {
      console.error("Failed to load consumption entries:", error);
      setConsumptionData([]);
      toast.error("Failed to fetch consumption entries");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadConsumptionEntries();
  }, [loadConsumptionEntries, refreshTrigger]);

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row does not carry the detail rows, so fetch the full record. */
      try {
        if (row?.id) {
          const response = await consumptionEntryAPI.getConsumptionEntryById(
            row.id,
          );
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
          "Failed to fetch consumption entry by ID. Using list data:",
          error,
        );
      }

      /* SFG / FG consumption rows */
      const sfgRaw = Array.isArray(full.consumptionEntryDetailsResponseDTO)
        ? full.consumptionEntryDetailsResponseDTO
        : [];

      const sfgItems = sfgRaw.map((d) => ({
        itemCode: labelOf(d.item, "itemCode", "code"),
        itemDescription: labelOf(d.item, "itemDescription", "description"),
        unit: labelOf(d.unit, "unitId", "unitName", "name"),
        consumedQty: safeNum(d.consumedQty),
      }));

      /* RM consumption rows */
      const rmRaw = Array.isArray(full.rmConsumptionEntryDetailsResponseDTO)
        ? full.rmConsumptionEntryDetailsResponseDTO
        : [];

      const rmItems = rmRaw.map((d) => {
        const actual = safeNum(d.actualConsumedQty);
        const wastage = safeNum(d.wastageQty);
        const scrap = safeNum(d.scrapQty);
        const rate = safeNum(d.rate);

        /* Same maths as the form: total = scrap + wastage + actual, amount = rate * total */
        const total = safeNum(
          pick(d.totalConsumedQty, scrap + wastage + actual),
        );
        const amount = safeNum(pick(d.amount, rate * total));

        return {
          itemCode: labelOf(d.item, "itemCode", "code"),
          itemDescription: labelOf(d.item, "itemDescription", "description"),
          unit: labelOf(d.unit, "unitId", "unitName", "name"),
          bomQty: safeNum(d.consumptionAsPerBomQty),
          availableStock: safeNum(d.availableStock),
          actualConsumedQty: actual,
          wastageQty: wastage,
          scrapQty: scrap,
          totalConsumedQty: total,
          rate,
          amount,
        };
      });

      const plantName = labelOf(full.branch, "branchName", "branchCode");

      const result = generateConsumptionEntryPDF({
        company: { name: plantName || "Consumption Entry" },

        entry: {
          docId: safeStr(full.docId),
          docDate: full.docDate,
          plantName,
          location: labelOf(full.location, "locationName", "locationCode"),
          type: safeStr(full.type),
          consumption: safeStr(full.consumption),
          fromDate: full.fromDate,
          toDate: full.toDate,
          entryType: labelOf(
            full.entryType,
            "listDescription",
            "valuesDescription",
          ),
        },

        sfgItems,
        rmItems,

        summary: {
          narration: safeStr(full.narration),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Consumption Entry PDF");
      }
    } catch (error) {
      console.error("Consumption Entry PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  const columns = [
    {
      key: "docId",
      label: "Doc Id",
      accessor: "docId",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Doc Date",
      accessor: "docDateText",
      type: "text",
      noWrap: true,
    },
    { key: "plant", label: "Plant", accessor: "plantName", type: "text" },
    { key: "type", label: "Type", accessor: "type", type: "text" },
    {
      key: "consumption",
      label: "Consumption ?",
      accessor: "consumption",
      type: "text",
    },
    {
      key: "location",
      label: "Location",
      accessor: "locationName",
      type: "text",
    },
    {
      key: "entryType",
      label: "Type (List)",
      accessor: "entryTypeName",
      type: "text",
    },
    { key: "active", label: "Status", accessor: "active", type: "status" },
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
    "locationName",
    "entryTypeName",
    "consumption",
    "type",
  ];

  return (
    <>
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="Consumption Entry"
          data={consumptionData}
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
          emptyMessage="No Consumption Entries found"
          loadingMessage="Loading Consumption Entries..."
          enableRefresh={true}
          onRefresh={loadConsumptionEntries}
          enableExport={true}
          exportFileName="ConsumptionEntries"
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

export default ConsumptionEntryList;
