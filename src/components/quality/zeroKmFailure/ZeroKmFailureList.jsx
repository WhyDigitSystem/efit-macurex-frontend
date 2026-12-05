// ZeroKmFailureList.jsx
import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import zeroKmFailureAPI from "../../../api/quality/zeroKmFailureAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateZeroKmFailurePDF from "./ZeroKmFailurePDF";

const ZeroKmFailureList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const data = await zeroKmFailureAPI.getZeroKmFailureEntryByOrgId(
        ORG_ID,
        BRANCH_ID,
      );
      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(data);
    } catch (error) {
      console.error("Failed to load zero km failure entries:", error);
      setRecords([]);
      toast.error("Failed to fetch Zero Km Failure Entries");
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

      const details = (raw.zeroEntryDetailResponseDTO || []).map((d) => ({
        partNo: {
          itemCode: safeStr(d.partNo?.itemCode),
          itemDescription: safeStr(d.partNo?.itemDescription),
        },
        partName: safeStr(d.partName),
        failureQty: Number(d.failureQty) || 0,
        reason: safeStr(d.reason),
      }));

      const result = generateZeroKmFailurePDF({
        company: {
          name: raw.branch?.branchName || "Company Name",
        },
        failure: {
          docId: safeStr(raw.docId),
          header: {
            docId: safeStr(raw.docId),
            docDate: raw.docDate || "",
            plant: safeStr(raw.branch?.branchName || raw.branch?.branchCode),
            partyName: safeStr(raw.partyName),
            customerCode: safeStr(raw.customer?.customerCode),
            financialYear: safeStr(raw.financialYear),
            active: raw.active === true || raw.active === "Active" ? "Active" : "Inactive",
            createdBy: safeStr(raw.createdBy),
            remarks: safeStr(raw.remarks),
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
      label: "Doc No",
      accessor: (row) => row.docId,
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Doc Date",
      accessor: (row) => row.docDate,
      type: "text",
    },
    {
      key: "branch",
      label: "Plant",
      accessor: (row) =>
        typeof row.branch === "object"
          ? row.branch.branchName || row.branch.branchCode || row.branch.id
          : row.branch,
      type: "text",
    },
    {
      key: "customer",
      label: "Party",
      accessor: (row) =>
        typeof row.customer === "object"
          ? row.customer.customerCode || row.customer.id
          : row.customer,
      type: "text",
    },
    {
      key: "partyName",
      label: "Party Name",
      accessor: (row) => row.partyName,
      type: "text",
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
    "docDate",
    "branch",
    "branch.branchName",
    "customer",
    "customer.customerCode",
    "partyName",
  ];

  return (
    <>
      <CommonListViewTable
        title="Zero Km Failure Entry"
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
        emptyMessage="No Zero Km Failure Entries found"
        loadingMessage="Loading Zero Km Failure Entries..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="ZeroKmFailures"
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

export default ZeroKmFailureList;