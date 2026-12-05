// QualityScrapNoteList.jsx
import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import qualityScrapNoteAPI from "../../../api/quality/qualityScrapNoteAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateQualityScrapNotePDF from "./QualityScrapNotePDF";

const QualityScrapNoteList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const data = await qualityScrapNoteAPI.getQualityScrapNoteByOrgId(
        ORG_ID,
        BRANCH_ID,
      );
      const sorted = [...data].sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(sorted);
    } catch (error) {
      console.error("Failed to load quality scrap notes:", error);
      setRecords([]);
      toast.error("Failed to fetch Quality Scrap Notes");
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

      const details = (
        raw.qualityScrapNoteDetailsResponseDTO || []
      ).map((d) => ({
        item: {
          itemCode: safeStr(d.item?.itemCode),
          itemDescription: safeStr(d.item?.itemDescription),
          unit: {
            unitId: safeStr(d.item?.unit?.unitId),
            unitDescription: safeStr(d.item?.unit?.unitDescription),
          },
        },
        stock: Number(d.stock) || 0,
        quantity: Number(d.quantity) || 0,
        rate: Number(d.rate) || 0,
        value: Number(d.value) || 0,
      }));

      const result = generateQualityScrapNotePDF({
        company: {
          name: raw.branch?.branchName || "Company Name",
        },
        scrapNote: {
          docId: safeStr(raw.docId),
          header: {
            docId: safeStr(raw.docId),
            docDate: raw.docDate || "",
            plant: safeStr(raw.branch?.branchName || raw.branch?.branchCode),
            department: safeStr(
              raw.department?.departmentName || raw.department?.departmentCode
            ),
            belongsTo: safeStr(raw.belongsTo?.description),
            time: safeStr(raw.time),
            fromLocation: safeStr(raw.fromLocation?.locationName),
            toLocation: safeStr(raw.toLocation?.locationName),
            financialYear: safeStr(raw.financialYear),
            preparedBy: safeStr(raw.preparedBy?.employeeName),
            authorizedBy: safeStr(raw.authorizedBy?.employeeName),
            qualityApproval: safeStr(raw.qualityApproval),
            narration: safeStr(raw.narration),
            active: raw.active === "Active" || raw.active === true ? "Active" : "Inactive",
          },
          details,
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
      key: "plantId",
      label: "Plant",
      accessor: (row) => row.branch?.branchName,
      type: "text",
    },
    {
      key: "belongsTo",
      label: "Belongs To",
      accessor: (row) => row.belongsTo?.description,
      type: "text",
    },
    {
      key: "department",
      label: "Department",
      accessor: (row) =>
        row.department?.departmentName || row.department?.departmentCode,
      type: "text",
    },
    {
      key: "fromLocation",
      label: "From Location",
      accessor: (row) => row.fromLocation?.locationName,
      type: "text",
    },
    {
      key: "toLocation",
      label: "To Location",
      accessor: (row) => row.toLocation?.locationName,
      type: "text",
    },
    {
      key: "preparedBy",
      label: "Prepared By",
      accessor: (row) => row.preparedBy?.employeeName,
      type: "text",
    },
    {
      key: "totalScrapValue",
      label: "Total Scrap Value",
      accessor: (row) => row.totalScrapValue,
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

  const searchFields = [
    "docId",
    "snNo",
    "snDate",
    "branch.branchName",
    "belongsTo.description",
    "department.departmentName",
    "department.departmentCode",
    "fromLocation.locationName",
    "toLocation.locationName",
    "preparedBy.employeeName",
    "totalScrapValue",
  ];

  const filterOptions = [
    { value: "all", label: "All", field: null },
    {
      value: "active",
      label: "Active",
      field: "active",
      filterValue: "active",
      activeValue: "Active",
    },
    {
      value: "inactive",
      label: "Inactive",
      field: "active",
      filterValue: "inactive",
      activeValue: "Active",
    },
  ];

  return (
    <>
      <CommonListViewTable
        title="Quality Scrap Note"
        data={records}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        filterOptions={filterOptions}
        defaultFilter="all"
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={onEdit}
        onDownload={handleDownloadPDF}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Quality Scrap Notes found"
        loadingMessage="Loading Quality Scrap Notes..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="QualityScrapNotes"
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

export default QualityScrapNoteList;