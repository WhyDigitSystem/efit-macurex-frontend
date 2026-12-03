// MachineToolsScrapNoteList.jsx
import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import machineToolsScrapNoteAPI from "../../../api/plantMaintenance/machineToolsScrapNoteAPI";
import { useToast } from "../../Toast/ToastContext";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateMachineToolsScrapNotePDF from "./MachineToolsScrapNotePDF";

const MachineToolsScrapNoteList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [scrapNoteData, setScrapNoteData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const { addToast } = useToast();

  const ORG_ID = Number(localStorage.getItem("orgId"));
  const BRANCH_ID = Number(localStorage.getItem("branchId"));

  const loadScrapNotes = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      setScrapNoteData([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const list =
        await machineToolsScrapNoteAPI.getMachineToolsScrapNoteByOrgId(
          BRANCH_ID,
          ORG_ID
        );

      const sorted = (list || []).sort(
        (a, b) => Number(b.id || 0) - Number(a.id || 0)
      );
      setScrapNoteData(sorted);
    } catch (error) {
      console.error("Failed to load machine tools scrap notes:", error);
      addToast("Failed to fetch machine tools scrap notes", "error");
      setScrapNoteData([]);
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID, addToast]);

  useEffect(() => {
    loadScrapNotes();
  }, [loadScrapNotes, refreshTrigger]);

  const safeStr = (v) => {
    if (v === undefined || v === null) return "";
    const s = String(v).trim();
    return s.length === 0 ? "" : s;
  };

  const handleDownloadPDF = (row) => {
    try {
      const raw = row || {};

      const details = (raw.machineToolsScrapNoteDetailsResponseDTO || []).map(
        (d) => ({
          item: {
            itemCode: safeStr(d.item?.itemCode),
            itemDescription: safeStr(d.item?.itemDescription),
            drawingNo: safeStr(d.item?.drawingNo),
          },
          stock: Number(d.stock) || 0,
          quantity: Number(d.quantity) || 0,
          rate: Number(d.rate) || 0,
          value: Number(d.value) || 0,
        })
      );

      const attachments = (
        raw.machineToolsScrapNoteAttachmentResponseDTO || []
      ).map((a) => ({
        name: safeStr(a.name),
        fileName: safeStr(a.fileName),
        filePath: safeStr(a.filePath),
        contentType: safeStr(a.contentType),
        fileSize: Number(a.fileSize) || 0,
      }));

      const result = generateMachineToolsScrapNotePDF({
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
              raw.departement?.departmentName ||
                raw.department?.departmentName ||
                raw.departement?.departmentCode ||
                raw.department?.departmentCode
            ),
            belongsTo: safeStr(raw.belongsTo?.description),
            time: safeStr(raw.time),
            fromLocation: safeStr(raw.fromLocation?.locationName),
            toLocation: safeStr(raw.toLocation?.locationName),
            financialYear: safeStr(raw.financialYear),
            preparedBy: safeStr(raw.preparedBy?.employeeName),
            authorizedBy: safeStr(raw.authorizedBy?.employeeName),
            active: raw.active === "Active" || raw.active === true ? "Active" : "Inactive",
            productionApproval: safeStr(raw.productionApproval),
            qualityApproval: safeStr(raw.qualityApproval),
            storeApproval: safeStr(raw.storeApproval),
            narration: safeStr(raw.narration),
          },
          details,
          attachments,
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        addToast("Failed to generate PDF preview", "error");
      }
    } catch (error) {
      console.error("PDF generation failed:", error);
      addToast("Failed to generate PDF: " + error.message, "error");
    }
  };

  const columns = [
    {
      key: "msnNo",
      label: "MSN No",
      accessor: (row) => row.docId || row.msnNo || "-",
      type: "text",
    },
    {
      key: "msnDate",
      label: "MSN Date",
      accessor: (row) => row.docDate || row.msnDate || "-",
      type: "date",
    },
    {
      key: "plant",
      label: "Plant ID",
      accessor: (row) =>
        row.branch?.branchName || row.branch?.branchCode || "-",
      type: "text",
    },
    {
      key: "department",
      label: "Department",
      accessor: (row) =>
        row.departement?.departmentName ||
        row.department?.departmentName ||
        row.departement?.departmentCode ||
        row.department?.departmentCode ||
        "-",
      type: "text",
    },
    {
      key: "fromLocation",
      label: "From Location",
      accessor: (row) => row.fromLocation?.locationName || "-",
      type: "text",
    },
    {
      key: "toLocation",
      label: "To Location",
      accessor: (row) => row.toLocation?.locationName || "-",
      type: "text",
    },
    {
      key: "storeApproval",
      label: "Store Approval",
      accessor: (row) => row.storeApproval || "-",
      type: "badge",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) =>
        row.active === "Active" || row.active === true
          ? "Active"
          : "Inactive",
      type: "status",
    },
    {
      key: "actions",
      label: "Actions",
      type: "actions",
      align: "center",
      width: "90px",
    },
  ];

  const searchFields = ["departement.departmentName", "belongsTo.description"];

  return (
    <>
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="Machine Tools Scrap Note"
          data={scrapNoteData}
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
          emptyMessage="No Machine Tools Scrap Notes found"
          loadingMessage="Loading Machine Tools Scrap Notes..."
          enableRefresh={true}
          onRefresh={loadScrapNotes}
          enableExport={true}
          exportFileName="MachineToolsScrapNotes"
        />
      </div>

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

export default MachineToolsScrapNoteList;