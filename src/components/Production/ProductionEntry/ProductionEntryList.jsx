import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import productionEntryAPI from "../../../api/Production/productionEntryAPI";
import { toast } from "../../../utils/toast";
import generateProductionEntryPDF from "./ProductionEntryPDF";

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

const asArray = (v) => (Array.isArray(v) ? v : []);

const reasonLabel = (r) =>
  isObj(r)
    ? [r.reasonCode, r.reasonDescription].filter(Boolean).join(" - ") ||
      safeStr(r.id)
    : safeStr(r);

const employeeLabel = (e) =>
  isObj(e) ? safeStr(pick(e.employeeName, e.name, e.employeeCode)) : safeStr(e);

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

const ProductionEntryList = ({ onAddNew, onEdit, onBack, refreshTrigger }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = localStorage.getItem("orgId");
  const BRANCH_ID = localStorage.getItem("branchId");

  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const data = await productionEntryAPI.getByOrgId(ORG_ID, BRANCH_ID);
      const sorted = [...data].sort((a, b) => (b.id || 0) - (a.id || 0));
      setRecords(sorted);
    } catch (error) {
      console.error("Failed to load production entries:", error);
      setRecords([]);
      toast.error("Failed to fetch Production Entries");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, refreshTrigger]);

  /* ---------------- PDF Preview ---------------- */

  const handleDownloadPDF = async (row) => {
    try {
      let full = row || {};

      /* The list row does not carry the detail tables, so fetch the full record. */
      try {
        if (row?.id) {
          let record = await productionEntryAPI.getById(row.id);
          if (Array.isArray(record)) record = record[0];

          if (isObj(record)) {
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
          "Failed to fetch production entry by ID. Using list data:",
          error,
        );
      }

      const fg = isObj(full.fgItemCode) ? full.fgItemCode : full.fgItem;

      /* Production detail rows */
      const production = asArray(full.productionEntryDetailsResponseDTO).map(
        (d) => ({
          operationNo: safeStr(d.operationNo),
          operationName: safeStr(d.operationName),
          machineName: safeStr(
            isObj(d.machine) ? d.machine.machineName : d.machineName,
          ),
          machineHourRate: safeNum(d.machineHourRate),
          labourHourRate: safeNum(d.labourHourRate),
          frTimeHrs: safeNum(d.frTimeHrs),
          frTimeMins: safeNum(d.frTimeMins),
          toTimeHrs: safeNum(d.toTimeHrs),
          toTimeMins: safeNum(d.toTimeMins),
          lunchTimeMins: safeNum(d.lunchTimeMins),
          totTimeMins: safeNum(d.totTimeMins),
          stoppageTimeMins: safeNum(d.stoppageTimeMins),
          productiveHrsMins: safeNum(d.productiveHrsMins),
          qtyProduced: safeNum(d.qtyProduced),
          qtyPassed: safeNum(d.qtyPassed),
          qtyRejected: safeNum(
            pick(d.qtyRejected, safeNum(d.qtyProduced) - safeNum(d.qtyPassed)),
          ),
          reason: reasonLabel(d.reason),
          qtyRework: safeNum(d.qtyRework),
          noOfTools: safeNum(d.noOfTools),
          qtyScrap: safeNum(d.qtyScrap),
          operationBy: employeeLabel(d.operationBy),
          remarks: safeStr(d.remarks),
          stdRunTimePcsInSec: safeNum(d.stdRunTimePcsInSec),
          stdLabourCost: safeNum(d.stdLabourCost),
          stdMcCost: safeNum(d.stdMcCost),
          runningActCostLabour: safeNum(d.runningActCostLabour),
          runningActCostMc: safeNum(d.runningActCostMc),
          stdToolCost: safeNum(d.stdToolCost),
          runningActCostTool: safeNum(d.runningActCostTool),
          stdConsumCost: safeNum(d.stdConsumCost),
          runningActCostConsum: safeNum(d.runningActCostConsum),
        }),
      );

      /* Tool rows */
      const tools = asArray(full.toolDetailsResponseDTO).map((t) => {
        const toolObj = isObj(t.toolNo) ? t.toolNo : null;
        return {
          toolNo: safeStr(
            pick(toolObj?.toolNo, toolObj?.id, !toolObj && t.toolNo),
          ),
          toolName: safeStr(pick(toolObj?.toolName, t.toolName)),
          strokes: safeNum(t.strokes),
          strokesRate: safeNum(t.strokesRate),
          toolValue: safeNum(t.toolValue),
        };
      });

      /* Stoppage rows */
      const stoppages = asArray(full.stoppageReasonResponseDTO).map((s) => ({
        frTimeHrs: safeNum(s.frTimeHrs),
        frTimeMins: safeNum(s.frTimeMins),
        toTimeHrs: safeNum(s.toTimeHrs),
        toTimeMins: safeNum(s.toTimeMins),
        totTimeInMins: safeNum(s.totTimeInMins),
        reason: reasonLabel(s.reason),
        stoppageMcCost: safeNum(s.stoppageMcCost),
        stoppageLabourCost: safeNum(s.stoppageLabourCost),
        remarks: safeStr(s.remarks),
      }));

      /* Rework rows */
      const reworks = asArray(full.reworkReasonResponseDTO).map((r) => ({
        reason: reasonLabel(r.reason),
        reasonDescription: safeStr(
          pick(
            isObj(r.reason) ? r.reason.reasonDescription : "",
            r.reasonDescription,
          ),
        ),
        qty: safeNum(r.qty),
        timePerQty: safeNum(r.timePerQty),
        reworkProdHrs: safeNum(r.reworkProdHrs),
        reworkMcCost: safeNum(r.reworkMcCost),
        reworkLabourCost: safeNum(r.reworkLabourCost),
      }));

      /* Scrap rows */
      const scraps = asArray(full.scrapDetailsResponseDTO).map((s) => {
        const scrapObj = isObj(s.scrap) ? s.scrap : null;
        return {
          scrap: safeStr(
            pick(
              scrapObj?.itemCode,
              scrapObj?.code,
              scrapObj?.itemDescription,
              scrapObj?.id,
              !scrapObj && s.scrap,
            ),
          ),
          scrapDescription: safeStr(
            pick(scrapObj?.itemDescription, scrapObj?.description),
          ),
          weight: safeNum(s.weight),
          qty: safeNum(s.qty),
        };
      });

      const branchName = safeStr(
        isObj(full.branch) ? full.branch.branchName : full.branch,
      );

      const result = generateProductionEntryPDF({
        company: { name: branchName || "Production Entry" },

        entry: {
          docNo: safeStr(pick(full.docId, full.docNo)),
          docDate: full.docDate,
          branchName,
          belongsTo: safeStr(full.belongsTo),
          shiftTimeFrom: safeStr(full.shiftTimeFrom).slice(0, 5),
          shiftTimeTo: safeStr(full.shiftTimeTo).slice(0, 5),
          shift: safeStr(full.shift),
          location: safeStr(
            isObj(full.location) ? full.location.locationName : full.location,
          ),
          productionQty: safeNum(full.productionQty),
          fgItemCode: safeStr(fg?.itemCode),
          fgItemDescription: safeStr(fg?.itemDescription),
          bomNo: safeStr(isObj(full.bomId) ? full.bomId.docId : full.bomId),
          schOrderNo: safeStr(full.schOrderNo),
          processSheetNo: safeStr(full.processSheetNo),
        },

        production,
        tools,
        stoppages,
        reworks,
        scraps,

        summary: {
          narration: safeStr(full.narration),
          preparedBy: employeeLabel(full.preparedBy),
          approvedBy: employeeLabel(full.approvedBy),
        },
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Production Entry PDF");
      }
    } catch (error) {
      console.error("Production Entry PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  /* ---------------- Columns ---------------- */

  const columns = [
    {
      key: "docId",
      label: "Doc No.",
      accessor: "docId",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Date",
      accessor: "docDate",
      type: "text",
      noWrap: true,
    },
    {
      key: "branch",
      label: "Branch",
      accessor: (row) => row.branch?.branchName || "",
      type: "text",
    },
    {
      key: "fgItemCode",
      label: "FG Item Code",
      accessor: (row) => row.fgItemCode?.itemCode || "",
      type: "text",
    },
    {
      key: "fgItemDescription",
      label: "FG Item Description",
      accessor: (row) => row.fgItemCode?.itemDescription || "",
      type: "text",
    },
    {
      key: "productionQty",
      label: "Production QTY",
      accessor: "productionQty",
      type: "text",
      noWrap: true,
    },
    {
      key: "belongsTo",
      label: "Belongs To",
      accessor: "belongsTo",
      type: "text",
    },
    {
      key: "processSheetNo",
      label: "Process Sheet No",
      accessor: "processSheetNo",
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
    "fgItemCode.itemCode",
    "fgItemCode.itemDescription",
    "belongsTo",
    "shift",
    "processSheetNo",
    "schOrderNo",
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
        title="Production Entry"
        subtitle="Manage Production Entries"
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
        emptyMessage="No Production Entries found"
        loadingMessage="Loading Production Entries..."
        enableRefresh={true}
        onRefresh={loadRecords}
        enableExport={true}
        exportFileName="ProductionEntries"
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

export default ProductionEntryList;
