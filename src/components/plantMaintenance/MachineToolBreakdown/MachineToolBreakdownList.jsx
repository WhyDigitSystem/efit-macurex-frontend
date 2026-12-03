// MachineToolBreakdownList.jsx
import React, { useEffect, useState, useCallback } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import machineToolBreakdownAPI from "../../../api/machineToolBreakdownAPI";
import generateMachineToolBreakdownPDF from "./MachineToolBreakdownPDF";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import { useToast } from "../../Toast/ToastContext";

const MachineToolBreakdownList = ({ onAddNew, onEdit, onBack }) => {
  const { addToast } = useToast();
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const orgId = localStorage.getItem("orgId");
  const branchId = localStorage.getItem("branchId");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await machineToolBreakdownAPI.getMachineToolBreakdownByOrgId(
        orgId,
        branchId,
      );

      const mapped = (list || []).map((row) => ({
        id: row.id,
        breakdownNo: row.docId || row.breakdownNo || `MTB-${row.id}`,
        plantId: row.branch?.branchName || "-",
        department: row.department?.departmentName || "-",
        machineTool:
          row.selectMachineToolInst?.applicableFor ||
          row.selectMachineToolInst?.apllicableFor ||
          "-",
        date: row.reportedDate || "-",
        machineName: row.machineName || "-",
        location: row.location || "-",
        maintenanceType: row.maintenanceType?.description || "-",
        breakdownType: row.breakdownType?.description || "-",
        operatorName: row.operatorName?.employeeName || "-",
        active: row.active,
        raw: row,
      }));

      mapped.sort((a, b) => b.id - a.id);
      setData(mapped);
    } catch (error) {
      console.error("Failed to load machine tool breakdown list:", error);
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [orgId, branchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEdit = (row) => {
    onEdit(row.raw || row);
  };

  const safeStr = (v) => {
    if (v === undefined || v === null) return "";
    const s = String(v).trim();
    return s.length === 0 ? "" : s;
  };

  const handleDownloadPDF = (row) => {
    try {
      const raw = row.raw || {};

      const attachments = (raw.machineToolBreakdownAttchmentResponseDTO || []).map(
        (a) => ({
          name: safeStr(a.name),
          fileName: safeStr(a.fileName),
          filePath: safeStr(a.filePath),
          contentType: safeStr(a.contentType),
        }),
      );

      const result = generateMachineToolBreakdownPDF({
        company: {
          name: raw.branch?.branchName || "Company Name",
        },
        breakdown: {
          docId: safeStr(raw.docId || row.breakdownNo),
          reportedDate: raw.reportedDate || row.date || "",
          branchName: safeStr(
            raw.branch?.branchName || raw.branch?.branchCode || row.plantId,
          ),
          department: safeStr(
            raw.department?.departmentName ||
            raw.department?.departmentCode ||
            row.department,
          ),
          financialYear: safeStr(raw.financialYear),
          active: raw.active === true || raw.active === "Active" ? "Active" : "Inactive",
          machineTool:
            safeStr(raw.selectMachineToolInst?.applicableFor) ||
            safeStr(raw.selectMachineToolInst?.apllicableFor) ||
            row.machineTool,
          machineToolIdInst: safeStr(raw.machineToolIdInst),
          machineName: safeStr(raw.machineName),
          location: safeStr(raw.location),
          pmCheckListNo: safeStr(raw.pmCheckListNo?.pmCheckListNo),
          operatorName: safeStr(raw.operatorName?.employeeName),
          breakdownTime: safeStr(raw.breakdownTime),
          reportedTime: safeStr(raw.reportedTime),
          estimatedTime: safeStr(raw.estimatedTime),
          maintenanceType: safeStr(
            raw.maintenanceType?.description || row.maintenanceType,
          ),
          natureOfBreakdown: safeStr(raw.natureOfBreakdown?.description),
          breakdownType: safeStr(
            raw.breakdownType?.description || row.breakdownType,
          ),
          natureOfProblem: safeStr(raw.natureOfProblem),
          remarks: safeStr(raw.remarks),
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
      key: "breakdownNo",
      label: "Breakdown No",
      accessor: "breakdownNo",
      type: "text",
      noWrap: true,
    },
    { key: "plantId", label: "Plant ID", accessor: "plantId", type: "text" },
    {
      key: "department",
      label: "Department",
      accessor: "department",
      type: "text",
    },
    {
      key: "machineTool",
      label: "Machine/Tool",
      accessor: "machineTool",
      type: "text",
    },
    {
      key: "machineName",
      label: "Machine Name",
      accessor: "machineName",
      type: "text",
    },
    {
      key: "date",
      label: "Date",
      accessor: "date",
      type: "text",
      noWrap: true,
    },
    { key: "location", label: "Location", accessor: "location", type: "text" },
    {
      key: "maintenanceType",
      label: "Maintenance Type",
      accessor: "maintenanceType",
      type: "text",
    },
    {
      key: "breakdownType",
      label: "Breakdown Type",
      accessor: "breakdownType",
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: "active",
      type: "status",
      statusVariants: {
        true: {
          label: "Active",
          className:
            "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
        },
        false: {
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
    "breakdownNo",
    "plantId",
    "department",
    "machineTool",
    "machineName",
    "location",
    "maintenanceType",
    "operatorName",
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
        title="Machine/Tool Breakdown"
        data={data}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        filterOptions={filterOptions}
        defaultFilter="all"
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={handleEdit}
        onDownload={handleDownloadPDF}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Machine/Tool Breakdown records found"
        loadingMessage="Loading Machine/Tool Breakdown records..."
        enableRefresh={true}
        onRefresh={loadData}
        enableExport={true}
        exportFileName="Machine_Tool_Breakdown"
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

export default MachineToolBreakdownList;