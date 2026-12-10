import React, { useEffect, useState, useCallback } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import workingDaysCalculationAPI from "../../../api/workingDaysCalculationAPI"; // adjust path
import { useToast } from "../../Toast/ToastContext";

// Picks the list out of the response whatever the VO key is called
const extractList = (response) => {
  const map =
    response?.paramObjectsMap || response?.data?.paramObjectsMap || {};

  const preferred =
    map.workingDaysCalculationVO ||
    map.workingDaysCalculationVOs ||
    map.workingDaysCalculation;

  if (Array.isArray(preferred)) return preferred;

  const firstArray = Object.values(map).find((v) => Array.isArray(v));
  if (firstArray) return firstArray;

  return Array.isArray(response) ? response : [];
};

const WorkingDaysCalculationList = ({ onAddNew, onEdit, onBack }) => {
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
      const response =
        await workingDaysCalculationAPI.getWorkingDaysCalculationByOrgId(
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
        const yearDays = Number(item.noOfYearDays || 0);
        const workingDays = Number(item.noOfWorkingDays || 0);

        // Total holidays is not stored: it is year days minus working days
        const totalHolidays =
          item.noOfTotalHolidays !== undefined &&
          item.noOfTotalHolidays !== null
            ? Number(item.noOfTotalHolidays)
            : Math.max(yearDays - workingDays, 0);

        const isActive = item.active === "Active" || item.active === true;

        return {
          id: item.id,
          year: item.year || "-",
          noOfYearDays: yearDays,
          noOfTotalHolidays: totalHolidays,
          noOfWorkingDays: workingDays,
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
      console.error("Failed to load Working Days Calculations:", err);
      addToast("Failed to load Working Days Calculations", "error");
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
      key: "year",
      label: "Year",
      accessor: "year",
      type: "text",
      noWrap: true,
    },
    {
      key: "noOfYearDays",
      label: "No. Of Year Days",
      accessor: "noOfYearDays",
      type: "text",
      align: "right",
    },
    {
      key: "noOfTotalHolidays",
      label: "No. Of Total Holidays",
      accessor: "noOfTotalHolidays",
      type: "text",
      align: "right",
    },
    {
      key: "noOfWorkingDays",
      label: "No. Of Working Days",
      accessor: "noOfWorkingDays",
      type: "text",
      align: "right",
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

  const searchFields = ["year", "createdBy", "financialYear"];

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
      title="Working Days Calculation"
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
      emptyMessage="No Working Days Calculation records found"
      loadingMessage="Loading Working Days Calculation records..."
      enableRefresh={true}
      onRefresh={loadData}
      enableExport={true}
      exportFileName="Working_Days_Calculation"
    />
  );
};

export default WorkingDaysCalculationList;
