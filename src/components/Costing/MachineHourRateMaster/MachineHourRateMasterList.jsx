import React, { useEffect, useState, useCallback } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import machineHourRateAPI from "../../../api/machineHourRateAPI"; // adjust path
import { useToast } from "../../Toast/ToastContext";

// Picks the list out of the response whatever the VO key is called
const extractList = (response) => {
  const map =
    response?.paramObjectsMap || response?.data?.paramObjectsMap || {};

  const preferred =
    map.machineHourRateVO || map.machineHourRateVOs || map.machineHourRate;

  if (Array.isArray(preferred)) return preferred;

  const firstArray = Object.values(map).find((v) => Array.isArray(v));
  if (firstArray) return firstArray;

  return Array.isArray(response) ? response : [];
};

const formatDate = (value) => {
  if (!value) return "-";
  try {
    const d = new Date(value);
    if (isNaN(d.getTime())) return value;
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  } catch {
    return value;
  }
};

const money = (v) => Number(v || 0).toFixed(2);

const isApproved = (v) =>
  ["yes", "y", "true", "approved"].includes(String(v ?? "").toLowerCase());

const joinLabel = (code, name) =>
  `${code || ""}${code && name ? " - " : ""}${name || ""}`;

const MachineHourRateMasterList = ({ onAddNew, onEdit, onBack }) => {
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
      const response = await machineHourRateAPI.getMachineHourRateByOrgId(
        branchId,
        orgId,
      );

      // lookups so ids turn into readable names
      // (fetched before the empty-list check so they are always called)
      const machineMap = {};
      const locationMap = {};
      const plantMap = {};

      try {
        const machines = await machineHourRateAPI.getMachineMasterByOrgId(
          branchId,
          orgId,
        );
        machines.forEach((m) => {
          machineMap[String(m.id)] = joinLabel(
            m.machineInstrumentNo,
            m.machineInstrumentName,
          );
        });
      } catch (e) {
        console.error("Failed to load Machines:", e);
      }

      try {
        const locs = await machineHourRateAPI.getLocationByOrgId(
          branchId,
          orgId,
        );
        locs.forEach((l) => {
          const label = joinLabel(l.locationId, l.locationName);
          locationMap[String(l.id)] = label;
          if (l.locationId) locationMap[String(l.locationId)] = label;
        });
      } catch (e) {
        console.error("Failed to load Locations:", e);
      }

      try {
        const branches = await machineHourRateAPI.getBranchByOrgId(orgId);
        branches.forEach((b) => {
          const label = b.branchName || b.branchCode || "-";
          plantMap[String(b.id)] = label;
          if (b.branchCode) plantMap[String(b.branchCode)] = label;
        });
      } catch (e) {
        console.error("Failed to load Plants:", e);
      }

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

      // value can be an id or an object with an id
      const idOf = (v) => (v && typeof v === "object" ? v.id : v);

      const mapped = (list || []).map((item) => {
        const approved = isApproved(item.approved);

        const machineObj =
          item.machineName && typeof item.machineName === "object"
            ? item.machineName
            : null;
        const locationObj =
          item.machineLocation && typeof item.machineLocation === "object"
            ? item.machineLocation
            : null;
        const branchObj =
          item.branch && typeof item.branch === "object" ? item.branch : null;

        const machineLabel =
          machineMap[String(idOf(item.machineName))] ||
          (machineObj
            ? joinLabel(
                machineObj.machineInstrumentNo,
                machineObj.machineInstrumentName,
              )
            : "") ||
          "-";

        const locationLabel =
          locationMap[String(idOf(item.machineLocation))] ||
          locationObj?.locationName ||
          "-";

        const plantLabel =
          [idOf(item.branch), item.branchCode]
            .map((k) => plantMap[String(k)])
            .find(Boolean) ||
          branchObj?.branchName ||
          item.branchCode ||
          "-";

        return {
          id: item.id,
          mcCostId: item.docId || item.machineHourRateDocId || "-",
          plantId: plantLabel,
          machineName: machineLabel,
          machineLocation: locationLabel,
          date: formatDate(item.docDate),
          machineHourRate: money(item.machineHourRate),
          machineHourRateWithSurcharge: money(
            item.machineHourRateIncludingSurcharge,
          ),
          createdBy: item.createdBy || "-",
          financialYear: item.financialYear || "",
          status: approved ? "Approved" : "Pending",
          _raw: item,
        };
      });

      mapped.sort((a, b) => Number(b.id) - Number(a.id));
      setData(mapped);
    } catch (err) {
      console.error("Failed to load Machine Hour Rates:", err);
      addToast("Failed to load Machine Hour Rates", "error");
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
      key: "mcCostId",
      label: "M/C Cost Id",
      accessor: "mcCostId",
      type: "text",
      noWrap: true,
    },
    { key: "plantId", label: "Plant Id", accessor: "plantId", type: "text" },
    {
      key: "machineName",
      label: "Machine Name",
      accessor: "machineName",
      type: "text",
    },
    {
      key: "machineLocation",
      label: "Machine Location",
      accessor: "machineLocation",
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
      key: "machineHourRate",
      label: "Machine Hour Rate",
      accessor: "machineHourRate",
      type: "text",
      align: "right",
    },
    {
      key: "machineHourRateWithSurcharge",
      label: "Rate Incl. Surcharge",
      accessor: "machineHourRateWithSurcharge",
      type: "text",
      align: "right",
    },
    {
      key: "status",
      label: "Status",
      accessor: "status",
      type: "status",
      statusVariants: {
        Pending: {
          label: "Pending",
          className:
            "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
        },
        Approved: {
          label: "Approved",
          className:
            "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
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
    "mcCostId",
    "plantId",
    "machineName",
    "machineLocation",
    "createdBy",
    "financialYear",
  ];

  const filterOptions = [
    { value: "all", label: "All", field: null },
    {
      value: "pending",
      label: "Pending",
      field: "status",
      filterValue: "pending",
      activeValue: "Pending",
    },
    {
      value: "approved",
      label: "Approved",
      field: "status",
      filterValue: "approved",
      activeValue: "Approved",
    },
  ];

  return (
    <CommonListViewTable
      title="Machine Hour Rate Master"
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
      emptyMessage="No Machine Hour Rate Master records found"
      loadingMessage="Loading Machine Hour Rate Master records..."
      enableRefresh={true}
      onRefresh={loadData}
      enableExport={true}
      exportFileName="Machine_Hour_Rate_Master"
    />
  );
};

export default MachineHourRateMasterList;
