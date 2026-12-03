// BreakdownAuthorizationList.jsx
import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import machineToolBreakdownAPI from "../../../api/plantMaintenance/machineToolBreakdownAPI";
import { useToast } from "../../Toast/ToastContext";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateBreakdownAuthorizationPDF from "./BreakdownAuthorizationPDF";

const BreakdownAuthorizationList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [authData, setAuthData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const { addToast } = useToast();

  const ORG_ID = Number(localStorage.getItem("orgId"));
  const BRANCH_ID = Number(localStorage.getItem("branchId"));

  const loadBreakdownAuthorizations = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      setAuthData([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const list =
        await machineToolBreakdownAPI.getAuthorizationForBreakdownByOrgId(
          BRANCH_ID,
          ORG_ID
        );

      const sorted = (list || []).sort(
        (a, b) => Number(b.id || 0) - Number(a.id || 0)
      );
      setAuthData(sorted);
    } catch (error) {
      console.error("Failed to load breakdown authorizations:", error);
      addToast("Failed to fetch breakdown authorizations", "error");
      setAuthData([]);
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID, addToast]);

  useEffect(() => {
    loadBreakdownAuthorizations();
  }, [loadBreakdownAuthorizations, refreshTrigger]);

  const safeStr = (v) => {
    if (v === undefined || v === null) return "";
    const s = String(v).trim();
    return s.length === 0 ? "" : s;
  };

  const handleDownloadPDF = (row) => {
    try {
      const raw = row || {};

      const result = generateBreakdownAuthorizationPDF({
        company: {
          name: raw.branch?.branchName || "Company Name",
        },
        authorization: {
          id: raw.id,
          docId: safeStr(raw.docId),
          header: {
            docId: safeStr(raw.docId),
            docDate: raw.docDate || "",
            plant: safeStr(raw.branch?.branchName || raw.branch?.branchCode),
            department: safeStr(
              raw.department?.departmentName || raw.department?.departmentCode
            ),
            financialYear: safeStr(raw.financialYear),
            active: raw.active === "Active" || raw.active === true ? "Active" : "Inactive",
            breakdownNo: safeStr(raw.breakdownNo),
            breakdownDate: raw.breakdownDate || "",
            machineNo: safeStr(raw.machineNo),
            rectificationNo: safeStr(raw.rectificationNo),
            rectificationDate: raw.rectificationDate || "",
            rectifiedTime: safeStr(raw.rectifiedTime),
            working: safeStr(raw.working),
            authorizedBy: safeStr(raw.authorizedBy?.employeeName),
            reasonIfNo: safeStr(raw.reasonIfNo),
            problem: safeStr(raw.problem),
            solution: safeStr(raw.solution),
          },
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        addToast("Failed to generate PDF preview", "error");
      }
    } catch (error) {
      console.error("PDF generation failed:", error);
      addToast("Failed to generate PDF: " + error.message, "error");
    }
  };

  // Map API fields to table columns
  const columns = [
    {
      key: "docNo",
      label: "DocNo",
      accessor: (row) => row.docId,
      type: "text",
    },
    {
      key: "docDate",
      label: "DocDate",
      accessor: (row) => row.rectificationDate || "-",
      type: "text",
    },
    {
      key: "plant",
      label: "Plant Id",
      accessor: (row) => row.branch?.branchName || row.branch?.branchCode || "-",
      type: "text",
    },
    {
      key: "department",
      label: "Department",
      accessor: (row) =>
        row.department?.departmentName ||
        row.department?.departmentCode ||
        "-",
      type: "text",
    },
    {
      key: "breakdownNo",
      label: "BreakdownNo",
      accessor: (row) => row.breakdownNo || "-",
      type: "text",
    },
    {
      key: "machineNo",
      label: "Machine No.",
      accessor: (row) => row.machineNo || "-",
      type: "text",
    },
    {
      key: "working",
      label: "Working",
      accessor: (row) => row.working || "-",
      type: "badge",
    },
    {
      key: "active",
      label: "Status",
      accessor: "active",
      type: "status",
    },
    {
      key: "actions",
      label: "Actions",
      type: "actions",
      align: "center",
      width: "90px",
    },
  ];

  const searchFields = ["breakdownNo", "machineNo", "rectificationNo"];

  return (
    <>
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="Authorization For Breakdown"
          data={authData}
          loading={loading}
          columns={columns}
          searchFields={searchFields}
          onBack={onBack}
          onAddNew={onAddNew}
          onEdit={onEdit}
          onDownload={handleDownloadPDF}
          onView={false}
          showSerialNumber={true}
          itemsPerPageOptions={[5, 10, 20, 50, 100]}
          defaultItemsPerPage={10}
          emptyMessage="No Breakdown Authorizations found"
          loadingMessage="Loading Breakdown Authorizations..."
          enableRefresh={true}
          onRefresh={loadBreakdownAuthorizations}
          enableExport={true}
          exportFileName="BreakdownAuthorizations"
        />
      </div>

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

export default BreakdownAuthorizationList;