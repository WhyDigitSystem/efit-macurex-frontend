import React, { useEffect, useState, useCallback } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import labourHourRateAPI from "../../../api/labourHourRateAPI"; // adjust path
import { useToast } from "../../Toast/ToastContext";

// Picks the list out of the response whatever the VO key is called
const extractList = (response) => {
  const map =
    response?.paramObjectsMap || response?.data?.paramObjectsMap || {};

  const preferred =
    map.labourHourRateVO || map.labourHourRateVOs || map.labourHourRate;

  if (Array.isArray(preferred)) return preferred;

  const firstArray = Object.values(map).find((v) => Array.isArray(v));
  if (firstArray) return firstArray;

  return Array.isArray(response) ? response : [];
};

const LabourHourRateList = ({ onAddNew, onEdit, onBack }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const { addToast } = useToast();

  const [orgId] = useState(localStorage.getItem("orgId"));
  const [branchId] = useState(localStorage.getItem("branchId"));

  const loadData = useCallback(async () => {
    if (!orgId) {
      setData([]);
      return;
    }

    setLoading(true);
    try {
      // API signature is (branch, orgId)
      const response = await labourHourRateAPI.getLabourHourRateByOrgId(
        branchId,
        orgId,
      );

      // Backend answers status:false + "Not Found" when there are no records yet.
      // Treat that as an empty list, not as an error.
      const notFound = String(
        response?.paramObjectsMap?.errorMessage || "",
      ).toLowerCase();

      if (response?.status === false && notFound.includes("not found")) {
        setData([]);
        return;
      }

      if (response?.status === false) {
        throw new Error(
          response?.paramObjectsMap?.message || "Failed to load records",
        );
      }

      const list = extractList(response);

      const mapped = (list || []).map((item) => {
        const isActive = item.active === "Active" || item.active === true;

        return {
          id: item.id,
          labourHourRate: Number(item.labourHourRate || 0).toFixed(2),
          createdBy: item.createdBy || "-",
          financialYear: item.financialYear || "",
          active: isActive,
          status: isActive ? "Active" : "Inactive",
          _raw: item,
        };
      });

      mapped.sort((a, b) => Number(b.id) - Number(a.id));
      setData(mapped);
    } catch (err) {
      console.error("Failed to load Labour Hour Rates:", err);
      addToast("Failed to load Labour Hour Rates", "error");
      setData([]);
    } finally {
      setLoading(false);
    }
  }, [orgId, branchId, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEdit = (row) => {
    onEdit?.(row._raw || row);
  };

  const columns = [
    {
      key: "labourHourRate",
      label: "Labour Hour Rate",
      accessor: "labourHourRate",
      type: "text",
    },
    {
      key: "createdBy",
      label: "Created By",
      accessor: "createdBy",
      type: "text",
      noWrap: true,
    },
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

  const searchFields = ["labourHourRate", "createdBy", "financialYear"];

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
      title="Labour Hour Rate"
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
      emptyMessage="No Labour Hour Rate records found"
      loadingMessage="Loading Labour Hour Rate records..."
      enableRefresh={true}
      onRefresh={loadData}
      enableExport={true}
      exportFileName="Labour_Hour_Rate"
    />
  );
};

export default LabourHourRateList;
