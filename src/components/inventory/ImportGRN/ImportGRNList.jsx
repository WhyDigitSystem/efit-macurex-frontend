import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import apiClient from "../../../api/apiClient";
import { toast } from "../../../utils/toast";
import generateImportGRNPDF from "./ImportGRNPDF";

const normalizeActive = (value) => {
  if (value === true || value === "Yes" || value === "Active") return true;
  return false;
};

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

const ImportGRNList = ({ onAddNew, onEdit, onBack }) => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);
  const ORG_ID = Number(localStorage.getItem("orgId")) || 0;
  const BRANCH = Number(localStorage.getItem("branchId")) || 1000000001;

  const loadData = useCallback(async () => {
    if (!ORG_ID) return;
    setLoading(true);
    try {
      const res = await apiClient.get("/api/dev/getGRNMasterByOrgId", {
        params: { orgId: ORG_ID, branch: BRANCH },
      });
      const list = res?.paramObjectsMap?.grnMasterList || [];
      const sorted = (list || []).sort((a, b) => (b.id || 0) - (a.id || 0));
      setData(sorted);
    } catch (error) {
      console.error("Failed to load GRN records:", error);
      setData([]);
      toast.error("Failed to fetch GRN records");
    } finally {
      setLoading(false);
    }
  }, [ORG_ID, BRANCH]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  /* =========================================================
     PDF DOWNLOAD
     ========================================================= */
  const handleDownloadPDF = async (row) => {
    try {
      if (!row) {
        toast.error("GRN data not found");
        return;
      }

      const items = (row.grnItems || []).map((r) => ({
        itemCode: safeStr(r.itemCode),
        description: safeStr(r.description),
        poQty: safeNum(r.poQty),
        receivedQty: safeNum(r.receivedQty),
        fobValue: safeNum(r.fobValue),
        customsDuty: safeNum(r.customsDuty),
        freight: safeNum(r.freight),
        landingValue: safeNum(r.landingValue),
        inventoryCost: safeNum(r.inventoryCost),
      }));

      // Prefer saved totals; fall back to summing the item rows
      const sum = (key) => items.reduce((s, r) => s + r[key], 0);
      const totalFobValue = safeNum(row.totalFobValue) || sum("fobValue");
      const totalCustomsDuty =
        safeNum(row.totalCustomsDuty) || sum("customsDuty");
      const totalFreight = safeNum(row.totalFreight) || sum("freight");
      const totalLandingValue =
        safeNum(row.totalLandingValue) || sum("landingValue");
      const totalInventoryCost =
        safeNum(row.totalInventoryCost) || sum("inventoryCost");

      const result = generateImportGRNPDF({
        company: { name: safeStr(row.branchName) || "Company Name" },
        grn: {
          docId: safeStr(row.docId),
          docDate: row.docDate || "",
          grnTime: safeStr(row.grnTime),
          plantId: safeStr(row.plantId),
          belongsTo: safeStr(row.belongsTo),
          locationId: safeStr(row.locationId),
          supplierId: safeStr(row.supplierId),
          supplierName: safeStr(row.supplierName),
          poNo: safeStr(row.poNo),
          poDate: row.poDate || "",
          poCurrency: safeStr(row.poCurrency),
          poExchangeRate: safeStr(row.poExchangeRate),
          shipmentNo: safeStr(row.shipmentNo),
          shipmentDate: row.shipmentDate || "",
          invoiceNo: safeStr(row.invoiceNo),
          invoiceDate: row.invoiceDate || "",
          blNo: safeStr(row.blNo),
          blDate: row.blDate || "",
          forwarderName: safeStr(row.forwarderName),
          transporter: safeStr(row.transporter),
          vehicleNo: safeStr(row.vehicleNo),
          lrNo: safeStr(row.lrNo),
          gatePassNo: safeStr(row.gatePassNo),
          totalPackages: safeStr(row.totalPackages),
          totalGrossWeight: safeNum(row.totalGrossWeight),
          statusLabel: normalizeActive(row.active) ? "Active" : "Inactive",
        },
        items,
        summary: {
          totalFobValue,
          totalCustomsDuty,
          totalFreight,
          totalLandingValue,
          totalInventoryCost,
          receivedBy: safeStr(row.receivedBy),
          qualityCheckBy: safeStr(row.qualityCheckBy),
          remarks: safeStr(row.remarks),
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
      label: "Doc ID",
      accessor: "docId",
      type: "text",
      noWrap: true,
    },
    {
      key: "docDate",
      label: "Doc Date",
      accessor: "docDate",
      type: "text",
      noWrap: true,
    },
    {
      key: "supplierName",
      label: "Supplier",
      accessor: "supplierName",
      type: "text",
    },
    {
      key: "poNo",
      label: "PO No",
      accessor: "poNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "invoiceNo",
      label: "Invoice No",
      accessor: "invoiceNo",
      type: "text",
      noWrap: true,
    },
    {
      key: "shipmentNo",
      label: "Shipment",
      accessor: "shipmentNo",
      type: "text",
    },
    {
      key: "active",
      label: "Status",
      accessor: "active",
      render: (value) => {
        const isActive = normalizeActive(value);
        return (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
              isActive
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
            }`}
          >
            {isActive ? "Active" : "Inactive"}
          </span>
        );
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
    "supplierName",
    "poNo",
    "invoiceNo",
    "shipmentNo",
  ];

  const filterOptions = [
    { value: "all", label: "All" },
    {
      value: "active",
      label: "Active",
      filterFn: (item) => normalizeActive(item.active),
    },
    {
      value: "inactive",
      label: "Inactive",
      filterFn: (item) => !normalizeActive(item.active),
    },
  ];

  return (
    <>
      <CommonListViewTable
        title="Import GRN"
        subtitle="Manage Goods Receipt Notes"
        data={data}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        filterOptions={filterOptions}
        defaultFilter="all"
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={(row) => onEdit(row)}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No GRN records found"
        loadingMessage="Loading GRN records..."
        enableRefresh={true}
        onRefresh={loadData}
        enableExport={true}
        exportFileName="ImportGRN"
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
    </>
  );
};

export default ImportGRNList;
