// DICRList.jsx
import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import dailyInspectionCumRejectionDataAPI from "../../../api/quality/dailyInspectionCumRejectionDataAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateDICRPDF from "./DICRPDF";

const DICRList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const data = await dailyInspectionCumRejectionDataAPI.getDICRByOrgId(
        ORG_ID,
        BRANCH_ID,
      );
      const sortedData = Array.isArray(data)
        ? [...data].sort((a, b) => (b?.id || 0) - (a?.id || 0))
        : [];
      setRecords(sortedData);
    } catch (error) {
      setRecords([]);
      toast.error("Failed to fetch Daily Inspection Cum Rejection Data");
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
        raw.dailyInspectionCumRejectionDetailsResponseDTO || []
      ).map((d) => ({
        fgItem: {
          itemCode: safeStr(d.fgItem?.itemCode),
          itemDescription: safeStr(d.fgItem?.itemDescription),
        },
        stock: Number(d.stock) || 0,
        rate: Number(d.rate) || 0,
        inspectionQty: Number(d.inspectionQty) || 0,
        acceptedQty: Number(d.acceptedQty) || 0,
        reworkQty: Number(d.reworkQty) || 0,
        rejectionQty: Number(d.rejectionQty) || 0,
        scrapQty: Number(d.scrapQty) || 0,
      }));

      const result = generateDICRPDF({
        company: {
          name: raw.branch?.branchName || "Company Name",
        },
        dicr: {
          docId: safeStr(raw.docId),
          header: {
            docId: safeStr(raw.docId),
            docDate: raw.docDate || "",
            plant: safeStr(raw.branch?.branchName || raw.branch?.branchCode),
            belongsTo: safeStr(raw.belongsTo?.description),
            financialYear: safeStr(raw.financialYear),
            preparedBy: safeStr(raw.preparedBy?.employeeName),
            fromLocation: safeStr(raw.fromLocation?.locationName),
            toLocation: safeStr(raw.toLocation?.locationName),
            reworkLocation: safeStr(raw.reworkLocation?.locationName),
            rejectionLocation: safeStr(raw.rejectionLocation?.locationName),
            scrapLocation: safeStr(raw.scrapLocation?.locationName),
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
      key: "docId",
      label: "DICR No",
      accessor: (row) => row?.docId || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Date",
      accessor: (row) => row?.docDate || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "branch",
      label: "Plant",
      accessor: (row) => row?.branch?.branchName || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "belongsTo",
      label: "Belongs To",
      accessor: (row) => row?.belongsTo?.description || "",
      type: "text",
    },
    {
      key: "preparedBy",
      label: "Prepared By",
      accessor: (row) => row?.preparedBy?.employeeName || "",
      type: "text",
    },
    {
      key: "reworkLocation",
      label: "Rework Location",
      accessor: (row) => row?.reworkLocation?.locationName || "",
      type: "text",
    },
    {
      key: "rejectionLocation",
      label: "Rejection Location",
      accessor: (row) => row?.rejectionLocation?.locationName || "",
      type: "text",
    },
    {
      key: "scrapLocation",
      label: "Scrap Location",
      accessor: (row) => row?.scrapLocation?.locationName || "",
      type: "text",
    },
    {
      key: "toLocation",
      label: "To Location",
      accessor: (row) => row?.toLocation?.locationName || "",
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) => row?.active || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "financialYear",
      label: "Financial Year",
      accessor: (row) => row?.financialYear || "",
      type: "text",
      noWrap: true,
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
    "belongsTo",
    "preparedBy",
    "fromLocation",
    "reworkLocation",
    "rejectionLocation",
    "scrapLocation",
    "toLocation",
    "active",
    "financialYear",
  ];

  return (
    <>
      <CommonListViewTable
        title="Daily Inspection Cum Rejection Data"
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
        emptyMessage="No Daily Inspection Cum Rejection Data found"
        loadingMessage="Loading Daily Inspection Cum Rejection Data..."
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

export default DICRList;