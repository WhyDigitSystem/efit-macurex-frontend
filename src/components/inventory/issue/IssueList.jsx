// src/components/Inventory/Issue/IssueList.jsx

import { useCallback, useEffect, useState } from "react";
import issueAPI from "../../../api/Inventory/issueAPI";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import { toast } from "../../../utils/toast";
import buildIssuePDF from "./IssuePDF";

const isObj = (v) => v !== null && typeof v === "object";

/* The list API may return an array or { paramObjectsMap: { ...: [] } } */
const toList = (response) => {
  if (Array.isArray(response)) return response;

  const map = response?.paramObjectsMap || response?.data?.paramObjectsMap;

  if (isObj(map)) {
    const found =
      map.issuesVO ??
      map.issuesList ??
      map.issues ??
      Object.values(map).find((v) => Array.isArray(v));

    if (Array.isArray(found)) return found;
  }

  return [];
};

const IssueList = ({ onAddNew, onEdit, onBack }) => {
  const [issueData, setIssueData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId"));
  const BRANCH_ID = Number(localStorage.getItem("branchId"));

  const loadIssues = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      console.warn("orgId or branchId missing from localStorage");
      setIssueData([]);
      return;
    }

    try {
      setLoading(true);

      /*
       * NOTE: use whichever list function exists in your issueAPI.
       * Adjust the name / argument order here if yours differs.
       */
      const fetchList =
        issueAPI.getIssueByOrgId ||
        issueAPI.getIssuesByOrgId ||
        issueAPI.getAllIssues;

      if (!fetchList) {
        throw new Error("No list function found in issueAPI");
      }

      const response = await fetchList(ORG_ID, BRANCH_ID);

      const sorted = [...toList(response)].sort(
        (a, b) => Number(b?.id || 0) - Number(a?.id || 0),
      );

      setIssueData(sorted);
    } catch (error) {
      console.error("Failed to load issues:", error);
      setIssueData([]);
      toast.error("Failed to fetch Issues");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  /* =========================================================
     PDF DOWNLOAD
     ========================================================= */
  const handleDownloadPDF = async (row) => {
    try {
      const result = await buildIssuePDF(row);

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

  const columns = [
    {
      key: "docId",
      label: "Iss. No",
      accessor: (row) => row?.docId || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Iss. Date",
      accessor: (row) => row?.docDate || "",
      type: "date",
      noWrap: true,
    },
    {
      key: "plant",
      label: "Plant",
      accessor: (row) => row?.branch?.branchName || "",
      type: "text",
    },
    {
      key: "department",
      label: "Department",
      accessor: (row) => row?.department?.departmentName || "",
      type: "text",
    },
    {
      key: "issueFrom",
      label: "Issues From",
      accessor: (row) => row?.issueFrom?.locationName || "",
      type: "text",
    },
    {
      key: "issueTo",
      label: "Issue To",
      accessor: (row) => row?.issueTo?.locationName || "",
      type: "text",
    },
    {
      key: "indentNo",
      label: "Indent No",
      accessor: (row) => row?.indentNo || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "belongsTo",
      label: "Belongs To",
      accessor: (row) => row?.belongsTo || "",
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) => row?.active || "",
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

  const searchFields = [
    "docId",
    "indentNo",
    "belongsTo",
    "branch.branchName",
    "department.departmentName",
    "issueFrom.locationName",
    "issueTo.locationName",
  ];

  return (
    <div className="h-full flex flex-col">
      <CommonListViewTable
        title="Issues"
        data={issueData}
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
        emptyMessage="No Issues found"
        loadingMessage="Loading Issues..."
        enableRefresh={true}
        onRefresh={loadIssues}
        enableExport={true}
        exportFileName="Issues"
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
    </div>
  );
};

export default IssueList;
