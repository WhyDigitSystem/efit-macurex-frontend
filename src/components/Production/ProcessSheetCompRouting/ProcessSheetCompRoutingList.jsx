import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import processSheetCompRoutingAPI from "../../../api/Production/processSheetCompRoutingAPI";
import { toast } from "../../../utils/toast";
import generateProcessSheetCompRoutingPDF from "./ProcessSheetCompRoutingPDF";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const isActive = (v) => v === true || v === "Active";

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

/* Object-or-plain-value relation to a label. */
const labelOf = (value, ...keys) => {
  if (isObj(value)) return safeStr(pick(...keys.map((k) => value[k])));
  return safeStr(value);
};

/* Same formula the form uses to compute machine / labour cost. */
const calcMachine = (row) => {
  const hours =
    safeNum(row.setupTimeMinutes) / 60 +
    (safeNum(row.outputPerHour) > 0 ? 1 / safeNum(row.outputPerHour) : 0);

  const mc = safeNum(row.machineHourRate) * hours;
  const labour =
    safeNum(row.labourHourRate) * (safeNum(row.labourHourMinutes) / 60);

  return { mc, labour, total: mc + labour };
};

const hasValue = (v) => v !== undefined && v !== null && v !== "";

const ProcessSheetCompRoutingList = ({
  onAddNew,
  onEdit,
  onBack,
  refreshTrigger,
}) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId"));
  const BRANCH_ID = Number(localStorage.getItem("branchId"));

  const loadData = useCallback(async () => {
    if (!ORG_ID) return;
    try {
      setLoading(true);
      const list = await processSheetCompRoutingAPI.getByOrgId(
        ORG_ID,
        BRANCH_ID,
      );
      // normalise to flat, searchable rows
      const rows = (Array.isArray(list) ? list : []).map((r) => ({
        ...r,
        docId: r.docId || r.processSheetCompRoutingDocId || "",
        plantName: r.branch?.branchName || r.plantName || "",
        itemCode:
          r.fgSfgItemCode?.itemCode ??
          r.itemCode ??
          (typeof r.fgSfgItemCode !== "object" ? r.fgSfgItemCode : ""),
        bomDocId: r.bom?.docId ?? r.bomDocId ?? "",
        statusText: isActive(r.active) ? "Active" : "Inactive",
      }));
      rows.sort((a, b) => Number(b?.id || 0) - Number(a?.id || 0));
      setData(rows);
    } catch (error) {
      console.error("Failed to load process sheet / routing records:", error);
      setData([]);
      toast.error("Failed to fetch Process Sheet / Routing records");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTrigger]);

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row may not carry the child rows, so try the full record. */
      try {
        if (
          row?.id &&
          typeof processSheetCompRoutingAPI.getById === "function"
        ) {
          const response = await processSheetCompRoutingAPI.getById(row.id);
          const unwrapped =
            response?.paramObjectsMap?.processSheetCompRoutingResponseVO ??
            (Array.isArray(response) ? response[0] : response);

          if (isObj(unwrapped)) {
            const nonNull = Object.fromEntries(
              Object.entries(unwrapped).filter(
                ([, value]) => value !== null && value !== undefined,
              ),
            );
            full = { ...full, ...nonNull };
          }
        }
      } catch (error) {
        console.error(
          "Failed to fetch Process Sheet / Routing by ID. Using list data:",
          error,
        );
      }

      /* Routing rows (cumulative cost computed if the API does not send it) */
      const rawRouting =
        full.processSheetCompRoutingDetailResponseDTO || full.routingRows || [];

      let running = 0;
      const routingRows = (Array.isArray(rawRouting) ? rawRouting : []).map(
        (r) => {
          const activity = safeNum(r.activityConsumCost);
          running += activity;
          return {
            location: labelOf(r.location, "locationName", "locationId"),
            operation: labelOf(r.operation, "operationId", "description"),
            description: safeStr(
              pick(r.description, labelOf(r.operation, "description")),
            ),
            outputItemCode: labelOf(r.outputItemCode, "itemCode", "id"),
            spec: safeStr(r.spec),
            noOfToolsFixture: safeNum(r.noOfToolsFixture),
            sequence: safeNum(r.sequence),
            activityConsumCost: activity,
            cumulativeConsumCost: hasValue(r.cumulativeConsumCost)
              ? safeNum(r.cumulativeConsumCost)
              : running,
            sourceOfVariation: safeStr(r.sourceOfVariation),
            productCharacteristics: safeStr(r.productCharacteristics),
            processCharacteristics: safeStr(r.processCharacteristics),
          };
        },
      );

      /* Tool / fixture rows */
      const rawTools =
        full.processSheetToolFixtureDetailsResponseDTO ||
        full.toolFixtureRows ||
        [];

      const toolRows = (Array.isArray(rawTools) ? rawTools : []).map((r) => ({
        usageType: safeStr(r.usageType),
        toolFixtureNo: labelOf(r.toolFixtureNo, "toolNo", "id"),
        toolFixtureName: safeStr(
          pick(r.toolFixtureName, labelOf(r.toolFixtureNo, "toolName")),
        ),
        activityToolFixtureCost: safeNum(r.activityToolFixtureCost),
      }));

      /* Machine rows (costs computed if the API does not send them) */
      const rawMachines =
        full.processSheetCompRoutingMachineResponseDTO ||
        full.machineRows ||
        [];

      const machineRows = (Array.isArray(rawMachines) ? rawMachines : []).map(
        (r) => {
          const calc = calcMachine(r);
          return {
            usageMachine: safeStr(r.usageMachine),
            machineNo: labelOf(r.machineNo, "machineInstrumentNo", "id"),
            machineName: safeStr(
              pick(
                r.machineName,
                labelOf(r.machineNo, "machineInstrumentName"),
              ),
            ),
            setupTimeMinutes: safeNum(r.setupTimeMinutes),
            outputPerHour: safeNum(r.outputPerHour),
            machineHourRate: safeNum(r.machineHourRate),
            activityMcCost: hasValue(r.activityMcCost)
              ? safeNum(r.activityMcCost)
              : calc.mc,
            labourHourMinutes: safeNum(r.labourHourMinutes),
            labourHourRate: safeNum(r.labourHourRate),
            activityLabourCost: hasValue(r.activityLabourCost)
              ? safeNum(r.activityLabourCost)
              : calc.labour,
            total: hasValue(r.total) ? safeNum(r.total) : calc.total,
          };
        },
      );

      /* Charges summary: use saved totals, else derive from the rows */
      const derivedMc = machineRows.reduce((s, r) => s + r.activityMcCost, 0);
      const derivedLabour = machineRows.reduce(
        (s, r) => s + r.activityLabourCost,
        0,
      );
      const derivedTool = toolRows.reduce(
        (s, r) => s + r.activityToolFixtureCost,
        0,
      );
      const derivedConsumables = routingRows.reduce(
        (s, r) => s + r.activityConsumCost,
        0,
      );

      const totalMcValue = hasValue(full.totalMcValue)
        ? safeNum(full.totalMcValue)
        : derivedMc;
      const totalLabourValue = hasValue(full.totalLabourValue)
        ? safeNum(full.totalLabourValue)
        : derivedLabour;
      const totalToolFixtureValue = hasValue(full.totalToolFixtureValue)
        ? safeNum(full.totalToolFixtureValue)
        : derivedTool;
      const totalConsumablesValue = hasValue(full.totalConsumablesValue)
        ? safeNum(full.totalConsumablesValue)
        : derivedConsumables;
      const totalOperationValue = hasValue(full.totalOperationValue)
        ? safeNum(full.totalOperationValue)
        : totalMcValue +
          totalLabourValue +
          totalToolFixtureValue +
          totalConsumablesValue;

      const plantName = labelOf(full.branch, "branchName", "branchCode");
      const preparedBy = isObj(full.preparedBy)
        ? safeStr(
            pick(full.preparedBy.employeeName, full.preparedBy.employeeId),
          )
        : safeStr(full.preparedBy);

      const result = generateProcessSheetCompRoutingPDF({
        company: { name: plantName || "Process Sheet / Component Routing" },

        sheet: {
          docId: safeStr(pick(full.docId, full.processSheetCompRoutingDocId)),
          docDate: full.docDate,
          plantName,
          fgSfgItemType: safeStr(full.fgSfgItemType),
          fgSfgItemCode: labelOf(full.fgSfgItemCode, "itemCode", "id"),
          itemDescription: safeStr(
            pick(
              full.itemDescription,
              labelOf(full.fgSfgItemCode, "itemDescription"),
            ),
          ),
          bomId: labelOf(full.bom, "docId", "id"),
          drawingNo: safeStr(
            pick(full.drawingNo, labelOf(full.fgSfgItemCode, "drawingNo")),
          ),
          costRate: safeStr(pick(full.costRate, full.costRateId)),
          preparedBy,
          status: isActive(full.active) ? "Active" : "Inactive",
        },

        routingRows,
        toolRows,
        machineRows,

        totals: {
          totalMcValue,
          totalLabourValue,
          totalToolFixtureValue,
          totalConsumablesValue,
          totalOperationValue,
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Process Sheet / Routing PDF");
      }
    } catch (error) {
      console.error("Process Sheet / Routing PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  const columns = [
    {
      key: "docId",
      label: "Doc. No.",
      accessor: "docId",
      type: "text",
      noWrap: true,
    },
    { key: "plantName", label: "Plant", accessor: "plantName", type: "text" },
    {
      key: "fgSfgItemType",
      label: "Item Type",
      accessor: "fgSfgItemType",
      type: "text",
    },
    {
      key: "itemCode",
      label: "FG/SFG Item Code",
      accessor: "itemCode",
      type: "text",
    },
    {
      key: "itemDescription",
      label: "Item Description",
      accessor: "itemDescription",
      type: "text",
    },
    { key: "bomDocId", label: "BOM ID", accessor: "bomDocId", type: "text" },
    {
      key: "totalOperationValue",
      label: "Total Operation Value",
      accessor: "totalOperationValue",
      type: "text",
      align: "right",
    },
    {
      key: "statusText",
      label: "Status",
      accessor: "statusText",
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
    "plantName",
    "fgSfgItemType",
    "itemCode",
    "itemDescription",
    "bomDocId",
  ];

  const filterOptions = [
    { value: "all", label: "All", field: null },
    {
      value: "active",
      label: "Active",
      field: "statusText",
      filterValue: "active",
      activeValue: "Active",
    },
    {
      value: "inactive",
      label: "Inactive",
      field: "statusText",
      filterValue: "inactive",
      activeValue: "Inactive",
    },
  ];

  return (
    <>
      <CommonListViewTable
        title="Process Sheet / Component Routing"
        data={data}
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
        emptyMessage="No process sheet / routing records found"
        loadingMessage="Loading process sheet / routing records..."
        enableRefresh={true}
        onRefresh={loadData}
        enableExport={true}
        exportFileName="ProcessSheetCompRouting"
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

export default ProcessSheetCompRoutingList;
