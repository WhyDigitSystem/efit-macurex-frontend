import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import branchAPI from "../../../api/branchAPI";
import engineeringChangeNoteAPI from "../../../api/TDC/engineeringChangeNoteAPI";
import { useToast } from "../../Toast/ToastContext";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateEcnPDF from "./EcnPDF";

const EcnList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const { addToast } = useToast();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [branchMap, setBranchMap] = useState({});

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  /* -------------------------------------------------------------------------- */
  /* Load branches (for plant name display)                                     */
  /* -------------------------------------------------------------------------- */
  const loadBranches = useCallback(async () => {
    try {
      if (!ORG_ID) return;

      const response = await branchAPI.getBranchByOrgId(ORG_ID);

      const list = Array.isArray(response)
        ? response
        : response?.paramObjectsMap?.branches ||
        response?.paramObjectsMap?.branchVO ||
        [];

      const map = {};
      list.forEach((branch) => {
        map[branch.id] =
          branch.branchName ||
          branch.name ||
          branch.branchCode ||
          `Branch ${branch.id}`;
      });

      setBranchMap(map);
    } catch (error) {
      console.error("Failed to load branches:", error);
      setBranchMap({});
    }
  }, [ORG_ID]);

  /* -------------------------------------------------------------------------- */
  /* Load ECNs — FIXED to unwrap the response envelope                          */
  /* -------------------------------------------------------------------------- */
  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);

      const response = await engineeringChangeNoteAPI.getEcnByOrgId(
        ORG_ID,
        BRANCH_ID
      );

      console.log("ECN API Response:", response);

      /* Unwrap multiple possible response shapes */
      let list = [];
      if (Array.isArray(response)) {
        list = response;
      } else if (
        response?.paramObjectsMap?.engineeringChangeRecordVO
      ) {
        list = response.paramObjectsMap.engineeringChangeRecordVO;
      } else if (
        response?.data?.paramObjectsMap?.engineeringChangeRecordVO
      ) {
        list = response.data.paramObjectsMap.engineeringChangeRecordVO;
      }

      const safeList = Array.isArray(list) ? list : [];

      safeList.sort((a, b) => (b.id || 0) - (a.id || 0));

      setRecords(safeList);
    } catch (error) {
      console.error("Failed to load engineering change notes:", error);
      setRecords([]);
      addToast("Failed to fetch Engineering Change Notes", "error");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID, addToast]);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  /* -------------------------------------------------------------------------- */
  /* Download PDF                                                               */
  /* -------------------------------------------------------------------------- */
  const handleDownload = (row) => {
    try {
      if (!row || !row.docId) {
        addToast("Invalid ECN data", "error");
        return;
      }

      const result = generateEcnPDF(row);

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        addToast("Failed to generate PDF preview", "error");
      }
    } catch (error) {
      console.error("Error generating ECN PDF:", error);
      addToast(
        `Failed to generate PDF: ${error?.message || "Unknown error"}`,
        "error"
      );
    }
  };

  const closePdfPreview = () => {
    if (pdfPreview?.blobUrl) URL.revokeObjectURL(pdfPreview.blobUrl);
    setPdfPreview(null);
  };

  /* -------------------------------------------------------------------------- */
  /* Columns                                                                    */
  /* -------------------------------------------------------------------------- */
  const columns = [
    {
      key: "docId",
      label: "ECN No",
      accessor: (row) => row.docId,
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Date",
      accessor: (row) => row.docDate,
      type: "text",
      noWrap: true,
    },
    {
      key: "branch",
      label: "Plant",
      accessor: (row) =>
        row.branch?.branchName ||
        branchMap[row.branch] ||
        row.branch ||
        "",
      type: "text",
    },
    {
      key: "fromDepartment",
      label: "From Department",
      accessor: (row) => row.fromDepartment,
      type: "text",
    },
    {
      key: "partNo",
      label: "Part No",
      accessor: (row) => row.partNo,
      type: "text",
      noWrap: true,
    },
    {
      key: "productName",
      label: "Product Name",
      accessor: (row) => row.productName || row.productDescription,
      type: "text",
    },
    {
      key: "customerName",
      label: "Customer Name",
      accessor: (row) => row.customerName,
      type: "text",
    },
    {
      key: "productNo",
      label: "Product No",
      accessor: (row) => row.productNo || row.companyProductNo,
      type: "text",
    },
    {
      key: "customerPartNo",
      label: "Customer Part No",
      accessor: (row) => row.customerPartNo || row.customerProductNo,
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) => row.active || "Active",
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

  /* -------------------------------------------------------------------------- */
  /* Search                                                                     */
  /* -------------------------------------------------------------------------- */
  const searchFields = [
    "docId",
    "docDate",
    "fromDepartment",
    "partNo",
    "productName",
    "customerName",
    "productNo",
    "customerPartNo",
  ];

  /* -------------------------------------------------------------------------- */
  /* Filters — FIXED                                                            */
  /* -------------------------------------------------------------------------- */
  const filterOptions = [
    { value: "all", label: "All", field: null },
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

  /* -------------------------------------------------------------------------- */
  /* Render                                                                     */
  /* -------------------------------------------------------------------------- */
  return (
    <>
      <CommonListViewTable
        title="Engineering Change Note"
        data={records}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        filterOptions={filterOptions}
        defaultFilter="all"
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={onEdit}
        onDownload={handleDownload}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Engineering Change Notes found"
        loadingMessage="Loading Engineering Change Notes..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="EngineeringChangeNotes"
      />

      {pdfPreview && (
        <PDFPreviewModal
          blobUrl={pdfPreview.blobUrl}
          fileName={pdfPreview.fileName}
          onClose={closePdfPreview}
        />
      )}
    </>
  );
};

export default EcnList;