// MaintenanceServiceRequestList.jsx
import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import maintenanceServiceRequestAPI from "../../../api/plantMaintenance/maintenanceServiceRequestAPI";
import { useToast } from "../../Toast/ToastContext";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateMaintenanceServiceRequestPDF from "./MaintenanceServiceRequestPDF";

const MaintenanceServiceRequestList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [requestData, setRequestData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const { addToast } = useToast();

  const ORG_ID = Number(localStorage.getItem("orgId"));

  const loadServiceRequests = useCallback(async () => {
    if (!ORG_ID) {
      setRequestData([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const list =
        await maintenanceServiceRequestAPI.getMaintenanceServiceRequestByOrgId(
          ORG_ID
        );

      const sorted = (list || []).sort(
        (a, b) => Number(b.id || 0) - Number(a.id || 0)
      );
      setRequestData(sorted);
    } catch (error) {
      console.error("Failed to load maintenance service requests:", error);
      addToast("Failed to fetch maintenance service requests", "error");
      setRequestData([]);
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, addToast]);

  useEffect(() => {
    loadServiceRequests();
  }, [loadServiceRequests, refreshTrigger]);

  const safeStr = (v) => {
    if (v === undefined || v === null) return "";
    const s = String(v).trim();
    return s.length === 0 ? "" : s;
  };

  const handleDownloadPDF = (row) => {
    try {
      const raw = row || {};

      const result = generateMaintenanceServiceRequestPDF({
        company: {
          name: "Company Name", // API doesn't return branch name at root
        },
        serviceRequest: {
          id: raw.id,
          docId: safeStr(raw.docId),
          header: {
            docId: safeStr(raw.docId),
            closingDate: raw.closingDate || "",
            reportedDate: raw.closingDate || "", // Fallback to closingDate
            plant: "N/A", // Not in payload
            reportedTime: safeStr(raw.reportedTime),
            belongTo: safeStr(raw.belongTo?.description || raw.belongTo?.code),
            department: safeStr(
              raw.department?.departmentName || raw.department?.departmentCode
            ),
            requestedBy: safeStr(raw.requestedBy?.employeeName),
            preparedBy: safeStr(raw.preparedBy?.employeeName),
            priority: safeStr(raw.priority?.description || raw.priority?.code),
            completed: safeStr(raw.completed),
            approvedBy: safeStr(raw.approvedBy),
            mailId: safeStr(raw.mailId),
            phoneNo: safeStr(raw.phoneNo),
            serviceRequired: safeStr(raw.serviceRequired),
            remarks: safeStr(raw.remarks),
            active: raw.active === true || raw.active === "Active" ? "Active" : "Inactive",
          },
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
      key: "mpNo",
      label: "MP No",
      accessor: (row) => row.docId || row.mpNo || "-",
      type: "text",
    },
    {
      key: "reportedDate",
      label: "Reported Date",
      accessor: (row) => row.reportedDate || row.closingDate || "-",
      type: "date",
    },
    {
      key: "belongTo",
      label: "Belong To",
      accessor: (row) =>
        row.belongTo?.description || row.belongTo?.code || "-",
      type: "text",
    },
    {
      key: "department",
      label: "Department",
      accessor: (row) =>
        row.department?.departmentName ||
        row.department?.departmentCode ||
        "-",
      type: "text",
    },
    {
      key: "requestedBy",
      label: "Requested By",
      accessor: (row) => row.requestedBy?.employeeName || "-",
      type: "text",
    },
    {
      key: "priority",
      label: "Priority",
      accessor: (row) =>
        row.priority?.description || row.priority?.code || "-",
      type: "badge",
    },
    {
      key: "completed",
      label: "Completed",
      accessor: (row) => row.completed || "-",
      type: "badge",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) => (row.active ? "Active" : "Inactive"),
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

  const searchFields = [
    "belongTo.description",
    "department.departmentName",
    "requestedBy.employeeName",
    "priority.description",
  ];

  return (
    <>
      <div className="h-full flex flex-col">
        <CommonListViewTable
          title="Maintenance Service Request"
          data={requestData}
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
          emptyMessage="No Maintenance Service Requests found"
          loadingMessage="Loading Maintenance Service Requests..."
          enableRefresh={true}
          onRefresh={loadServiceRequests}
          enableExport={true}
          exportFileName="MaintenanceServiceRequests"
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

export default MaintenanceServiceRequestList;