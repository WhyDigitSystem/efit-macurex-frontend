import React, { useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import { useToast } from "../../Toast/ToastContext";
import lcMaterialReturnAPI from "../../../api/LabourCharges/lcMaterialReturnAPI";

const LCMaterialReturnList = ({ onAddNew, onEdit, onBack }) => {
  const [orgId] = useState(Number(localStorage.getItem("orgId")) || 0);
  const [branchId] = useState(Number(localStorage.getItem("branchId")) || 0);
  const { addToast } = useToast();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const list = await lcMaterialReturnAPI.getLCMaterialReturnByOrgId(
        branchId,
        orgId,
      );

      const mapped = (list || [])
        .map((item) => ({
          id: item.id,
          docNo: item.docId || "",
          plantId:
            item.branch?.branchName || item.branch?.branchCode || "",
          customerName:
            item.customer?.customerName || item.customer?.customerCode || "",
          invoiceNo: item.invoiceNo || "",
          returnType: item.returnType || "",
          netAmount:
            item.netAmount != null ? Number(item.netAmount).toFixed(2) : "",
          date: item.docDate || "",
          active: item.active === true,
          raw: item,
        }))
        .sort((a, b) => (b.id || 0) - (a.id || 0));

      setData(mapped);
    } catch (error) {
      console.error("Failed to load LC Material Return records:", error);
      setData([]);
      addToast("Failed to load LC Material Return records", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orgId && branchId) {
      loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, branchId]);

  const handleEdit = (row) => {
    onEdit(row);
  };

  const columns = [
    {
      key: "docNo",
      label: "Doc. No",
      accessor: "docNo",
      type: "text",
      noWrap: true,
    },
    { key: "plantId", label: "Branch", accessor: "plantId", type: "text" },
    {
      key: "customerName",
      label: "Customer Name",
      accessor: "customerName",
      type: "text",
    },
    {
      key: "invoiceNo",
      label: "Invoice No",
      accessor: "invoiceNo",
      type: "text",
    },
    {
      key: "returnType",
      label: "Return Type",
      accessor: "returnType",
      type: "text",
    },
    {
      key: "netAmount",
      label: "Net Amount",
      accessor: "netAmount",
      type: "text",
      align: "right",
    },
    {
      key: "date",
      label: "Date",
      accessor: "date",
      type: "date",
      noWrap: true,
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
    "docNo",
    "plantId",
    "customerName",
    "invoiceNo",
    "returnType",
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
      title="LC Material Return"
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
      emptyMessage="No LC Material Return records found"
      loadingMessage="Loading LC Material Return records..."
      enableRefresh={true}
      onRefresh={loadData}
      enableExport={true}
      exportFileName="LC_Material_Return"
    />
  );
};

export default LCMaterialReturnList;
