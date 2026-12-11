import React, { useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import { useToast } from "../../Toast/ToastContext";
import lcDeliveryScheduleAPI from "../../../api/LabourCharges/lcDeliveryScheduleAPI";

const LCDeliveryScheduleList = ({ onAddNew, onEdit, onBack }) => {
  const [orgId] = useState(Number(localStorage.getItem("orgId")) || 0);
  const [branchId] = useState(Number(localStorage.getItem("branchId")) || 0);
  const { addToast } = useToast();

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const list = await lcDeliveryScheduleAPI.getLCDeliveryScheduleByOrgId(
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
            item.customerId?.customerName ||
            item.customerId?.customerCode ||
            "",
          monthOfSchedule: item.monthOfSchedule || "",
          monthYear: item.monthYear || "",
          docDate: item.docDate || "",
          active: item.active === true,
          raw: item,
        }))
        .sort((a, b) => (b.id || 0) - (a.id || 0));

      setData(mapped);
    } catch (error) {
      console.error("Failed to load LC Delivery Schedule records:", error);
      setData([]);
      addToast("Failed to load LC Delivery Schedule records", "error");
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
      label: "Doc. No.",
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
      key: "monthOfSchedule",
      label: "Month Of Schedule",
      accessor: "monthOfSchedule",
      type: "text",
    },
    {
      key: "monthYear",
      label: "Month-Year",
      accessor: "monthYear",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Doc. Date",
      accessor: "docDate",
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
    "monthOfSchedule",
    "monthYear",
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
      title="LC Delivery Schedule"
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
      emptyMessage="No LC Delivery Schedule records found"
      loadingMessage="Loading LC Delivery Schedule records..."
      enableRefresh={true}
      onRefresh={loadData}
      enableExport={true}
      exportFileName="LC_Delivery_Schedule"
    />
  );
};

export default LCDeliveryScheduleList;
