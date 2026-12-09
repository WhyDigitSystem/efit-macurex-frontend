import React, { useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import costRateMasterAPI from "../../../api/costRateMasterAPI";
import { useToast } from "../../Toast/ToastContext";

// yyyy-MM-dd -> dd/MM/yyyy (other formats are shown as received)
const formatDate = (value) => {
  if (!value) return "-";
  const ymd = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return ymd ? `${ymd[3]}/${ymd[2]}/${ymd[1]}` : value;
};

const CostRateMasterList = ({ onAddNew, onEdit, onBack }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const loadData = async () => {
    const orgId = localStorage.getItem("orgId");
    if (!orgId) {
      setData([]);
      return;
    }

    setLoading(true);
    try {
      const list = await costRateMasterAPI.getCostRateMasterByOrgId(orgId);

      setData(
        list
          .map((item) => ({
            ...item,
            displayDate: formatDate(item.date),
            status: item.active ? "Active" : "Inactive",
            _raw: item,
          }))
          .sort((a, b) => Number(b.id) - Number(a.id)),
      );
    } catch (error) {
      console.error("Failed to load Cost Rate Master:", error);
      addToast("Failed to load Cost Rate Master", "error");
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleEdit = (row) => {
    onEdit?.(row._raw || row);
  };

  const textColumn = (key, label, extra = {}) => ({
    key,
    label,
    accessor: key,
    type: "text",
    ...extra,
  });

  const columns = [
    textColumn("docId", "Doc ID", { noWrap: true }),
    textColumn("costDescription", "Cost Description"),
    textColumn("displayDate", "Date", { noWrap: true }),
    textColumn("adminOverHead", "Admin Over Head", { align: "right" }),
    textColumn("commissionPercentage", "Commission %", { align: "right" }),
    textColumn("costOfEnergyPerHour", "Cost of Energy/Hour", {
      align: "right",
    }),
    textColumn("insuranceRate", "Insurance Rate", { align: "right" }),
    {
      key: "status",
      label: "Status",
      accessor: "status",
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

  const searchFields = ["docId", "costDescription"];

  const filterOptions = [
    { value: "all", label: "All", field: null },
    {
      value: "active",
      label: "Active",
      field: "active",
      filterValue: true,
      activeValue: true,
    },
    {
      value: "inactive",
      label: "Inactive",
      field: "active",
      filterValue: false,
      activeValue: false,
    },
  ];

  return (
    <CommonListViewTable
      title="Cost Rate Master"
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
      emptyMessage="No Cost Rate Master records found"
      loadingMessage="Loading Cost Rate Master records..."
      enableRefresh={true}
      onRefresh={loadData}
      enableExport={true}
      exportFileName="Cost_Rate_Master"
    />
  );
};

export default CostRateMasterList;
