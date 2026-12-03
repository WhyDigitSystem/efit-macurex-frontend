import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import processValidationEntryAPI from "../../../api/Production/processValidationEntryAPI";
import { toast } from "../../../utils/toast";
import generateProcessValidationEntryPDF from "./ProcessValidationEntryPDF";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const isObj = (v) => v !== null && typeof v === "object";

const safeStr = (v) => {
  if (v === undefined || v === null) return "";
  const s = String(v).trim();
  return s.length ? s : "";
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

const ProcessValidationEntryList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [entryData, setEntryData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  const loadProcessValidationEntries = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      setEntryData([]);
      return;
    }

    try {
      setLoading(true);

      const response = await processValidationEntryAPI.getByOrgIdAndBranch({
        branch: BRANCH_ID,
        orgId: ORG_ID,
      });

      const sortedData = (response || []).sort(
        (a, b) => (b.id || 0) - (a.id || 0),
      );

      setEntryData(sortedData);
    } catch (error) {
      console.error("Failed to load process validation entries:", error);
      setEntryData([]);
      toast.error("Failed to fetch process validation entries");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadProcessValidationEntries();
  }, [loadProcessValidationEntries, refreshTrigger]);

  /* ---------------- Accessors ---------------- */

  const getPlantLabel = (row) =>
    row?.branch?.branchName || row?.branch?.branchCode || row?.branch?.id || "";

  const getItemLabel = (row) => row?.item?.itemCode || row?.item?.id || "";

  const getPartyLabel = (row) =>
    row?.customer?.customerName || row?.customer?.id || "";

  /* Fall back through readable fields before the raw id */
  const getProcessSheetLabel = (row) => {
    const ps = row?.processSheetNo;
    if (!ps) return "";
    if (!isObj(ps)) return safeStr(ps);

    return (
      ps.docId ||
      ps.processSheetNo ||
      ps.planNo ||
      ps.bomId ||
      ps.itemDescription ||
      ps.fgSfgItemCode?.itemCode ||
      String(ps.id)
    );
  };

  const getControlPlanLabel = (row) =>
    row?.controlPlan?.planNo || row?.controlPlan?.id || "";

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row may not carry the detail rows, so try the full record. */
      try {
        if (
          row?.id &&
          typeof processValidationEntryAPI.getById === "function"
        ) {
          const response = await processValidationEntryAPI.getById(row.id);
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
          "Failed to fetch Process Validation Entry by ID. Using list data:",
          error,
        );
      }

      /* Parameter detail rows */
      const rawRows =
        full.details ||
        full.processVadDetails ||
        full.processValidationEntryDetails ||
        [];

      const details = (Array.isArray(rawRows) ? rawRows : []).map((r) => ({
        parameter1: safeStr(r.parameter1),
        parameter2: safeStr(r.parameter2),
        parameter3: safeStr(r.parameter3),
        parameter4: safeStr(r.parameter4),
        parameter5: safeStr(r.parameter5),
        parameter6: safeStr(r.parameter6),
        parameter7: safeStr(r.parameter7),
      }));

      const plantName = labelOf(full.branch, "branchName", "branchCode");

      const result = generateProcessValidationEntryPDF({
        company: { name: plantName || "Process Validation Entry" },

        entry: {
          docNo: safeStr(full.docId),
          date: pick(full.docDate, full.date),
          plantName,
          itemCode: labelOf(full.item, "itemCode", "id"),
          itemDescription: labelOf(full.item, "itemDescription"),
          partyName: labelOf(full.customer, "customerName", "customerCode"),
          processSheetNo: getProcessSheetLabel(full),
          controlPlan: getControlPlanLabel(full),
          validationReason: safeStr(full.validationReason),
          detailsOfChanges: safeStr(full.detailsOfChanges),
          characteristicsToBeMeasured: safeStr(
            full.characteristicsToBeMeasured,
          ),
          specification: safeStr(full.specification),
        },

        details,

        summary: {
          dateImplemented: full.dateImplemented,
          recommendedForProduction: safeStr(full.recommendedForProduction),
          dateOfNextValidation: full.dateOfNextValidation,
          resultsRemarks: safeStr(full.resultsRemarks),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Process Validation Entry PDF");
      }
    } catch (error) {
      console.error("Process Validation Entry PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  /* ---------------- Columns ---------------- */

  const columns = [
    {
      key: "docId",
      label: "Doc No.",
      accessor: (row) => row?.docId || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Date",
      accessor: (row) => row?.docDate || "",
      type: "text",
    },
    {
      key: "branch",
      label: "Plant Id",
      accessor: (row) => getPlantLabel(row),
      type: "text",
    },
    {
      key: "item",
      label: "Item Code",
      accessor: (row) => getItemLabel(row),
      type: "text",
    },
    {
      key: "customer",
      label: "Party Name",
      accessor: (row) => getPartyLabel(row),
      type: "text",
    },
    {
      key: "processSheetNo",
      label: "Process Sheet No",
      accessor: (row) => getProcessSheetLabel(row),
      type: "text",
    },
    {
      key: "controlPlan",
      label: "Control Plan",
      accessor: (row) => getControlPlanLabel(row),
      type: "text",
    },
    {
      key: "validationReason",
      label: "Validation Reason",
      accessor: (row) => row?.validationReason || "",
      type: "text",
    },
    {
      key: "recommendedForProduction",
      label: "Recommended For Production",
      accessor: (row) => row?.recommendedForProduction || "",
      type: "badge",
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
    "item.itemCode",
    "customer.customerName",
    "validationReason",
  ];

  return (
    <>
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="Process Validation Entry"
          data={entryData}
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
          emptyMessage="No Process Validation Entries found"
          loadingMessage="Loading Process Validation Entries..."
          enableRefresh={true}
          onRefresh={loadProcessValidationEntries}
          enableExport={true}
          exportFileName="ProcessValidationEntries"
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

export default ProcessValidationEntryList;
