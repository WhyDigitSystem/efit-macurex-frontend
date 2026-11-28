import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import inspectionRequisitionNoteAPI from "../../../api/TDC/inspectionRequisitionNoteAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateIrnPDF from "./IrnPDF";

const InspectionRequisitionNoteList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  /* -------------------------------------------------------------------------- */
  /* Load records — FIXED to unwrap envelope                                    */
  /* -------------------------------------------------------------------------- */
  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);

      const response = await inspectionRequisitionNoteAPI.getIrnByOrgId(
        ORG_ID,
        BRANCH_ID
      );

      console.log("IRN API Response:", response);

      /* Unwrap multiple possible response shapes */
      let list = [];
      if (Array.isArray(response)) {
        list = response;
      } else if (
        response?.paramObjectsMap?.inspectionRequisitionNoteList
      ) {
        list = response.paramObjectsMap.inspectionRequisitionNoteList;
      } else if (
        response?.data?.paramObjectsMap?.inspectionRequisitionNoteList
      ) {
        list = response.data.paramObjectsMap.inspectionRequisitionNoteList;
      }

      const safeList = Array.isArray(list) ? list : [];

      safeList.sort((a, b) => (b.id || 0) - (a.id || 0));

      setRecords(safeList);
    } catch (error) {
      console.error("Failed to load inspection requisition notes:", error);
      setRecords([]);
      toast.error("Failed to fetch Inspection Requisition Notes");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  /* -------------------------------------------------------------------------- */
  /* Download PDF                                                               */
  /* -------------------------------------------------------------------------- */
  const handleDownload = (row) => {
    try {
      if (!row) {
        toast.error("Invalid IRN data");
        return;
      }

      const result = generateIrnPDF(row);

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate PDF preview");
      }
    } catch (error) {
      console.error("Error generating IRN PDF:", error);
      toast.error(
        `Failed to generate PDF: ${error?.message || "Unknown error"}`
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
      key: "id",
      label: "ID",
      accessor: (row) => row.id,
      type: "text",
      noWrap: true,
    },
    {
      key: "date",
      label: "Date",
      accessor: (row) => row.date || "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "requestedBy",
      label: "Requested By",
      accessor: (row) => row.requestedBy,
      type: "text",
    },
    {
      key: "productCategory",
      label: "Product Category",
      accessor: (row) => row.productCategory,
      type: "text",
    },
    {
      key: "partName",
      label: "Part Name",
      accessor: (row) => row.partName,
      type: "text",
    },
    {
      key: "partNumber",
      label: "Part Number",
      accessor: (row) => row.partNumber,
      type: "text",
      noWrap: true,
    },
    {
      key: "sampleQuantity",
      label: "Sample Qty",
      accessor: (row) => row.sampleQuantity,
      type: "text",
      align: "right",
    },
    {
      key: "product",
      label: "Product",
      accessor: (row) => row.product,
      type: "text",
    },
    {
      key: "customer",
      label: "Customer",
      accessor: (row) => row.customer,
      type: "text",
    },
    {
      key: "supplier",
      label: "Supplier",
      accessor: (row) => row.supplier,
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) => (row.active ? "Active" : "Inactive"),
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
    "id",
    "date",
    "requestedBy",
    "productCategory",
    "partName",
    "partNumber",
    "sampleQuantity",
    "product",
    "customer",
    "supplier",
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
        title="Inspection Requisition Note"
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
        emptyMessage="No Inspection Requisition Notes found"
        loadingMessage="Loading Inspection Requisition Notes..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="InspectionRequisitionNotes"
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

export default InspectionRequisitionNoteList;