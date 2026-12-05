// InwardInspectionList.jsx
import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import inwardInspectionAPI from "../../../api/quality/inwardInspectionAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateInwardInspectionPDF from "./InwardInspectionPDF";

const InwardInspectionList = ({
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

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const response = await inwardInspectionAPI.getInwardInspectionByOrgId(
        ORG_ID,
        BRANCH_ID,
      );

      console.log("Inward Inspection List Response:", response);

      const data = Array.isArray(response) ? response : [];
      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(data);
    } catch (error) {
      console.error("Failed to load inward inspections:", error);
      setRecords([]);
      toast.error("Failed to fetch Inward Inspections");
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
        raw.inwardInspectionDetailsResponseDTO || []
      ).map((d) => ({
        item: {
          itemCode: safeStr(d.item?.itemCode),
          itemDescription: safeStr(d.item?.itemDescription),
        },
        drawingNo: safeStr(d.drawingNo),
        orderQty: Number(d.orderQty) || 0,
        receivedQty: Number(d.receivedQty) || 0,
        acceptQty: Number(d.acceptQty) || 0,
        reworkQty: Number(d.reworkQty) || 0,
        rejectQty: Number(d.rejectQty) || 0,
        rate: Number(d.rate) || 0,
        amount: Number(d.amount) || 0,
      }));

      // Flatten measurements from all details
      const measurements = [];
      (raw.inwardInspectionDetailsResponseDTO || []).forEach((d) => {
        (d.inwardInspectionMeasurementsResponseDTO || []).forEach((m) => {
          measurements.push({
            parameters: safeStr(m.parameters),
            type: safeStr(m.type),
            spec: safeStr(m.spec),
            accCriteria: safeStr(m.accCriteria),
            uom: safeStr(m.uom),
            test1: safeStr(m.test1),
            test2: safeStr(m.test2),
            test3: safeStr(m.test3),
            test4: safeStr(m.test4),
            test5: safeStr(m.test5),
            status: safeStr(m.status),
            remarks: safeStr(m.remarks),
          });
        });
      });

      const attachments = (
        raw.inwardInspectionFileUploadDetailsResponseDTO || []
      ).map((a) => ({
        name: safeStr(a.name),
        fileName: safeStr(a.fileName),
        filePath: safeStr(a.filePath),
        contentType: safeStr(a.contentType),
        fileSize: Number(a.fileSize) || 0,
      }));

      const result = generateInwardInspectionPDF({
        company: {
          name: raw.branch?.branchName || "Company Name",
        },
        inspection: {
          docId: safeStr(raw.docId),
          header: {
            docId: safeStr(raw.docId),
            docDate: raw.docDate || "",
            inwardType: safeStr(raw.inwardType),
            plant: safeStr(raw.branch?.branchName || raw.branch?.branchCode),
            mrinGrnNo: safeStr(raw.mrinGrnNo),
            mrinGrnDate: raw.mrinGrnDate || "",
            timeOfInspection: safeStr(raw.timeOfInspection),
            grnTime: safeStr(raw.grnTime),
            isoExpiaryDate: raw.isoExpiaryDate || "",
            poPcJoNo: safeStr(raw.poPcJoNo),
            ppapSample: safeStr(raw.ppapSample),
            scheduleNo: safeStr(raw.scheduleNo),
            supInvNo: safeStr(raw.supInvNo),
            supInvDt: raw.supInvDt || "",
            financialYear: safeStr(raw.financialYear),
            checkedBy: safeStr(raw.checkedBy?.employeeName),
            approvedBy: safeStr(raw.approvedBy?.employeeName),
            result: safeStr(raw.result),
            considerations: safeStr(raw.considerations),
            disposalAction: safeStr(raw.disposalAction),
            notes: safeStr(raw.notes),
            supplierName: safeStr(raw.supplierCode?.supplierName),
            supplierCode: safeStr(raw.supplierCode?.supplierCode),
            gstNo: safeStr(raw.supplierCode?.gstNo),
            address: safeStr(raw.supplierCode?.address),
            gstApproval: safeStr(raw.supplierCode?.gstApproval),
            gstState: safeStr(raw.supplierCode?.gstSate),
            active: raw.active === "Active" || raw.active === true ? "Active" : "Inactive",
          },
          details,
          measurements,
          attachments,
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
      key: "docNo",
      label: "Doc No",
      accessor: (row) => row.docId || row.docNo || "",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Doc Date",
      accessor: (row) => row.docDate || "",
      type: "text",
    },
    {
      key: "plantId",
      label: "Plant",
      accessor: (row) => {
        if (row.branch) {
          return row.branch.branchName || row.branch.id;
        }
        if (row.plantId) {
          return typeof row.plantId === "object"
            ? row.plantId.branchName || row.plantId.id
            : row.plantId;
        }
        return "";
      },
      type: "text",
    },
    {
      key: "inwardType",
      label: "Inward Type",
      accessor: (row) => row.inwardType || "",
      type: "text",
    },
    {
      key: "supplierCode",
      label: "Supplier Code",
      accessor: (row) => {
        if (row.supplierCode) {
          return typeof row.supplierCode === "object"
            ? row.supplierCode.supplierCode || row.supplierCode.id
            : row.supplierCode;
        }
        return "";
      },
      type: "text",
    },
    {
      key: "supplierName",
      label: "Supplier Name",
      accessor: (row) => {
        if (row.supplierCode) {
          return typeof row.supplierCode === "object"
            ? row.supplierCode.supplierName || row.supplierCode.customerName || row.supplierCode.name || row.supplierCode.id
            : row.supplierCode;
        }
        if (row.supplierName) {
          return typeof row.supplierName === "object"
            ? row.supplierName.customerName || row.supplierName.name || row.supplierName.id
            : row.supplierName;
        }
        return "";
      },
      type: "text",
    },
    {
      key: "mrnNo",
      label: "MRN/SC GRN No",
      accessor: (row) => row.mrinGrnNo || row.mrnNo || row.mrnScGrnNo || "",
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
    "docNo",
    "docDate",
    "inwardType",
    "mrinGrnNo",
    "mrnNo",
    "mrnScGrnNo",
    "supplierCode.supplierCode",
    "supplierCode.supplierName",
    "branch.branchName",
  ];

  const filterOptions = [
    { value: "all", label: "All", field: null },
    {
      value: "approved",
      label: "Approved",
      field: "approved",
      filterValue: true,
      activeValue: true,
    },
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
      activeValue: "Active",
    },
  ];

  return (
    <>
      <CommonListViewTable
        title="Inward Inspection"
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
        emptyMessage="No Inward Inspections found"
        loadingMessage="Loading Inward Inspections..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="InwardInspections"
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

export default InwardInspectionList;