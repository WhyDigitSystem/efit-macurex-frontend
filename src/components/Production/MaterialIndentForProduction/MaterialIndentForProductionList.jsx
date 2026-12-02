import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";

import branchAPI from "../../../api/branchAPI";
import locationMasterAPI from "../../../api/locationMasterAPI";
import materialIndentForProductionAPI from "../../../api/Production/materialIndentForProductionAPI";
import { useToast } from "../../Toast/ToastContext";
import generateMaterialIndentForProductionPDF from "./MaterialIndentForProductionPDF";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const isObj = (v) => v !== null && typeof v === "object";

const safeStr = (v) => {
  if (v === undefined || v === null) return "";
  const s = String(v).trim();
  return s.length ? s : "";
};

const safeNum = (v) => {
  if (v === undefined || v === null || v === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const pick = (...values) => {
  for (const v of values) {
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return "";
};

/* Detail rows can come back under different keys depending on the backend VO. */
const pickDetailRows = (indent) => {
  const candidates = [
    indent?.materialIndentForProductionDetailsResponseDTO,
    indent?.materialIndentForProductionDetailsDTO,
    indent?.materialIndentForProductionDetailsVO,
    indent?.materialIndentForProductionDetails,
    indent?.itemDetails,
    indent?.details,
  ];

  return (
    candidates.find((rows) => Array.isArray(rows) && rows.length) ||
    candidates.find((rows) => Array.isArray(rows)) ||
    []
  );
};

/* Extract the indent record from the by-id response (same shapes the form accepts). */
const extractRecord = (res) => {
  let record =
    res?.paramObjectsMap?.materialIndentForProductionResponseVO ||
    res?.paramObjectsMap?.materialIndentForProductionVO ||
    res?.materialIndentForProductionResponseVO ||
    res?.materialIndentForProductionVO ||
    res;

  if (Array.isArray(record)) record = record[0];

  return isObj(record) ? record : null;
};

/* Turns an object-or-id relation into a label, using a lookup map for plain ids. */
const resolveLabel = (value, map, ...keys) => {
  if (isObj(value)) {
    const label = safeStr(pick(...keys.map((k) => value[k])));
    return label || safeStr(map?.[value.id]);
  }
  if (value === undefined || value === null || value === "") return "";
  return safeStr(map?.[value] ?? value);
};

const toMap = (list, labelFn) => {
  const map = {};
  (Array.isArray(list) ? list : []).forEach((x) => {
    map[x.id] = labelFn(x);
  });
  return map;
};

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

const MaterialIndentForProductionList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const { addToast } = useToast();

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [branchMap, setBranchMap] = useState({});
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  /* plant comes back as a numeric id, so resolve names once for display. */
  const loadBranches = useCallback(async () => {
    try {
      if (!ORG_ID) return;

      const response = await branchAPI.getBranchByOrgId(ORG_ID);

      const list = Array.isArray(response)
        ? response
        : response?.paramObjectsMap?.branchVO ||
          response?.paramObjectsMap?.branches ||
          [];

      const map = {};
      list.forEach((b) => {
        map[b.id] = b.branchName || b.branchCode || `Branch ${b.id}`;
      });

      setBranchMap(map);
    } catch (error) {
      console.error("Failed to load branches:", error);
      setBranchMap({});
    }
  }, [ORG_ID]);

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);

      const data =
        await materialIndentForProductionAPI.getMaterialIndentsByOrgId(
          ORG_ID,
          BRANCH_ID,
        );

      const list = Array.isArray(data) ? data : [];
      list.sort((a, b) => (b.id || 0) - (a.id || 0));

      setRecords(list);
    } catch (error) {
      console.error("Failed to load material indents:", error);
      setRecords([]);
      addToast("Failed to fetch Material Indents", "error");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID, addToast]);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row may not carry the detail lines, so fetch the full record. */
      try {
        if (row?.id) {
          const res =
            await materialIndentForProductionAPI.getMaterialIndentById(row.id);
          const record = extractRecord(res);

          if (record) {
            const nonNull = Object.fromEntries(
              Object.entries(record).filter(
                ([, value]) => value !== null && value !== undefined,
              ),
            );
            full = { ...full, ...nonNull };
          }
        }
      } catch (error) {
        console.error(
          "Failed to fetch material indent by ID. Using list data:",
          error,
        );
      }

      /* Lookups used only when relations come back as plain ids. */
      const effectiveBranch = pick(
        isObj(full.branch) ? full.branch.id : full.branch,
        BRANCH_ID,
      );

      const [unitsRes, employeesRes, locationsRes] = await Promise.allSettled([
        materialIndentForProductionAPI.getUnits(ORG_ID),
        materialIndentForProductionAPI.getEmployees(ORG_ID),
        locationMasterAPI.getLocationMasterByOrgId(ORG_ID, effectiveBranch),
      ]);

      const unitMap = toMap(
        unitsRes.status === "fulfilled" ? unitsRes.value : [],
        (u) => u.unitId || u.unitName || String(u.id),
      );

      const employeeMap = toMap(
        employeesRes.status === "fulfilled" ? employeesRes.value : [],
        (e) => e.employeeName || e.employeeId || String(e.id),
      );

      const locationList =
        locationsRes.status === "fulfilled" ? locationsRes.value : [];
      const locationMap = toMap(
        Array.isArray(locationList)
          ? locationList
          : locationList?.paramObjectsMap?.locationMasterVO || [],
        (l) => l.locationName || l.locationCode || String(l.id),
      );

      /* Item rows */
      const items = pickDetailRows(full).map((d) => {
        /* The backend sends the item object under `itemCode`, not `item`. */
        const itemObj =
          (isObj(d.item) && d.item) ||
          (isObj(d.itemCode) && d.itemCode) ||
          null;

        return {
          itemCode: safeStr(
            pick(
              itemObj?.itemCode,
              typeof d.itemCode === "string" && d.itemCode,
            ),
          ),
          itemDescription: safeStr(
            pick(itemObj?.itemDescription, d.itemDescription),
          ),
          unit: resolveLabel(d.unit, unitMap, "unitId", "unitName", "name"),
          schQty: safeNum(pick(d.schQty, d.qty)),
          stockAvailable: safeNum(d.stockAvailable),
          requiredQty: safeNum(d.requiredQty),
        };
      });

      const approvedFlag = pick(full.approvedByPM, full.approvedBy);
      const approvedByPM =
        approvedFlag === 1 ||
        approvedFlag === true ||
        approvedFlag === "1" ||
        approvedFlag === "Yes"
          ? "Yes"
          : "No";

      const plantName =
        resolveLabel(
          pick(full.branch, full.plant),
          branchMap,
          "branchName",
          "branchCode",
        ) || "";

      const result = generateMaterialIndentForProductionPDF({
        company: { name: plantName || "Material Indent For Production" },

        indent: {
          indentNo: safeStr(pick(full.docId, full.indentNo)),
          indentDate: pick(full.docDate, full.indentDate),
          indentTime: safeStr(full.indentTime),
          plantName,
          department: resolveLabel(
            full.department,
            {},
            "departmentName",
            "departmentCode",
          ),
          belongsTo: safeStr(full.belongsTo),
          schOrderNo: safeStr(full.schOrderNo),
          scheduledDate: full.scheduledDate,
          schQty: safeNum(full.schQty),
          fgItemCode: safeStr(
            pick(
              isObj(full.fgItem) ? full.fgItem.itemCode : "",
              full.fgItemCode,
            ),
          ),
          itemDescription: safeStr(
            pick(
              full.itemDescription,
              isObj(full.fgItem) ? full.fgItem.itemDescription : "",
            ),
          ),
          fromLocation: resolveLabel(
            full.fromLocation,
            locationMap,
            "locationName",
            "locationCode",
          ),
          toLocation: resolveLabel(
            full.toLocation,
            locationMap,
            "locationName",
            "locationCode",
          ),
        },

        items,

        summary: {
          approvedByPM,
          preparedBy: resolveLabel(
            full.preparedBy,
            employeeMap,
            "employeeName",
            "employeeId",
          ),
          authorisedBy: resolveLabel(
            full.authorisedBy,
            employeeMap,
            "employeeName",
            "employeeId",
          ),
          remarks: safeStr(full.remarks),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        addToast("Failed to generate Material Indent PDF", "error");
      }
    } catch (error) {
      console.error("Material Indent PDF generation failed:", error);
      addToast(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
        "error",
      );
    }
  };

  /* ---------------- Columns ---------------- */

  const columns = [
    {
      key: "indentNo",
      label: "Indent No.",
      accessor: (row) => row.indentNo || row.docId,
      type: "text",
      noWrap: true,
    },
    {
      key: "indentDate",
      label: "Indent Date",
      accessor: (row) => row.indentDate || row.docDate,
      type: "text",
      noWrap: true,
    },
    {
      key: "plant",
      label: "Plant",
      accessor: (row) =>
        row.branch?.branchName ||
        branchMap[row.branch?.id ?? row.branch] ||
        row.branch,
      type: "text",
    },
    {
      key: "department",
      label: "Department",
      accessor: (row) =>
        row.department?.departmentName ||
        row.department?.departmentCode ||
        row.department,
      type: "text",
    },

    {
      key: "fgItemCode",
      label: "FG/SFG Item Code",
      accessor: (row) => row.fgItem?.itemCode || row.fgItemCode,
      type: "text",
    },
    {
      key: "itemDescription",
      label: "Item Description",
      accessor: (row) => row.itemDescription || row.fgItem?.itemDescription,
      type: "text",
    },
    {
      key: "belongsTo",
      label: "Belongs To",
      accessor: (row) => row.belongsTo,
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: "active",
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
    "docDate",
    "branch.branchName",
    "department.departmentName",
    "department.departmentCode",
    "schOrderNo",
    "fgItem.itemCode",
    "fgItem.itemDescription",
    "itemDescription",
    "belongsTo",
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
    <>
      <CommonListViewTable
        title="Material Indent For Production"
        subtitle="Manage Material Indents"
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
        emptyMessage="No Material Indents found"
        loadingMessage="Loading Material Indents..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="MaterialIndents"
        onDownload={handleDownloadPDF}
      />

      {pdfPreview && (
        <PDFPreviewModal
          blobUrl={pdfPreview.blobUrl}
          fileName={pdfPreview.fileName}
          onClose={() => {
            if (pdfPreview.blobUrl) {
              URL.revokeObjectURL(pdfPreview.blobUrl);
            }
            setPdfPreview(null);
          }}
        />
      )}
    </>
  );
};

export default MaterialIndentForProductionList;
