import React, { useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import { useToast } from "../../Toast/ToastContext";
import lcInvoiceAPI from "../../../api/LabourCharges/lcInvoiceAPI";

const LCInvoiceList = ({ onAddNew, onEdit, onBack }) => {
  const [orgId] = useState(Number(localStorage.getItem("orgId")) || 0);
  const [branchId] = useState(Number(localStorage.getItem("branchId")) || 0);
  const { addToast } = useToast();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const records = await lcInvoiceAPI.getLCInvoiceByOrgId(branchId, orgId);

      const mapped = (records || [])
        .map((item) => ({
          id: item.id ?? item.docId,
          invoiceNo: item.docId || "",
          plantId: item.branch?.branchName || item.branch?.branchCode || "",
          department:
            item.department?.departmentName ||
            item.department?.departmentCode ||
            "",
          customerName: item.customerId?.customerName || "",
          lcPoNo: item.lcpoNo || "",
          invoiceDate: item.docDate || "",
          totalAmount:
            item.totalAmount != null ? Number(item.totalAmount) : "",
          active: item.active === true,
          raw: item,
        }))
        .sort((a, b) => String(b.invoiceNo).localeCompare(String(a.invoiceNo)));

      setData(mapped);
    } catch (error) {
      console.error("Failed to load LC Invoice records:", error);
      addToast("Failed to load LC Invoice records", "error");
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEdit = (row) => {
    onEdit(row);
  };

  const columns = [
    {
      key: "invoiceNo",
      label: "LC Invoice No",
      accessor: "invoiceNo",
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
      key: "customerName",
      label: "Customer Name",
      accessor: "customerName",
      type: "text",
    },
    { key: "lcPoNo", label: "LC PO No", accessor: "lcPoNo", type: "text" },
    {
      key: "invoiceDate",
      label: "Invoice Date",
      accessor: "invoiceDate",
      type: "date",
      noWrap: true,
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
    "invoiceNo",
    "plantId",
    "department",
    "customerName",
    "lcPoNo",
  ];

  const filterOptions = [
    { value: "all", label: "All", field: null },
    {
      value: "active",
      label: "Active",
      field: "active",
      filterValue: "active",
      activeValue: true,
    },
    {
      value: "inactive",
      label: "Inactive",
      field: "active",
      filterValue: "inactive",
      activeValue: true,
    },
  ];

  return (
    <CommonListViewTable
      title="LC Invoice - Tax Invoice"
      data={data}
      loading={loading}
      columns={columns}
      searchFields={searchFields}
      filterOptions={filterOptions}
      defaultFilter="all"
      onBack={onBack}
      onAddNew={onAddNew}
      onEdit={handleEdit}
      onView={false}
      showSerialNumber={true}
      itemsPerPageOptions={[5, 10, 20, 50, 100]}
      defaultItemsPerPage={10}
      emptyMessage="No LC Invoice records found"
      loadingMessage="Loading LC Invoice records..."
      enableRefresh={true}
      onRefresh={loadData}
      enableExport={true}
      exportFileName="LC_Invoice"
    />
  );
};

export default LCInvoiceList;
