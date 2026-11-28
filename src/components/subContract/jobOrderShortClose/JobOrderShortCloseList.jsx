import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import jobOrderShortCloseAPI from "../../../api/jobOrderShortCloseAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateJobOrderShortClosePDF from "./JobOrderShortClosePDF";

const JobOrderShortCloseList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH_ID = Number(localStorage.getItem("branchId")) || 0;

  /* ==========================================================================
     HELPER
  ========================================================================== */

  const getValue = (value, fallback = "") => {
    if (value === null || value === undefined) {
      return fallback;
    }

    if (typeof value === "string" || typeof value === "number") {
      return value;
    }

    return (
      value.name ||
      value.customerName ||
      value.itemName ||
      value.branchName ||
      value.code ||
      value.customerCode ||
      value.id ||
      fallback
    );
  };

  /* ==========================================================================
     NORMALIZE BACKEND RESPONSE
  ========================================================================== */

  const normalizeRecord = (record) => {
    const customer = record?.customer || {};
    const branch = record?.branch || {};

    // Backend sends `active` as boolean true/false
    // CommonListViewTable status column expects string key matching statusVariants
    const isActive =
      record?.active === true ||
      String(record?.active).toLowerCase() === "true" ||
      String(record?.active).toLowerCase() === "active";

    return {
      ...record,

      /* Database id — required for Edit */
      id: record?.id,

      shortCloseNo: record?.docId || record?.shortCloseNo || "",

      date: record?.docDate || record?.date || "",

      customerId:
        customer?.customerCode ||
        customer?.customerId ||
        record?.customerId ||
        "",

      customerName: customer?.customerName || record?.customerName || "",

      jobOrderNo: record?.jobOrderNo || "",

      grnNo: record?.grnNo || record?.grnNumber || "",

      referenceForSC:
        record?.referenceForSc ||
        record?.referenceForSC ||
        "",

      /* For status column — string "Active" / "Inactive" */
      active: isActive ? "Active" : "Inactive",

      /* Keep raw boolean if needed elsewhere */
      _isActive: isActive,

      financialYear: record?.financialYear || "",

      createdBy: record?.createdBy || "",

      // Keep raw for PDF
      original: record,
    };
  };

  /* ==========================================================================
     LOAD RECORDS
  ========================================================================== */

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);

      if (!ORG_ID || !BRANCH_ID) {
        console.warn("Missing orgId or branchId", { ORG_ID, BRANCH_ID });
        setRecords([]);
        return;
      }

      const response =
        await jobOrderShortCloseAPI.getJobOrderShortCloseByOrgId(
          ORG_ID,
          BRANCH_ID
        );

      console.log("Job Order Short Close API Response:", response);

      // Unwrap response — handle multiple possible shapes
      let data = [];
      if (response?.paramObjectsMap?.jobOrderShortClose) {
        data = response.paramObjectsMap.jobOrderShortClose;
      } else if (
        response?.data?.paramObjectsMap?.jobOrderShortClose
      ) {
        data = response.data.paramObjectsMap.jobOrderShortClose;
      } else if (Array.isArray(response)) {
        data = response;
      }

      const normalizedData = (Array.isArray(data) ? data : []).map(
        normalizeRecord
      );

      normalizedData.sort(
        (a, b) => Number(b?.id || 0) - Number(a?.id || 0)
      );

      console.log("Job Order Short Close List:", normalizedData);

      setRecords(normalizedData);
    } catch (error) {
      console.error("Failed to load job order short closes:", error);
      setRecords([]);
      toast.error("Failed to fetch Job Order Short Closes");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  /* ==========================================================================
     INITIAL LOAD / REFRESH
  ========================================================================== */

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  /* ==========================================================================
     DOWNLOAD PDF
  ========================================================================== */

  const handleDownload = (row) => {
    try {
      const raw = row?.original || row;

      if (!raw || !raw.docId) {
        toast.error("Invalid job order short close data");
        return;
      }

      const result = generateJobOrderShortClosePDF(raw);

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate PDF preview");
      }
    } catch (error) {
      console.error("Error generating Job Order Short Close PDF:", error);
      toast.error(
        `Failed to generate PDF: ${error?.message || "Unknown error"}`
      );
    }
  };

  const closePdfPreview = () => {
    if (pdfPreview?.blobUrl) URL.revokeObjectURL(pdfPreview.blobUrl);
    setPdfPreview(null);
  };

  /* ==========================================================================
     COLUMNS
  ========================================================================== */

  const columns = [
    {
      key: "shortCloseNo",
      label: "Short Close No",
      accessor: "shortCloseNo",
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
      key: "customerId",
      label: "Customer Id",
      accessor: "customerId",
      type: "text",
      noWrap: true,
    },
    {
      key: "customerName",
      label: "Customer Name",
      accessor: "customerName",
      type: "text",
    },
    {
      key: "jobOrderNo",
      label: "Job Order No",
      accessor: "jobOrderNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "grnNo",
      label: "GRN No",
      accessor: "grnNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "referenceForSC",
      label: "Reference For SC",
      accessor: "referenceForSC",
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

  /* ==========================================================================
     SEARCH
  ========================================================================== */

  const searchFields = [
    "shortCloseNo",
    "date",
    "customerId",
    "customerName",
    "jobOrderNo",
    "grnNo",
    "referenceForSC",
    "financialYear",
  ];

  /* ==========================================================================
     FILTER — FIXED
  ========================================================================== */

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

  /* ==========================================================================
     RENDER
  ========================================================================== */

  return (
    <>
      <CommonListViewTable
        title="Job Order Short Close"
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
        emptyMessage="No Job Order Short Closes found"
        loadingMessage="Loading Job Order Short Closes..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="JobOrderShortCloses"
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

export default JobOrderShortCloseList;