import React, { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import lcDespatchInstructionAPI from "../../../api/LabourCharges/lcDespatchInstructionAPI"; // adjust path
import { useToast } from "../../Toast/ToastContext";

const formatDate = (value) =>
  value ? String(value).slice(0, 10).split("-").reverse().join("/") : "-";

const LCDespatchInstructionList = ({ onAddNew, onEdit, onBack }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const { addToast } = useToast();

  const loadData = useCallback(async () => {
    const orgId = localStorage.getItem("orgId");
    const branchId = localStorage.getItem("branchId");
    if (!orgId || !branchId) return;

    setLoading(true);
    try {
      const list = await lcDespatchInstructionAPI.getLCDespatchByOrgId(
        branchId,
        orgId,
      );

      setData(
        list
          .map((item) => ({
            id: item.id,
            diNo: item.docId || "-",
            plantId: item.branch?.branchName || "-",
            partyName:
              item.customer?.customerName || item.customer?.partyName || "-",
            scheduleNo: item.scheduleNo || "-",
            date: formatDate(item.docDate),
            modeOfTransport: item.modeOfTransport || "-",
            consignee: item.consignee || "-",
            active: item.active === true || item.active === "Active",
          }))
          .sort((a, b) => b.id - a.id),
      );
    } catch (error) {
      console.error("Failed to load LC Despatch Instructions:", error);
      addToast(error.message, "error");
      setData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEdit = (row) => {
    onEdit(row);
  };

  const columns = [
    {
      key: "diNo",
      label: "DI No.",
      accessor: "diNo",
      type: "text",
      noWrap: true,
    },
    { key: "plantId", label: "Plant ID", accessor: "plantId", type: "text" },
    {
      key: "partyName",
      label: "Party Name",
      accessor: "partyName",
      type: "text",
    },
    {
      key: "scheduleNo",
      label: "Schedule No.",
      accessor: "scheduleNo",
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
      key: "modeOfTransport",
      label: "Mode Of Transport",
      accessor: "modeOfTransport",
      type: "text",
    },
    {
      key: "consignee",
      label: "Consignee",
      accessor: "consignee",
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
    "diNo",
    "plantId",
    "partyName",
    "scheduleNo",
    "consignee",
  ];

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
      title="LC Despatch Instruction"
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
      emptyMessage="No LC Despatch Instruction records found"
      loadingMessage="Loading LC Despatch Instruction records..."
      enableRefresh={true}
      onRefresh={loadData}
      enableExport={true}
      exportFileName="LC_Despatch_Instruction"
    />
  );
};

export default LCDespatchInstructionList;
