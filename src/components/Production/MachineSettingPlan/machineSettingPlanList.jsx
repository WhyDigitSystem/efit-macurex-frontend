import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import machineSettingPlanAPI from "../../../api/Production/machineSettingPlanAPI";
import { toast } from "../../../utils/toast";
import generateMachineSettingPlanPDF from "./MachineSettingPlanPDF";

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

const MachineSettingPlanList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  const loadData = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      setData([]);
      return;
    }

    try {
      setLoading(true);

      const list = await machineSettingPlanAPI.getByOrgIdAndBranch({
        branch: BRANCH_ID,
        orgId: ORG_ID,
      });

      const sortedData = (list || []).sort((a, b) => (b.id || 0) - (a.id || 0));

      setData(sortedData);
    } catch (error) {
      console.error("Failed to load machine setting plans:", error);
      setData([]);
      toast.error("Failed to fetch records");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTrigger]);

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row may not carry the detail rows, so try the full record. */
      try {
        if (row?.id && typeof machineSettingPlanAPI.getById === "function") {
          const response = await machineSettingPlanAPI.getById(row.id);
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
          "Failed to fetch Machine Setting Plan by ID. Using list data:",
          error,
        );
      }

      /* Parameter / value rows */
      const rawRows = full.details || full.msetDetails || [];

      const details = (Array.isArray(rawRows) ? rawRows : []).map((d) => ({
        parameter: safeStr(d.parameter),
        value: safeStr(d.value),
      }));

      const plantName = labelOf(full.branch, "branchName", "branchCode");

      const result = generateMachineSettingPlanPDF({
        company: { name: plantName || "Machine Setting Plan" },

        plan: {
          docNo: safeStr(pick(full.docId, full.docNo)),
          date: pick(full.docDate, full.date),
          plantName,
          itemCode: labelOf(full.item, "itemCode", "id"),
          itemDescription: labelOf(full.item, "itemDescription"),
          operationNo: safeStr(full.operationNo),
          operationName: safeStr(full.operationName),
          machineNo: safeStr(full.machineNo),
          machineName: safeStr(full.machineName),
          processSheetNo: safeStr(full.processSheetNo),
          make: safeStr(full.make),
        },

        details,

        summary: {
          preparedBy: labelOf(
            full.preparedBy,
            "employeeName",
            "employeeId",
            "id",
          ),
          approvedBy: labelOf(
            full.approvedBy,
            "employeeName",
            "employeeId",
            "id",
          ),
          toolReplacementPlan: safeStr(full.toolReplacementPlan),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Machine Setting Plan PDF");
      }
    } catch (error) {
      console.error("Machine Setting Plan PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  /* ---------------- Accessors ---------------- */

  const getPlantLabel = (row) =>
    row?.branch?.branchName || row?.branch?.branchCode || row?.branch?.id || "";

  const getItemCode = (row) => row?.item?.itemCode || "";

  const getItemDescription = (row) => row?.item?.itemDescription || "";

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
      label: "Plant",
      accessor: (row) => getPlantLabel(row),
      type: "text",
    },
    {
      key: "item",
      label: "Item Code",
      accessor: (row) => getItemCode(row),
      type: "text",
    },
    {
      key: "itemDescription",
      label: "Item Description",
      accessor: (row) => getItemDescription(row),
      type: "text",
    },
    {
      key: "operationNo",
      label: "Operation No.",
      accessor: (row) => row?.operationNo || "",
      type: "text",
    },
    {
      key: "operationName",
      label: "Operation Name",
      accessor: (row) => row?.operationName || "",
      type: "text",
    },
    {
      key: "machineNo",
      label: "Machine No.",
      accessor: (row) => row?.machineNo || "",
      type: "text",
    },
    {
      key: "machineName",
      label: "Machine Name",
      accessor: (row) => row?.machineName || "",
      type: "text",
    },
    {
      key: "processSheetNo",
      label: "Process Sheet No",
      accessor: (row) => row?.processSheetNo || "",
      type: "text",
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
    "item.itemDescription",
    "operationNo",
    "machineNo",
    "processSheetNo",
  ];

  return (
    <>
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="Machine Setting Plan"
          data={data}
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
          emptyMessage="No machine setting plan records found"
          loadingMessage="Loading machine setting plans..."
          enableRefresh={true}
          onRefresh={loadData}
          enableExport={true}
          exportFileName="MachineSettingPlan"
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

export default MachineSettingPlanList;
