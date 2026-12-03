// ActivitiesCarriedOutList.jsx
import React, { useEffect, useState, useCallback } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import activitiesCarriedOutAPI from "../../../api/plantMaintenance/activitiesCarriedOutAPI";
import { useToast } from "../../Toast/ToastContext";
import generateActivitiesCarriedOutPDF from "./ActivitiesCarriedOutPDF";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";

// "2026-10-16" -> "16/10/2026"
const fmtDate = (v) => {
  if (!v) return "";
  const [y, m, d] = String(v).slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : String(v);
};

const toListRow = (r) => {
  const details = r.activitiesCarriedOutDetailsResponseDTO || [];
  const components = r.activitiesCarriedOutComponentDetailsResponseDTO || [];

  const allCompleted =
    details.length > 0 &&
    details.every((d) => String(d.status).toLowerCase() === "completed");

  return {
    id: r.id,
    docId: r.docId,
    plantId: r.branch?.branchName || r.branch?.branchCode || "",
    department:
      r.department?.departmentName || r.department?.departmentCode || "",
    machineTool: [r.selectMachineToolInst?.applicableFor, r.machineToolInstNo]
      .filter(Boolean)
      .join(" - "),
    date: fmtDate(r.docDate),
    maintenanceType: r.maintenanceType?.description || "",
    status: allCompleted ? "Completed" : "Pending",
    totalAmount: components
      .reduce((a, c) => a + (Number(c.amount) || 0), 0)
      .toFixed(2),
    active: r.active === "Active" || r.active === true,
    // normalised copy used to open the form without another call
    raw: activitiesCarriedOutAPI.toFormData(r),
    // keep the original API response for the PDF generator
    _raw: r,
  };
};

const ActivitiesCarriedOutList = ({ onAddNew, onEdit, onBack }) => {
  const { addToast } = useToast();
  const orgId = localStorage.getItem("orgId");
  const branchId = localStorage.getItem("branchId");

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const loadData = useCallback(async () => {
    if (!orgId || !branchId) return;
    setLoading(true);
    try {
      const list = await activitiesCarriedOutAPI.getActivitiesCarriedOutByOrgId(
        orgId,
        branchId,
      );
      const rows = list.map(toListRow);
      rows.sort((a, b) => b.id - a.id);
      setData(rows);
    } catch (err) {
      console.error("Failed to load Activities Carried Out:", err);
      addToast("Failed to load Activities Carried Out records", "error");
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [orgId, branchId, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Fetch the latest copy by id; fall back to the list's copy if that fails
  const handleEdit = async (row) => {
    try {
      const fresh = await activitiesCarriedOutAPI.getActivitiesCarriedOutById(
        row.id,
      );
      onEdit(fresh || row.raw);
    } catch {
      onEdit(row.raw);
    }
  };

  const safeStr = (v) => {
    if (v === undefined || v === null) return "";
    const s = String(v).trim();
    return s.length === 0 ? "" : s;
  };

  const safeNum = (v) => {
    if (v === undefined || v === null || v === "") return 0;
    const n = Number(v);
    return isNaN(n) ? 0 : n;
  };

  const handleDownloadPDF = (row) => {
    try {
      // Use the original API payload stored in _raw
      const raw = row._raw || {};

      // Normalise details
      const details = (raw.activitiesCarriedOutDetailsResponseDTO || []).map(
        (d) => ({
          scheduledActivity: safeStr(d.scheduledActivity),
          item: {
            itemCode: safeStr(d.item?.itemCode),
            itemDescription: safeStr(d.item?.itemDescription),
            unit: safeStr(
              d.item?.unit?.unitId || d.item?.unit?.unitDescription,
            ),
          },
          fromTime: safeStr(d.fromTime),
          toTime: safeStr(d.toTime),
          checkingPoints: safeStr(d.checkingPoints),
          parameter: safeStr(d.parameter),
          activitiesCarriedOut: safeStr(d.activitiesCarriedOut),
          status: safeStr(d.status),
          date: d.date || "",
          nextActivity: safeStr(d.nextActivity),
          frequency: safeStr(d.frequency),
          nextScheduleDate: d.nextScheduleDate || "",
          noOfHrs: safeNum(d.noOfHrs),
        }),
      );

      // Normalise components
      const components = (
        raw.activitiesCarriedOutComponentDetailsResponseDTO || []
      ).map((c) => ({
        item: {
          itemCode: safeStr(c.item?.itemCode),
          itemDescription: safeStr(c.item?.itemDescription),
          unit: safeStr(c.item?.unit?.unitId || c.item?.unit?.unitDescription),
        },
        reqQty: safeNum(c.reqQty),
        rate: safeNum(c.rate),
        amount: safeNum(c.amount),
        remarks: safeStr(c.remarks),
      }));

      const result = generateActivitiesCarriedOutPDF({
        company: {
          name: raw.branch?.branchName || "Company Name",
        },
        activity: {
          docId: safeStr(raw.docId || row.docId),
          date: raw.docDate || row.date || "",
          branchName: safeStr(
            raw.branch?.branchName || raw.branch?.branchCode || row.plantId,
          ),
          department: safeStr(
            raw.department?.departmentName ||
            raw.department?.departmentCode ||
            row.department,
          ),
          maintenanceType: safeStr(
            raw.maintenanceType?.description || row.maintenanceType,
          ),
          financialYear: safeStr(raw.financialYear),
          machineTool: [
            raw.selectMachineToolInst?.applicableFor,
            raw.machineToolInstNo,
          ]
            .filter(Boolean)
            .join(" - "),
          machineToolInstNo: safeStr(raw.machineToolInstNo),
          pmCheckListNo: safeStr(raw.pmCheckListNo?.pmCheckListNo),
          fromLocation: safeStr(
            raw.fromLocation?.locationName || raw.fromLocation,
          ),
          checkedBy: safeStr(raw.checkedBy?.employeeName),
          createdBy: safeStr(raw.createdBy),
          status: row.status,
          active:
            raw.active === "Active" || raw.active === true
              ? "Active"
              : "Inactive",
          cancelRemarks: safeStr(raw.cancelRemarks),
        },
        details,
        components,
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
      key: "docId",
      label: "Doc ID",
      accessor: "docId",
      type: "text",
      noWrap: true,
    },
    {
      key: "plantId",
      label: "Plant ID",
      accessor: "plantId",
      type: "text",
    },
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
      key: "date",
      label: "Date",
      accessor: "date",
      type: "text",
      noWrap: true,
    },
    {
      key: "maintenanceType",
      label: "Maintenance Type",
      accessor: "maintenanceType",
      type: "text",
    },
    {
      key: "status",
      label: "Status",
      accessor: "status",
      type: "status",
      statusVariants: {
        Completed: {
          label: "Completed",
          className:
            "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
        },
        Pending: {
          label: "Pending",
          className:
            "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
        },
        "In Progress": {
          label: "In Progress",
          className:
            "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
        },
      },
    },
    {
      key: "totalAmount",
      label: "Total Amount",
      accessor: "totalAmount",
      type: "text",
      align: "right",
    },
    {
      key: "active",
      label: "Active",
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
    "docId",
    "plantId",
    "department",
    "machineTool",
    "maintenanceType",
  ];

  const filterOptions = [
    {
      value: "all",
      label: "All",
      field: null,
    },
    {
      value: "completed",
      label: "Completed",
      field: "status",
      filterValue: "completed",
      activeValue: "Completed",
    },
    {
      value: "pending",
      label: "Pending",
      field: "status",
      filterValue: "pending",
      activeValue: "Pending",
    },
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
        title="Activities Carried Out"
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
        emptyMessage="No Activities Carried Out records found"
        loadingMessage="Loading Activities Carried Out records..."
        enableRefresh={true}
        onRefresh={loadData}
        enableExport={true}
        exportFileName="Activities_Carried_Out"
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

export default ActivitiesCarriedOutList;