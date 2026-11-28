import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import engineeringDeviationRequestAPI from "../../../api/TDC/engineeringDeviationRequestAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateEdrPDF from "./EdrPDF";

const EngineeringDeviationRequestList = ({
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
  /* Load records                                                               */
  /* -------------------------------------------------------------------------- */
  const loadRecords = useCallback(async () => {
    if (!ORG_ID) return;

    try {
      setLoading(true);

      const response = await engineeringDeviationRequestAPI.getEdrByOrgId(
        ORG_ID,
        BRANCH_ID
      );

      console.log("API Response:", response);

      // Unwrap response
      let data = [];
      if (response?.paramObjectsMap?.engineeringDeviationRequestVO) {
        data = response.paramObjectsMap.engineeringDeviationRequestVO;
      } else if (Array.isArray(response)) {
        data = response;
      } else if (
        response?.data?.paramObjectsMap?.engineeringDeviationRequestVO
      ) {
        data = response.data.paramObjectsMap.engineeringDeviationRequestVO;
      }

      const safeList = Array.isArray(data) ? data : [];

      // Map to display rows
      const mappedData = safeList.map((item) => ({
        id: item.id,
        requestNo: item.docId || "",
        date: item.docDate || "",
        to: item.toDepartment?.departmentName || item.toDepartment || "",
        deviationRequestedBy:
          item.requestedBy?.employeeName || item.requestedBy || "",
        customerId: item.customerId || "",
        customerName: item.customerId || "-", // backend only sends customerId
        productName: item.productName || "",
        partDescription: item.partDescription || "",
        partNoDrawingNo: item.partNo || "",
        quantityReceived: item.quantityReceived || "",
        supplier: item.supplier || "",
        active: item.active ? "Active" : "Inactive",
        _raw: item,
      }));

      mappedData.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(mappedData);
    } catch (error) {
      console.error("Failed to load engineering deviation requests:", error);
      setRecords([]);
      toast.error("Failed to fetch Engineering Deviation Requests");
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
      const raw = row?._raw || row;

      if (!raw || !raw.docId) {
        toast.error("Invalid EDR data");
        return;
      }

      const result = generateEdrPDF(raw);

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate PDF preview");
      }
    } catch (error) {
      console.error("Error generating EDR PDF:", error);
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
      key: "requestNo",
      label: "Request No",
      accessor: "requestNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "date",
      label: "Date",
      accessor: "date",
      type: "text",
      noWrap: true,
    },
    {
      key: "to",
      label: "To",
      accessor: "to",
      type: "text",
    },
    {
      key: "deviationRequestedBy",
      label: "Deviation Requested By",
      accessor: "deviationRequestedBy",
      type: "text",
    },
    {
      key: "customerName",
      label: "Customer",
      accessor: "customerName",
      type: "text",
    },
    {
      key: "productName",
      label: "Product Name",
      accessor: "productName",
      type: "text",
    },
    {
      key: "partDescription",
      label: "Part Description",
      accessor: "partDescription",
      type: "text",
    },
    {
      key: "partNoDrawingNo",
      label: "Part No / Drawing No",
      accessor: "partNoDrawingNo",
      type: "text",
    },
    {
      key: "quantityReceived",
      label: "Qty Received",
      accessor: "quantityReceived",
      type: "text",
      align: "right",
    },
    {
      key: "supplier",
      label: "Supplier",
      accessor: "supplier",
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: "active",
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
    "requestNo",
    "date",
    "to",
    "deviationRequestedBy",
    "customerName",
    "productName",
    "partDescription",
    "partNoDrawingNo",
    "quantityReceived",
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
        title="Engineering Deviation Request/Note"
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
        emptyMessage="No Engineering Deviation Requests found"
        loadingMessage="Loading Engineering Deviation Requests..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="EngineeringDeviationRequests"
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

export default EngineeringDeviationRequestList;