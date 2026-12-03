import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import bulkIssueIndentAPI from "../../../api/Production/bulkIssueIndentAPI";
import { toast } from "../../../utils/toast";
import generateBulkIssueIndentPDF from "./BulkIssueIndentPDF";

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

const BulkIssueIndentList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [indentData, setIndentData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  const loadBulkIssueIndents = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      setIndentData([]);
      return;
    }

    try {
      setLoading(true);

      const response = await bulkIssueIndentAPI.getByOrgIdAndBranch({
        branch: BRANCH_ID,
        orgId: ORG_ID,
      });

      const sortedData = (response || []).sort(
        (a, b) => (b.id || 0) - (a.id || 0),
      );

      setIndentData(sortedData);
    } catch (error) {
      console.error("Failed to load bulk issue indents:", error);
      setIndentData([]);
      toast.error("Failed to fetch bulk issue indents");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadBulkIssueIndents();
  }, [loadBulkIssueIndents, refreshTrigger]);

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row may not carry the detail rows, so try the full record. */
      try {
        if (row?.id && typeof bulkIssueIndentAPI.getById === "function") {
          const response = await bulkIssueIndentAPI.getById(row.id);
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
          "Failed to fetch Bulk Issue Indent by ID. Using list data:",
          error,
        );
      }

      /* Indent detail rows */
      const rawRows = full.details || full.indentDetails || [];

      const items = (Array.isArray(rawRows) ? rawRows : []).map((r) => ({
        itemCode: labelOf(r.item, "itemCode", "code"),
        itemDescription: safeStr(
          pick(labelOf(r.item, "itemDescription"), r.itemDescription),
        ),
        reqQty: safeNum(r.reqQty),
        unit: safeStr(
          pick(labelOf(r.unit, "unitId", "unitName", "name"), r.unitCode),
        ),
        requiredDate: r.requiredDate,
        purpose: safeStr(r.purpose),
      }));

      const plantName = labelOf(full.branch, "branchName", "branchCode");

      const result = generateBulkIssueIndentPDF({
        company: { name: plantName || "Bulk Issue Indent" },

        indent: {
          docId: safeStr(full.docId),
          docDate: full.docDate,
          timeOfIndent: safeStr(full.timeOfIndent),
          plantName,
          department: labelOf(
            full.department,
            "departmentName",
            "departmentCode",
          ),
          belongsTo: safeStr(full.belongsTo),
          fgSfgItemCode: labelOf(full.fgSfgItem, "itemCode", "id"),
          fgDescription: labelOf(full.fgSfgItem, "itemDescription"),
          bomId: labelOf(full.bom, "docId", "BomDocId", "id"),
          fromLocation: labelOf(
            full.fromLocation,
            "locationName",
            "locationCode",
          ),
        },

        items,

        summary: {
          approvedByPM: safeStr(full.approvedByPM),
          preparedBy: labelOf(
            full.preparedBy,
            "employeeName",
            "employeeId",
            "id",
          ),
          authorisedBy: labelOf(
            full.authorisedBy,
            "employeeName",
            "employeeId",
            "id",
          ),
          remarks: safeStr(full.remarks),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Bulk Issue Indent PDF");
      }
    } catch (error) {
      console.error("Bulk Issue Indent PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  /* ---------------- Accessors ---------------- */

  const getPlantLabel = (row) =>
    row?.branch?.branchName || row?.branch?.branchCode || row?.branch?.id || "";

  const getDepartmentLabel = (row) =>
    row?.department?.departmentName ||
    row?.department?.departmentCode ||
    row?.department?.id ||
    "";

  const getFgDescription = (row) =>
    row?.fgSfgItem?.itemDescription || row?.fgSfgItem?.itemCode || "";

  /* ---------------- Columns ---------------- */

  const columns = [
    {
      key: "docId",
      label: "DocId",
      accessor: (row) => row?.docId || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "DocDate",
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
      key: "department",
      label: "Department",
      accessor: (row) => getDepartmentLabel(row),
      type: "text",
    },
    {
      key: "fgDescription",
      label: "FG Description",
      accessor: (row) => getFgDescription(row),
      type: "text",
    },
    {
      key: "approvedByPM",
      label: "Approved By PM",
      accessor: (row) => row?.approvedByPM || "",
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
    "department.departmentName",
    "fgSfgItem.itemDescription",
    "belongsTo",
  ];

  return (
    <>
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="Bulk Issue Indent"
          data={indentData}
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
          emptyMessage="No Bulk Issue Indents found"
          loadingMessage="Loading Bulk Issue Indents..."
          enableRefresh={true}
          onRefresh={loadBulkIssueIndents}
          enableExport={true}
          exportFileName="BulkIssueIndents"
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

export default BulkIssueIndentList;
