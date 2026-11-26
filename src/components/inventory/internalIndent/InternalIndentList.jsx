// src/components/Inventory/InternalIndent/InternalIndentList.jsx

import { useCallback, useEffect, useState } from "react";
import internalIndentAPI from "../../../api/Inventory/internalIndentAPI";
import itemAPI from "../../../api/itemAPI";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import { toast } from "../../../utils/toast";
import generateInternalIndentPDF from "./InternalIndentPDF";

/* ========================================================================= */
/* HELPERS (same response handling as InternalIndentForm)                    */
/* ========================================================================= */

const isObj = (v) => v !== null && typeof v === "object";

const safeStr = (v) => {
  if (v === undefined || v === null) return "";
  const s = String(v).trim();
  return s.length === 0 ? "" : s;
};

const safeNum = (v) => {
  if (v === undefined || v === null || v === "") return 0;
  const n = Number(v);
  return isNaN(n) ? 0 : n;
};

const pick = (...values) => {
  for (const v of values) {
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return "";
};

/*
 * getInternalIndentById may return the record itself, an array with one
 * record, or { paramObjectsMap: { internalIndentVO: {...} } }.
 */
const extractRecord = (response) => {
  if (!response) return null;

  if (Array.isArray(response)) {
    return isObj(response[0]) ? response[0] : null;
  }

  const map = response?.paramObjectsMap || response?.data?.paramObjectsMap;

  if (map) {
    let record =
      map.internalIndentVO ??
      map.internalIndent ??
      map.internalIndentDTO ??
      Object.values(map).find((v) => isObj(v));

    if (Array.isArray(record)) record = record[0];

    return isObj(record) ? record : null;
  }

  if (isObj(response?.data) && !Array.isArray(response.data)) {
    return response.data;
  }

  return isObj(response) ? response : null;
};

const findArray = (d, exactKeys, regex) => {
  for (const key of exactKeys) {
    if (Array.isArray(d[key]) && d[key].length) return d[key];
  }

  const found = Object.keys(d).find(
    (key) => regex.test(key) && Array.isArray(d[key]) && d[key].length,
  );

  return found ? d[found] : [];
};

const unitLabelOf = (unitSource) => {
  if (isObj(unitSource)) {
    return safeStr(
      pick(unitSource.unitName, unitSource.primaryUnit, unitSource.name),
    );
  }
  return safeStr(unitSource);
};

const formatTime = (v) => safeStr(v).slice(0, 5);

/* ========================================================================= */
/* LIST                                                                      */
/* ========================================================================= */

const InternalIndentList = ({ onAddNew, onEdit, onBack }) => {
  const [indentData, setIndentData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  const ORG_ID = Number(localStorage.getItem("orgId"));
  const BRANCH_ID = Number(localStorage.getItem("branchId"));
  const FINANCIAL_YEAR = localStorage.getItem("finYear") || "";

  const loadIndents = useCallback(async () => {
    if (!ORG_ID || !BRANCH_ID) {
      console.warn("orgId or branchId missing from localStorage");
      setIndentData([]);
      return;
    }

    try {
      setLoading(true);

      const list = await internalIndentAPI.getInternalIndentByOrgId(
        ORG_ID,
        BRANCH_ID,
      );

      const sortedData = [...(Array.isArray(list) ? list : [])].sort(
        (a, b) => Number(b?.id || 0) - Number(a?.id || 0),
      );

      setIndentData(sortedData);
    } catch (error) {
      console.error("Failed to load internal indents:", error);
      setIndentData([]);
      toast.error("Failed to fetch Internal Indents");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH_ID]);

  useEffect(() => {
    loadIndents();
  }, [loadIndents]);

  /* =========================================================
     PDF DOWNLOAD
     ========================================================= */
  const handleDownloadPDF = async (row) => {
    try {
      // Fetch the full record; fall back to the list row for anything missing
      let full = row;

      try {
        const response = await internalIndentAPI.getInternalIndentById(row.id);
        const record = extractRecord(response);

        if (record) {
          const nonNull = Object.fromEntries(
            Object.entries(record).filter(
              ([, v]) => v !== null && v !== undefined,
            ),
          );
          full = { ...row, ...nonNull };
        }
      } catch (error) {
        console.error("Failed to load indent by id, using list row:", error);
      }

      const rawDetails = findArray(
        full,
        [
          "internalIndentDetailsResponseDTO",
          "internalIndentDetailsVO",
          "internalIndentDetailsDTO",
          "internalIndentDetails",
          "details",
        ],
        /detail/i,
      );

      // Map detail rows; fetch the item when code / description / unit is
      // only available as an id
      const items = await Promise.all(
        rawDetails.map(async (detail) => {
          let itemObj = isObj(detail.item) ? detail.item : null;

          const itemId = itemObj
            ? pick(itemObj.id, itemObj.itemId)
            : pick(detail.item, detail.itemId);

          const needsLookup =
            /^\d+$/.test(String(itemId)) &&
            (!pick(itemObj?.itemCode, detail.itemCode) ||
              !pick(itemObj?.itemDescription, detail.itemDescription));

          if (needsLookup) {
            try {
              const fetched = await itemAPI.getItemById(itemId);
              if (isObj(fetched)) itemObj = { ...(itemObj || {}), ...fetched };
            } catch (error) {
              console.error("Failed to load item for PDF:", error);
            }
          }

          const unitSource = pick(
            itemObj?.unit,
            detail.unit,
            itemObj?.primaryUnits,
            itemObj?.uom,
          );

          return {
            itemCode: safeStr(
              pick(itemObj?.itemCode, detail.itemCode, detail.code),
            ),
            itemDescription: safeStr(
              pick(
                itemObj?.itemDescription,
                detail.itemDescription,
                detail.description,
              ),
            ),
            unit: unitLabelOf(unitSource) || safeStr(detail.unitName),
            requiredQty: safeNum(pick(detail.requiredQty, detail.qty)),
            purpose: safeStr(detail.purpose),
          };
        }),
      );

      const active =
        full.active === true ||
        full.active === "Yes" ||
        full.active === "Active";

      const result = generateInternalIndentPDF({
        company: {
          name: safeStr(full.branch?.branchName) || "Company Name",
        },
        indent: {
          docId: safeStr(pick(full.docId, full.docNo)),
          docDate: full.docDate || "",
          timeOfIndent: formatTime(pick(full.timeOfIndent, full.indentTime)),
          plantName: safeStr(full.branch?.branchName),
          belongTo: safeStr(pick(full.belongTo, full.belongsTo)),
          departmentName: safeStr(
            isObj(full.department)
              ? pick(full.department.departmentName, full.department.name)
              : full.department,
          ),
          financialYear: safeStr(pick(full.financialYear, FINANCIAL_YEAR)),
          statusLabel: active ? "Active" : "Inactive",
        },
        items,
        summary: {
          approvedByPM: safeStr(full.approvedByPM) || "Pending",
          preparedBy: safeStr(
            isObj(full.preparedBy)
              ? pick(full.preparedBy.employeeName, full.preparedBy.name)
              : full.preparedBy,
          ),
          authorizedBy: safeStr(
            isObj(full.authorizedBy)
              ? pick(full.authorizedBy.employeeName, full.authorizedBy.name)
              : full.authorizedBy,
          ),
          remarks: safeStr(full.remarks),
        },
      });

      if (result && result.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate PDF preview");
      }
    } catch (error) {
      console.error("PDF generation failed:", error);
      toast.error("Failed to generate PDF: " + error.message);
    }
  };

  const columns = [
    {
      key: "docId",
      label: "Doc Id",
      accessor: (row) => row?.docId || "",
      type: "text",
    },
    {
      key: "docDate",
      label: "Doc Date",
      accessor: (row) => row?.docDate || "",
      type: "date",
    },
    {
      key: "department",
      label: "Department",
      accessor: (row) => row?.department?.departmentName || "",
      type: "text",
    },
    {
      key: "plant",
      label: "Plant",
      accessor: (row) => row?.branch?.branchName || "",
      type: "text",
    },
    {
      key: "belongTo",
      label: "Belongs To",
      accessor: (row) => row?.belongTo || "",
      type: "text",
    },
    {
      key: "approvedByPM",
      label: "Approved By PM",
      accessor: (row) => row?.approvedByPM || "",
      type: "badge",
    },
    {
      key: "preparedBy",
      label: "Prepared By",
      accessor: (row) => row?.preparedBy?.employeeName || "",
      type: "text",
    },
    {
      key: "authorizedBy",
      label: "Authorised By",
      accessor: (row) => row?.authorizedBy?.employeeName || "",
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: (row) => row?.active || "",
      type: "status",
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
    "belongTo",
    "department.departmentName",
    "branch.branchName",
    "preparedBy.employeeName",
    "authorizedBy.employeeName",
  ];

  return (
    <div className="h-full flex flex-col">
      <CommonListViewTable
        title="Internal Indent"
        data={indentData}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={onEdit}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Internal Indents found"
        loadingMessage="Loading Internal Indents..."
        enableRefresh={true}
        onRefresh={loadIndents}
        enableExport={true}
        exportFileName="InternalIndents"
        onDownload={handleDownloadPDF}
      />

      {pdfPreview && (
        <PDFPreviewModal
          blobUrl={pdfPreview.blobUrl}
          fileName={pdfPreview.fileName}
          onClose={() => {
            if (pdfPreview.blobUrl) URL.revokeObjectURL(pdfPreview.blobUrl);
            setPdfPreview(null);
          }}
        />
      )}
    </div>
  );
};

export default InternalIndentList;
