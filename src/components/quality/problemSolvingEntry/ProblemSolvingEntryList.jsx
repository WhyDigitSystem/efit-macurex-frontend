// ProblemSolvingEntryList.jsx
import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import problemSolvingEntryAPI from "../../../api/quality/problemSolvingEntryAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateProblemSolvingEntryPDF from "./ProblemSolvingEntryPDF";

const ProblemSolvingEntryList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const data = await problemSolvingEntryAPI.getProblemSolvingEntryByOrgId(
        ORG_ID,
        BRANCH_ID,
      );
      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(data);
    } catch (error) {
      console.error("Failed to fetch problem solving entries:", error);
      setRecords([]);
      toast.error("Failed to fetch Problem Solving Entries");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  const safeStr = (v) => {
    if (v === undefined || v === null) return "";
    const s = String(v).trim();
    return s.length === 0 ? "" : s;
  };

  const handleDownloadPDF = (row) => {
    try {
      const raw = row || {};

      const roots = (raw.problemSolvingRootDetailsResponseDTO || []).map(
        (r) => ({
          rootCause: safeStr(r.rootCause),
          contributionPercentage: Number(r.contributionPercentage) || 0,
        })
      );

      const actions = (raw.problemSolvingActionDetailsResponseDTO || []).map(
        (a) => ({
          action: safeStr(a.action),
          description: safeStr(a.description),
          responsible: safeStr(a.responsible?.employeeName),
          implDate: a.implDate || "",
        })
      );

      const others = (raw.problemSolvingOtherDetailsResponseDTO || []).map(
        (o) => ({
          permanentCorrectiveActions: safeStr(o.permanentCorrectiveActions),
          effectsPercentage: Number(o.effectsPercentage) || 0,
        })
      );

      const result = generateProblemSolvingEntryPDF({
        company: {
          name: raw.branch?.branchName || "Company Name",
        },
        entry: {
          docId: safeStr(raw.docId),
          header: {
            docId: safeStr(raw.docId),
            docDate: raw.docDate || "",
            plant: safeStr(raw.branch?.branchName || raw.branch?.branchCode),
            department: safeStr(
              raw.department?.departmentName || raw.department?.departmentCode
            ),
            reference: safeStr(raw.reference),
            customer: safeStr(raw.customer?.customerName),
            itemCode: safeStr(raw.item?.itemCode),
            itemDescription: safeStr(raw.item?.itemDescription),
            machineNo: safeStr(raw.machineNo),
            mfgDate: raw.mfgDate || "",
            defectDesciption: safeStr(raw.defectDesciption),
            closeDate: raw.closeDate || "",
            teamMember1: safeStr(raw.teamMember1?.employeeName),
            teamMember2: safeStr(raw.teamMember2?.employeeName),
            preparedBy: safeStr(raw.preparedBy?.employeeName),
            shortTeamAction: safeStr(raw.shortTeamAction),
            recognizeTheTeam: safeStr(raw.recognizeTheTeam),
            active: raw.active === "Active" || raw.active === true ? "Active" : "Inactive",
          },
          roots,
          actions,
          others,
        },
      });

      if (result?.blobUrl) {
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
      label: "Analysis No",
      accessor: (row) => row.docId || row.analysisNo || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Analysis Date",
      accessor: (row) => row.docDate || "",
      type: "text",
    },
    {
      key: "branch",
      label: "Plant",
      accessor: (row) =>
        typeof row.branch === "object"
          ? row.branch.branchName || row.branch.branchCode || row.branch.id
          : row.branch || "",
      type: "text",
    },
    {
      key: "department",
      label: "Department",
      accessor: (row) =>
        typeof row.department === "object"
          ? row.department.departmentName ||
          row.department.departmentCode ||
          row.department.id
          : row.department || "",
      type: "text",
    },
    {
      key: "customer",
      label: "Customer",
      accessor: (row) =>
        typeof row.customer === "object"
          ? row.customer.customerName || row.customer.id
          : row.customerName || row.customer || "",
      type: "text",
    },
    {
      key: "item",
      label: "Item Code",
      accessor: (row) =>
        typeof row.item === "object"
          ? row.item.itemCode || row.item.id
          : row.item || "",
      type: "text",
    },
    {
      key: "defectDesciption",
      label: "Defect Description",
      accessor: (row) => row.defectDesciption || "",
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

  const searchFields = [
    "docId",
    "docDate",
    "branch",
    "department",
    "customer",
    "item",
    "defectDesciption",
  ];

  return (
    <>
      <CommonListViewTable
        title="Problem Solving Entry"
        data={records}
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
        emptyMessage="No Problem Solving Entries found"
        loadingMessage="Loading Problem Solving Entries..."
        enableRefresh={true}
        onRefresh={loadRecords}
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

export default ProblemSolvingEntryList;