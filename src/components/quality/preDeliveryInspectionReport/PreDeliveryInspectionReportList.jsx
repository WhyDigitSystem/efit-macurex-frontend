import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import preDeliveryInspectionReportAPI from "../../../api/quality/preDeliveryInspectionReportAPI";
import { toast } from "../../../utils/toast";

const PreDeliveryInspectionReportList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const data =
        await preDeliveryInspectionReportAPI.getPreDeliveryInspectionReportByOrgId(
          ORG_ID,
          BRANCH_ID,
        );
      const list = Array.isArray(data) ? data : [];
      list.sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(list);
    } catch (error) {
      console.error("Failed to load pre-delivery inspection reports:", error);
      setRecords([]);
      toast.error("Failed to fetch Pre-Delivery Inspection Reports");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  const columns = [
    {
      key: "docId",
      label: "Inspection No",
      accessor: (row) => row.docId || row.inspectionNo || "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "transferSlipNo",
      label: "Transfer Slip No",
      accessor: (row) => row.transferSlipNo || "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "transferSlipDate",
      label: "Transfer Slip Date",
      accessor: (row) => row.transferSlipDate || "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "date",
      label: "Date",
      accessor: (row) => row.date || "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "plantId",
      label: "Plant / Branch",
      accessor: (row) => {
        if (row.branch && typeof row.branch === "object") {
          return row.branch.branchName || row.branch.branchCode || row.branch.id;
        }
        if (row.plantId && typeof row.plantId === "object") {
          return row.plantId.branchName || row.plantId.plantName || row.plantId.id;
        }
        return row.plantName || row.plantId || "-";
      },
      type: "text",
      noWrap: true,
    },
    {
      key: "belongsTo",
      label: "Belongs To",
      accessor: (row) => row.belongsTo || "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "itemCode",
      label: "Item Code",
      accessor: (row) =>
        typeof row.itemCode === "object"
          ? row.itemCode.itemCode || row.itemCode.id
          : row.itemCode || "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "itemDescription",
      label: "Item Description",
      accessor: (row) =>
        typeof row.itemCode === "object"
          ? row.itemCode.itemDescription || row.itemDescription || "-"
          : row.itemDescription || "-",
      type: "text",
    },
    {
      key: "customerCode",
      label: "Customer Code",
      accessor: (row) =>
        typeof row.customerCode === "object"
          ? row.customerCode.customerCode || row.customerCode.id
          : row.customerCode || "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "customerName",
      label: "Customer Name",
      accessor: (row) =>
        typeof row.customerCode === "object"
          ? row.customerCode.customerName || row.customerName
          : row.customerName || "-",
      type: "text",
    },
    {
      key: "producedQty",
      label: "Produced Qty",
      accessor: (row) => row.producedQty ?? "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "qtyInspected",
      label: "Qty Inspected",
      accessor: (row) => row.qtyInspected ?? "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "qtyPassed",
      label: "Qty Passed",
      accessor: (row) => row.qtyPassed ?? "-",
      type: "text",
      noWrap: true,
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) => row.active || "Inactive",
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
    "transferSlipNo",
    "transferSlipDate",
    "date",
    "belongsTo",
    "branch.branchName",
    "branch.branchCode",
    "plantName",
    "itemCode",
    "itemCode.itemCode",
    "itemCode.itemDescription",
    "itemDescription",
    "customerCode",
    "customerCode.customerCode",
    "customerCode.customerName",
    "customerName",
    "producedQty",
    "qtyInspected",
    "qtyPassed",
    "prodSchOrdNo",
    "initialPlanNo",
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
    <CommonListViewTable
      title="Pre-Delivery Inspection Report"
      data={records}
      loading={loading}
      columns={columns}
      searchFields={searchFields}
      filterOptions={filterOptions}
      defaultFilter="all"
      onBack={onBack}
      onAddNew={onAddNew}
      onEdit={onEdit}
      onView={false}
      showSerialNumber={true}
      itemsPerPageOptions={[5, 10, 20, 50, 100]}
      defaultItemsPerPage={10}
      emptyMessage="No Pre-Delivery Inspection Reports found"
      loadingMessage="Loading Pre-Delivery Inspection Reports..."
      enableRefresh={true}
      onRefresh={loadRecords}
      enableExport={true}
      exportFileName="PreDeliveryInspectionReports"
    />
  );
};

export default PreDeliveryInspectionReportList;