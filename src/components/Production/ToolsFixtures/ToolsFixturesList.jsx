import React, { useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import toolsFixtureAPI from "../../../api/Production/toolsFixtureAPI";
import { toast } from "../../../utils/toast";
import generateToolsFixturesPDF from "./ToolsFixturesPDF";

const toInteger = (value, fallback = 0) => {
  const number = parseInt(value, 10);
  return Number.isFinite(number) ? number : fallback;
};

/* -------------------------------------------------------------------------- */
/* PDF helpers                                                                */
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

/* Object-or-plain-value relation to a label. */
const labelOf = (value, ...keys) => {
  if (isObj(value)) return safeStr(pick(...keys.map((k) => value[k])));
  return safeStr(value);
};

/* Unwrap the same response shapes the form handles. */
const unwrapToolRecord = (response) => {
  const rawData =
    response?.paramObjectsMap?.toolMasterVO ||
    response?.paramObjectsMap?.toolMaster ||
    response?.paramObjectsMap?.toolFixture ||
    response?.paramObjectsMap?.toolMasterDetails ||
    response;

  return Array.isArray(rawData) ? rawData[0] : rawData;
};

const ToolsFixturesList = ({ onAddNew, onEdit, onBack }) => {
  const [toolData, setToolData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const loadTools = async () => {
    setLoading(true);
    try {
      const orgId = toInteger(localStorage.getItem("orgId"));
      const branchId = toInteger(localStorage.getItem("branchId"));

      const response = await toolsFixtureAPI.getToolMasterByOrgId(
        branchId,
        orgId,
      );

      if (response?.status === false) {
        setToolData([]);
        return;
      }

      const list =
        response?.paramObjectsMap?.toolMasterVO ||
        response?.paramObjectsMap?.mapp ||
        response?.paramObjectsMap?.toolMasterList ||
        (Array.isArray(response) ? response : []);

      const transformedData = (list || []).map((item) => ({
        id: item.id || 0,
        plantName: item.branch?.branchName || "",
        type: item.type?.description || item.type || "",
        department: item.department?.departmentName || "",
        toolNo: item.toolNo || "",
        toolDescription: item.toolDescription || item.toolName || "",
        productionWorkOrderNo: item.productionWorkOrderNo || "",
        toolCategory: item.toolCategory?.description || item.toolCategory || "",
        locationName:
          item.location?.description || item.presentLocation?.description || "",
        drawingNo: item.drawingNo || "",
        serialNo: item.serialNo || "",
        manufacturedBy: item.manufacturedBy || "",
        section: item.section?.description || item.section || "",
        status: item.status || "",
        madeIn: item.madeIn?.description || item.madeIn || "",
        toolOwnerName:
          item.toolIncharge?.description || item.toolOwnerName || "",
        presentLocation:
          item.presentLocation?.locationName ||
          item.presentLocation?.description ||
          "",
        totalCost: item.toolCost ?? item.totalToolCost ?? 0,
        cavityNumber: item.cavityNumber || "",
        active: item.active === "Active" || item.active === true,
      }));

      transformedData.sort((a, b) => b.id - a.id);

      setToolData(transformedData);
    } catch (error) {
      console.error("Error loading tools/fixtures:", error);
      setToolData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTools();
  }, []);

  /*
   * Edit: only the id is passed to the form. The form itself calls
   * getToolMasterById(id) and fills every tab (basic, tools, technical,
   * spare, component output, history, image, attachments). Previously the
   * list fetched the record AND the form fetched it again, which was
   * redundant.
   */
  const handleEdit = (row) => {
    onEdit({ id: row.id });
  };

  /* ---------------- PDF Preview ---------------- */

  /*
   * The list row is flattened (and has no child tabs), so the PDF always
   * fetches the full record with getToolMasterById — the same call and
   * response shapes the form uses.
   */
  const handleDownloadPDF = async (row) => {
    try {
      let apiData = null;

      try {
        if (row?.id) {
          const response = await toolsFixtureAPI.getToolMasterById(row.id);
          const record = unwrapToolRecord(response);
          if (isObj(record) && response?.status !== false) apiData = record;
        }
      } catch (error) {
        console.error(
          "Failed to fetch Tool/Fixture by ID. Using list data:",
          error,
        );
      }

      /* If the API call failed, fall back to the flattened list row. */
      const full = apiData || row || {};

      /* Technical values: nested array when sent, else flat root fields */
      const technicalArray = Array.isArray(
        full.toolMasterTechnicalInfoDetailsDTO,
      )
        ? full.toolMasterTechnicalInfoDetailsDTO
        : [];
      const tech = technicalArray.length ? technicalArray[0] : full;

      const spareRows = (
        Array.isArray(full.toolMasterSpareDetailsDTO)
          ? full.toolMasterSpareDetailsDTO
          : []
      ).map((r) => ({
        sparePartId: labelOf(r.sparePartId, "itemCode", "code", "id"),
        sparePartDescription: safeStr(
          pick(
            r.sparePartDescription,
            labelOf(r.sparePartId, "itemDescription"),
          ),
        ),
        modelNo: safeStr(r.modelNo),
        serialNo: safeStr(r.serialNo),
        manufacturer: safeStr(r.manufacturer),
        warrantyTillDate: r.warrantyTillDate,
        calibrationReq:
          r.calibrationReq === true ||
          String(r.calibrationReq).toUpperCase() === "YES" ||
          String(r.calibrationReq).toLowerCase() === "true"
            ? "YES"
            : "NO",
        lastCalibDate: r.lastCalibDate,
        nextCalibDate: r.nextCalibDate,
      }));

      const componentRows = (
        Array.isArray(full.toolMasterComponentOutPutDetailsDTO)
          ? full.toolMasterComponentOutPutDetailsDTO
          : []
      ).map((r) => ({
        itemCode: labelOf(r.item, "itemCode", "code", "id"),
        itemDescription: labelOf(r.item, "itemDescription", "description"),
        unit: safeStr(
          pick(
            labelOf(r.item?.primaryUnits, "primaryUnit"),
            r.item?.purchaseUnit,
            r.item?.uom,
            typeof r.item?.unit === "string" ? r.item.unit : "",
          ),
        ),
      }));

      const historyRows = (
        Array.isArray(full.toolMasterMachineHistoryDetailsDTO)
          ? full.toolMasterMachineHistoryDetailsDTO
          : []
      ).map((r) => ({
        date: r.date,
        description: safeStr(r.description),
        changedDate: r.changedDate,
        cost: safeNum(r.cost),
        purpose: safeStr(r.purpose),
        remarks: safeStr(r.remarks),
      }));

      const attachments = (
        Array.isArray(full.toolMasterAttachementDTO)
          ? full.toolMasterAttachementDTO
          : []
      )
        .map((r) => safeStr(pick(r.fileName, r.name)))
        .filter(Boolean);

      const plantName =
        labelOf(full.branch, "branchName", "branchCode") ||
        safeStr(full.plantName);

      const isActive =
        full.active === true ||
        String(full.active).toLowerCase() === "true" ||
        String(full.active).toUpperCase() === "ACTIVE";

      const result = generateToolsFixturesPDF({
        company: { name: plantName || "Tool / Fixture" },

        tool: {
          toolNo: safeStr(full.toolNo),
          toolName: safeStr(full.toolName),
          plantName,
          toolDescription: safeStr(full.toolDescription),
          type: labelOf(full.type, "valuesDescription", "description", "name"),
          department: labelOf(
            full.department,
            "departmentName",
            "departmentCode",
            "name",
          ),
          toolCategory: labelOf(
            full.toolCategory,
            "description",
            "name",
            "category",
          ),
          status: safeStr(full.status),
          active: isActive ? "Yes" : "No",
        },

        toolsInfo: {
          productionWorkOrderNo: safeStr(full.productionWorkOrderNo),
          location: labelOf(
            full.location,
            "locationName",
            "description",
            "locationId",
          ),
          presentLocation: labelOf(
            full.presentLocation,
            "locationName",
            "description",
            "locationId",
          ),
          pmCheckListNo: labelOf(full.pmchecklistNo, "pmCheckListNo", "id"),
          toolIncharge: labelOf(
            full.toolIncharge,
            "employeeName",
            "description",
            "employeeCode",
            "name",
          ),
          toolOwnership: labelOf(
            full.toolOwnership,
            "customerName",
            "partyName",
            "description",
            "name",
          ),
          toolOwnerName: safeStr(full.toolOwnerName),
          toolUsedFor: safeStr(full.toolUsedFor),
          remarks: safeStr(full.remarks),
        },

        technical: {
          drawingNo: safeStr(full.drawingNo),
          serialNo: safeStr(full.serialNo),
          cavityNumber: safeStr(full.cavityNumber),
          manufacturedBy: safeStr(full.manufacturedBy),
          madeIn: labelOf(
            full.madeIn,
            "valuesDescription",
            "description",
            "name",
          ),
          section: labelOf(full.section, "description", "name"),
          purchaseFrom: labelOf(
            full.purchaseFrom,
            "customerName",
            "partyName",
            "description",
            "name",
          ),
          modeOfPurchase: labelOf(
            full.modeOfPurchase,
            "valuesDescription",
            "description",
            "name",
          ),
          toolCost: safeNum(pick(full.toolCost, full.totalToolCost)),

          lifeType: labelOf(
            tech.lifeType,
            "valuesDescription",
            "description",
            "name",
          ),
          unit: labelOf(tech.unit, "unitId", "description", "unitName"),
          toolWeight: safeNum(tech.toolWeight),
          toolFixtureSize: safeStr(tech.toolFixtureSize),
          lifeOfTool: safeNum(tech.lifeOfTool),
          reconditionFreq: safeNum(tech.reconditionFreq),
          setUpTimeInMinutes: safeNum(tech.setUpTimeInMinutes),
          completedLifeCycle: safeNum(tech.completedLifeCycle),
          reconditionedDate: tech.reconditionedDate,
          noOfStokesCompleted: safeNum(tech.noOfStokesCompleted),
          strokesCompletedAfterReconditioning: safeNum(
            tech.strokesCompletedAfterReconditioning,
          ),
          toolMadeOf: safeStr(tech.toolMadeOf),
          toolFixtureCost: safeNum(tech.toolFixtureCost),
          toolFixtureAmortizedRecovered: safeNum(
            tech.toolFixtureAmortizedRecovered,
          ),
          technicalSpecification: safeStr(tech.technicalSpecification),
        },

        spareRows,
        componentRows,
        historyRows,
        attachments,
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate Tool/Fixture PDF");
      }
    } catch (error) {
      console.error("Tool/Fixture PDF generation failed:", error);
      toast.error(
        "Failed to generate PDF: " + (error.message || "Unknown error"),
      );
    }
  };

  const columns = [
    {
      key: "toolNo",
      label: "Tool No./Fixture No.",
      accessor: "toolNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "toolDescription",
      label: "Tool/Fixture Description",
      accessor: "toolDescription",
      type: "text",
    },
    { key: "plantName", label: "Plant", accessor: "plantName", type: "text" },
    { key: "type", label: "Type", accessor: "type", type: "text" },
    {
      key: "department",
      label: "Department",
      accessor: "department",
      type: "text",
    },
    {
      key: "toolCategory",
      label: "Category",
      accessor: "toolCategory",
      type: "text",
    },
    {
      key: "drawingNo",
      label: "Drawing No",
      accessor: "drawingNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "serialNo",
      label: "Serial No",
      accessor: "serialNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "manufacturedBy",
      label: "Manufactured By",
      accessor: "manufacturedBy",
      type: "text",
    },
    { key: "madeIn", label: "Made In", accessor: "madeIn", type: "text" },
    {
      key: "presentLocation",
      label: "Present Location",
      accessor: "presentLocation",
      type: "text",
    },
    {
      key: "totalCost",
      label: "Total Cost",
      accessor: "totalCost",
      type: "text",
      align: "right",
    },
    { key: "status", label: "Status", accessor: "status", type: "text" },
    {
      key: "active",
      label: "Active",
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
    "toolNo",
    "toolDescription",
    "plantName",
    "type",
    "department",
    "toolCategory",
    "drawingNo",
    "serialNo",
    "manufacturedBy",
    "madeIn",
    "presentLocation",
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
        title="Tools/Fixtures "
        data={toolData}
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
        emptyMessage="No Tools/Fixtures found"
        loadingMessage="Loading Tools/Fixtures..."
        enableRefresh={true}
        onRefresh={loadTools}
        enableExport={true}
        exportFileName="ToolsFixtures"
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

export default ToolsFixturesList;
