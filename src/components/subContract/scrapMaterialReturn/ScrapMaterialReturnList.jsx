import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import scrapMaterialReturnAPI from "../../../api/scrapMaterialReturnAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateScrapMaterialReturnPdf from "./ScrapMaterialReturnPdf";

const ScrapMaterialReturnList = ({
  onAddNew,
  onEdit,
  refreshTrigger,
  onBack,
}) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  const formatDate = (value) => {
    if (!value) return "-";
    try {
      const d = new Date(value);
      if (isNaN(d.getTime())) return value;
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const yyyy = d.getFullYear();
      return `${dd}/${mm}/${yyyy}`;
    } catch {
      return value;
    }
  };

  const normalize = (r) => ({
    ...r,
    docDateText: formatDate(r.docDate || r.documentDate),
    entryForText: r.entryFor?.code || r.entryFor?.description || "-",
    vendorText: r.vendorId?.customerName || "-",
    toLocationText: r.toLocation?.locationName || "-",
    vendorLocationText: r.vendorLocation?.locationName || "-",
    entryTypeText: r.entryType || "-",
    statusText:
      r.active === "Inactive" || r.active === false ? "Inactive" : "Active",
  });

  const loadRecords = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      setRecords([]);
      return;
    }

    try {
      setLoading(true);

      const data = await scrapMaterialReturnAPI.getScrapMaterialReturnByOrgId(
        ORG_ID,
        BRANCH_ID
      );

      const rows = Array.isArray(data) ? data.map(normalize) : [];

      rows.sort((a, b) => (b.id || 0) - (a.id || 0));

      setRecords(rows);
    } catch (error) {
      console.error("Failed to fetch Scrap/Material Return records:", error);
      setRecords([]);
      toast.error("Failed to fetch Scrap/Material Return records");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  const handleEdit = (row) => {
    onEdit?.(row);
  };

  const handleDownload = async (row) => {
    try {
      const raw = row?._raw || row;

      if (!raw) {
        toast.error("Invalid record data");
        return;
      }

      const result = generateScrapMaterialReturnPdf(raw);

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate PDF preview");
      }
    } catch (error) {
      console.error("Error generating scrap material return PDF:", error);
      toast.error(
        `Failed to generate PDF: ${error?.message || "Unknown error"}`
      );
    }
  };

  const closePdfPreview = () => {
    if (pdfPreview?.blobUrl) {
      URL.revokeObjectURL(pdfPreview.blobUrl);
    }
    setPdfPreview(null);
  };

  const columns = [
    {
      key: "docId",
      label: "Doc No",
      accessor: "docId",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Doc Date",
      accessor: "docDateText",
      type: "text",
      noWrap: true,
    },
    {
      key: "entryFor",
      label: "Entry For",
      accessor: "entryForText",
      type: "text",
    },
    {
      key: "entryType",
      label: "Entry Type",
      accessor: "entryTypeText",
      type: "text",
    },
    {
      key: "vendor",
      label: "Vendor",
      accessor: "vendorText",
      type: "text",
    },
    {
      key: "toLocation",
      label: "To Location",
      accessor: "toLocationText",
      type: "text",
    },
    {
      key: "docNo",
      label: "Document No",
      accessor: "docNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "financialYear",
      label: "Fin. Year",
      accessor: "financialYear",
      type: "text",
      noWrap: true,
    },
    {
      key: "createdBy",
      label: "Created By",
      accessor: "createdBy",
      type: "text",
      noWrap: true,
    },
    {
      key: "active",
      label: "Status",
      accessor: "statusText",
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
    "docDateText",
    "entryForText",
    "entryTypeText",
    "vendorText",
    "toLocationText",
    "docNo",
    "createdBy",
    "financialYear",
  ];

  const filterOptions = [
    {
      value: "all",
      label: "All",
      field: null,
    },
    {
      value: "active",
      label: "Active",
      field: "statusText",
      filterValue: "Active",
      activeValue: "Active",
    },
    {
      value: "inactive",
      label: "Inactive",
      field: "statusText",
      filterValue: "Inactive",
      activeValue: "Inactive",
    },
    {
      value: "material-return",
      label: "Material Return",
      field: "entryForText",
      filterValue: "Material Return",
      activeValue: "Material Return",
    },
    {
      value: "scrap",
      label: "Scrap",
      field: "entryForText",
      filterValue: "Scrap",
      activeValue: "Scrap",
    },
    {
      value: "rejection",
      label: "Rejection",
      field: "entryForText",
      filterValue: "Rejection",
      activeValue: "Rejection",
    },
  ];

  return (
    <>
      <CommonListViewTable
        title="Scrap/Material Return/Rejection"
        data={records}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        filterOptions={filterOptions}
        defaultFilter="all"
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={handleEdit}
        onDownload={handleDownload}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Scrap/Material Return records found"
        loadingMessage="Loading Scrap/Material Return records..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="ScrapMaterialReturns"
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

export default ScrapMaterialReturnList;