import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import engineeringChangeRecordAPI from "../../../api/TDC/engineeringChangeRecordAPI";
import { useToast } from "../../../components/Toast/ToastContext";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateEcrPDF from "./EcrPDF";

const EcrList = ({ onAddNew, onEdit, onBack, refreshTrigger, loadingEdit }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);
  const [orgId] = useState(localStorage.getItem("orgId"));
  const [branchId] = useState(localStorage.getItem("branchId"));

  const { addToast } = useToast();

  /* -------------------------------------------------------------------------- */
  /* Load records — FIXED to unwrap envelope                                    */
  /* -------------------------------------------------------------------------- */
  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);

      const response =
        await engineeringChangeRecordAPI.getEngineeringChangeRecordByOrgId(
          orgId,
          branchId
        );

      console.log("ECR API Response:", response);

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

      const transformedData = safeList.map((item) => ({
        id: item.id,
        ecrNo: item.docId || "",
        ecrDate: item.docDate ? String(item.docDate).slice(0, 10) : "",
        plantId:
          item.branch?.branchName ||
          item.branch?.branchCode ||
          item.plantName ||
          "",
        fromDepartment: item.fromDepartment || "",
        customerName: item.customerName || "",
        requestedBy: item.requestedBy?.employeeName || "",
        reasonForChange: item.reasonForChange || "",
        productDescription:
          item.productDescription || item.partDescription || "",
        engineeringDrawingChange: item.engineeringDrawingChange || "",
        bomChange: item.bomChange || "",
        customerApproval: item.customerApproval || "",
        active: item.active || "Active",
        _raw: item,
      }));

      transformedData.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(transformedData);
    } catch (error) {
      console.error("Failed to load engineering change records:", error);
      setRecords([]);
      addToast("Failed to fetch Engineering Change Records", "error");
    } finally {
      setLoading(false);
    }
  }, [orgId, branchId, addToast]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  /* -------------------------------------------------------------------------- */
  /* Download PDF                                                               */
  /* -------------------------------------------------------------------------- */
  const handleDownload = (row) => {
    try {
      const raw = row?._raw || row;

      if (!raw || !raw.docId) {
        addToast("Invalid ECR data", "error");
        return;
      }

      const result = generateEcrPDF(raw);

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        addToast("Failed to generate PDF preview", "error");
      }
    } catch (error) {
      console.error("Error generating ECR PDF:", error);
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
      key: "ecrNo",
      label: "ECR No",
      accessor: (row) => row.ecrNo,
      type: "text",
      noWrap: true,
    },
    {
      key: "ecrDate",
      label: "Date",
      accessor: (row) => row.ecrDate,
      type: "text",
      noWrap: true,
    },
    {
      key: "plantId",
      label: "Plant",
      accessor: (row) => row.plantId,
      type: "text",
    },
    {
      key: "fromDepartment",
      label: "From Department",
      accessor: (row) => row.fromDepartment,
      type: "text",
    },
    {
      key: "customerName",
      label: "Customer Name",
      accessor: (row) => row.customerName,
      type: "text",
    },
    {
      key: "requestedBy",
      label: "Requested By",
      accessor: (row) => row.requestedBy,
      type: "text",
    },
    {
      key: "reasonForChange",
      label: "Reason For Change",
      accessor: (row) => row.reasonForChange,
      type: "text",
    },
    {
      key: "productDescription",
      label: "Product Description",
      accessor: (row) => row.productDescription,
      type: "text",
    },
    {
      key: "engineeringDrawingChange",
      label: "Engg. Drawing Change",
      accessor: (row) => row.engineeringDrawingChange,
      type: "text",
    },
    {
      key: "bomChange",
      label: "BOM Change",
      accessor: (row) => row.bomChange,
      type: "text",
    },
    {
      key: "customerApproval",
      label: "Customer Approval",
      accessor: (row) => row.customerApproval,
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) => row.active,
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
    "ecrNo",
    "ecrDate",
    "plantId",
    "fromDepartment",
    "customerName",
    "requestedBy",
    "reasonForChange",
    "productDescription",
    "engineeringDrawingChange",
    "bomChange",
    "customerApproval",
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
      {loadingEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white dark:bg-gray-800 rounded-lg px-6 py-4 shadow-xl text-sm text-gray-700 dark:text-gray-200 flex items-center gap-3">
            <span className="h-5 w-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            Loading details...
          </div>
        </div>
      )}

      <CommonListViewTable
        title="Engineering Change Record"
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
        emptyMessage="No Engineering Change Records found"
        loadingMessage="Loading Engineering Change Records..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="EngineeringChangeRecords"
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

export default EcrList;