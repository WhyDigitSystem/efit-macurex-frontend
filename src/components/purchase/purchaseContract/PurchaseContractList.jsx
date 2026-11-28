import { useCallback, useEffect, useState } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import purchaseContractAPI from "../../../api/Purchase/purchaseContractAPI";
import { toast } from "../../../utils/toast";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generatePurchaseContractPDF from "./PurchaseContractPDF";

/*
 * ============================================================================
 * PURCHASE CONTRACT LIST
 * ============================================================================
 *
 * Backend response structure:
 *
 * paramObjectsMap: {
 *   purchaseContractVO: [
 *     {
 *       id, branch, docId, docDate, department, supplier, gstState,
 *       validFrom, validTo, purchaseOrderType, modeOfDespatch,
 *       paymentTerms, delivery, freightType, packingType,
 *       insuranceAmount, bank, accounts, swiftCode,
 *       checkedBy, preparedBy, authorisedBy, freightForwarder,
 *       notes, termsConditions, orgId, financialYear, active,
 *       cancelRemarks, createdBy, belongsTo, supplierRefNo, refDate,
 *       currency, details, taxDetails, attachments, igstAppl
 *     }
 *   ]
 * }
 */

/*
 * ============================================================================
 * GET ORGANIZATION ID
 * ============================================================================
 */
const getOrgId = () => {
  const directOrgId = localStorage.getItem("orgId");

  if (directOrgId) {
    return directOrgId;
  }

  const userData = localStorage.getItem("userData");

  if (!userData) {
    return "";
  }

  try {
    const parsedUserData = JSON.parse(userData);

    if (parsedUserData?.orgId !== null && parsedUserData?.orgId !== undefined) {
      return String(parsedUserData.orgId);
    }
  } catch (error) {
    console.error("Failed to parse userData from localStorage:", error);
  }

  return "";
};

/*
 * ============================================================================
 * GET BRANCH ID
 * ============================================================================
 */
const getBranchId = () => {
  const branchId = localStorage.getItem("branchId");

  if (branchId) {
    return branchId;
  }

  return "";
};

/*
 * ============================================================================
 * SAFE VALUE
 * ============================================================================
 */
const getDisplayValue = (value, nameKeys = [], codeKeys = []) => {
  if (value === null || value === undefined) {
    return "";
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return String(value);
  }

  if (typeof value === "object") {
    for (const key of nameKeys) {
      if (
        value[key] !== null &&
        value[key] !== undefined &&
        value[key] !== ""
      ) {
        return String(value[key]);
      }
    }

    for (const key of codeKeys) {
      if (
        value[key] !== null &&
        value[key] !== undefined &&
        value[key] !== ""
      ) {
        return String(value[key]);
      }
    }

    if (value.id !== null && value.id !== undefined) {
      return String(value.id);
    }
  }

  return "";
};

/*
 * ============================================================================
 * FORMAT DATE
 * ============================================================================
 */
const formatDate = (value) => {
  if (!value) {
    return "";
  }

  return String(value);
};

/*
 * ============================================================================
 * NORMALIZE PURCHASE CONTRACT
 * ============================================================================
 */
const normalizeContract = (contract) => {
  if (!contract || typeof contract !== "object") {
    return {};
  }

  const branch = contract?.branch || {};
  const department = contract?.department || {};
  const supplier = contract?.supplier || {};
  const gstState = contract?.gstState || {};
  const currency = contract?.currency || {};

  const firstDetail =
    Array.isArray(contract?.details) && contract.details.length > 0
      ? contract.details[0]
      : null;

  return {
    ...contract,

    /* ---------------------------------------------------------------------- */
    /* ID                                                                     */
    /* ---------------------------------------------------------------------- */
    id: contract?.id ?? "",

    /* ---------------------------------------------------------------------- */
    /* CONTRACT NUMBER                                                        */
    /* ---------------------------------------------------------------------- */
    contractNo:
      contract?.contractNo ||
      contract?.purchaseContractNo ||
      contract?.documentNo ||
      contract?.docId ||
      String(contract?.id || ""),

    docId: contract?.docId || "",

    /* ---------------------------------------------------------------------- */
    /* DATE                                                                   */
    /* ---------------------------------------------------------------------- */
    date: formatDate(
      contract?.date ||
      contract?.contractDate ||
      contract?.documentDate ||
      contract?.docDate ||
      contract?.validFrom
    ),

    docDate: formatDate(contract?.docDate),

    /* ---------------------------------------------------------------------- */
    /* PLANT / BRANCH                                                         */
    /* ---------------------------------------------------------------------- */
    plantId: branch?.branchName
      ? branch?.branchCode
        ? `${branch.branchName} (${branch.branchCode})`
        : String(branch.branchName)
      : getDisplayValue(
        contract?.plantId,
        ["plantName", "branchName", "name"],
        ["plantCode", "branchCode", "code"]
      ),

    branchId: branch?.id ?? contract?.branchId ?? "",
    branchCode: branch?.branchCode || "",
    branchName: branch?.branchName || "",
    branchObj: branch,

    /* ---------------------------------------------------------------------- */
    /* BELONGS TO                                                             */
    /* ---------------------------------------------------------------------- */
    belongsTo: getDisplayValue(
      contract?.belongsTo,
      ["name", "value", "description"],
      ["code", "key"]
    ),

    /* ---------------------------------------------------------------------- */
    /* DEPARTMENT                                                             */
    /* ---------------------------------------------------------------------- */
    department:
      department?.departmentName ||
      department?.departmentCode ||
      getDisplayValue(
        contract?.department,
        ["departmentName", "name"],
        ["departmentCode", "code"]
      ),

    departmentCode: department?.departmentCode || "",
    departmentName: department?.departmentName || "",
    departmentObj: department,

    /* ---------------------------------------------------------------------- */
    /* SUPPLIER                                                               */
    /* ---------------------------------------------------------------------- */
    supplierCode:
      supplier?.customerCode ||
      supplier?.supplierCode ||
      supplier?.vendorCode ||
      "",

    supplierName:
      supplier?.customerName ||
      supplier?.supplierName ||
      supplier?.vendorName ||
      "",

    supplierId: supplier?.id ?? contract?.supplierId ?? "",
    supplierObj: supplier,

    /* ---------------------------------------------------------------------- */
    /* GST STATE                                                              */
    /* ---------------------------------------------------------------------- */
    gstState: gstState?.stateName || gstState?.stateCode || "",
    gstStateCode: gstState?.stateCode || "",
    gstStateName: gstState?.stateName || "",
    gstStateObj: gstState,

    /* ---------------------------------------------------------------------- */
    /* PO TYPE                                                                */
    /* ---------------------------------------------------------------------- */
    poType: contract?.purchaseOrderType || contract?.poType || "",

    /* ---------------------------------------------------------------------- */
    /* VALID DATES                                                            */
    /* ---------------------------------------------------------------------- */
    validFrom: formatDate(contract?.validFrom),
    validTo: formatDate(contract?.validTo),

    /* ---------------------------------------------------------------------- */
    /* STATUS                                                                 */
    /* ---------------------------------------------------------------------- */
    active:
      contract?.active === true
        ? "Active"
        : contract?.active === false
          ? "Inactive"
          : contract?.active || "",

    /* ---------------------------------------------------------------------- */
    /* IGST                                                                   */
    /* ---------------------------------------------------------------------- */
    isIgstAppl: contract?.igstAppl ?? contract?.IGSTAppl ?? false,

    /* ---------------------------------------------------------------------- */
    /* FINANCIAL YEAR                                                         */
    /* ---------------------------------------------------------------------- */
    financialYear: contract?.financialYear || "",

    /* ---------------------------------------------------------------------- */
    /* CURRENCY                                                               */
    /* ---------------------------------------------------------------------- */
    currency: currency?.currencyName || "",
    currencyId: currency?.id ?? null,
    currencyObj: currency,

    /* ---------------------------------------------------------------------- */
    /* SUPPLIER REFERENCE                                                     */
    /* ---------------------------------------------------------------------- */
    supplierRefNo: contract?.supplierRefNo || "",
    refDate: formatDate(contract?.refDate),

    /* ---------------------------------------------------------------------- */
    /* TERMS / CHARGES / LOGISTICS                                            */
    /* ---------------------------------------------------------------------- */
    modeOfDespatch: contract?.modeOfDespatch || "",
    paymentTerms: contract?.paymentTerms || "",
    delivery: contract?.delivery || "",
    freightType: contract?.freightType || "",
    packingType: contract?.packingType || "",
    insuranceAmount: contract?.insuranceAmount ?? 0,
    bank: contract?.bank || "",
    accounts: contract?.accounts || "",
    swiftCode: contract?.swiftCode || "",
    freightForwarder: contract?.freightForwarder || "",
    notes: contract?.notes || "",
    termsConditions: contract?.termsConditions || "",

    /* ---------------------------------------------------------------------- */
    /* SIGNATORIES                                                            */
    /* ---------------------------------------------------------------------- */
    checkedBy: contract?.checkedBy || "",
    preparedBy: contract?.preparedBy || "",
    authorisedBy: contract?.authorisedBy || "",
    createdBy: contract?.createdBy || "",

    /* ---------------------------------------------------------------------- */
    /* CANCEL REMARKS                                                         */
    /* ---------------------------------------------------------------------- */
    cancelRemarks: contract?.cancelRemarks || "",

    /* ---------------------------------------------------------------------- */
    /* FIRST ITEM (display helpers)                                           */
    /* ---------------------------------------------------------------------- */
    itemCode:
      firstDetail?.itemCode?.itemCode || firstDetail?.itemCode?.id || "",
    itemDescription: firstDetail?.itemCode?.itemDescription || "",
    hsnCode: firstDetail?.hsnCode || "",
    unit:
      firstDetail?.unit?.unitDescription || firstDetail?.unit?.unitId || "",

    /* ---------------------------------------------------------------------- */
    /* KEEP RAW BACKEND COLLECTIONS                                           */
    /* ---------------------------------------------------------------------- */
    details: Array.isArray(contract?.details) ? contract.details : [],
    taxDetails: Array.isArray(contract?.taxDetails) ? contract.taxDetails : [],
    attachments: Array.isArray(contract?.attachments)
      ? contract.attachments
      : [],
  };
};

/*
 * ============================================================================
 * PURCHASE CONTRACT LIST COMPONENT
 * ============================================================================
 */
const PurchaseContractList = ({ onAddNew, onEdit, refreshTrigger, onBack }) => {
  const [contractData, setContractData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pdfPreview, setPdfPreview] = useState(null);

  /*
   * ==========================================================================
   * LOAD CONTRACTS
   * ==========================================================================
   */
  const loadContracts = useCallback(async () => {
    try {
      setLoading(true);

      const branch = getBranchId();
      const orgId = getOrgId();

      console.log(
        "============================================================"
      );
      console.log("PURCHASE CONTRACT LIST");
      console.log(
        "============================================================"
      );
      console.log("Branch ID:", branch);
      console.log("Organization ID:", orgId);

      if (!branch) {
        setContractData([]);
        toast.error("Branch ID not found. Please login again.");
        return;
      }

      if (!orgId) {
        setContractData([]);
        toast.error("Organization ID not found. Please login again.");
        return;
      }

      const contracts = await purchaseContractAPI.getContractByOrgId(
        branch,
        orgId
      );

      console.log("Raw Purchase Contract API Result:", contracts);

      const contractList = Array.isArray(contracts) ? [...contracts] : [];

      console.log("Purchase Contract Count:", contractList.length);

      const normalizedContracts = contractList.map(normalizeContract);

      normalizedContracts.sort(
        (a, b) => (Number(b?.id) || 0) - (Number(a?.id) || 0)
      );

      console.log("Normalized Purchase Contracts:", normalizedContracts);

      setContractData(normalizedContracts);
    } catch (error) {
      console.error("Failed to load purchase contracts:", error);

      setContractData([]);

      toast.error(error?.message || "Failed to fetch Purchase Contracts");
    } finally {
      setLoading(false);
    }
  }, []);

  /*
   * ==========================================================================
   * INITIAL LOAD + REFRESH
   * ==========================================================================
   */
  useEffect(() => {
    loadContracts();
  }, [loadContracts, refreshTrigger]);

  /*
   * ==========================================================================
   * PDF DOWNLOAD / PREVIEW
   * ==========================================================================
   */
  const handleDownloadPDF = (row) => {
    try {
      const itemSource = Array.isArray(row?.details) ? row.details : [];

      const taxSource = Array.isArray(row?.taxDetails) ? row.taxDetails : [];

      /* ---------------------------------------------------------------------- */
      /* Normalize item details                                                 */
      /* ---------------------------------------------------------------------- */
      const items = itemSource.map((item) => ({
        itemCode:
          item?.itemCode?.itemCode ||
          item?.itemCode?.id ||
          item?.itemCode ||
          "",

        itemDescription:
          item?.itemCode?.itemDescription || item?.itemDescription || "",

        hsnSacCode: item?.hsnCode || item?.hsnSacCode || "",

        taxType: item?.taxType || "",

        taxPercent: item?.taxPercentage || item?.taxPercent || 0,

        unit:
          item?.unit?.unitDescription ||
          item?.unit?.unitId ||
          item?.unit ||
          "",

        rate: item?.rateInCurrency || item?.rate || 0,

        inCurrency: item?.rateInCurrency || item?.inCurrency || 0,

        sgstRate: item?.sgstRate || 0,
        sgstAmount: item?.sgstAmount || 0,
        cgstRate: item?.cgstRate || 0,
        cgstAmount: item?.cgstAmount || 0,
        igstRate: item?.igstRate || 0,
        igstAmount: item?.igstAmount || 0,

        validFrom: item?.validFrom || "",
        validTo: item?.validTo || "",
      }));

      /* ---------------------------------------------------------------------- */
      /* Normalize tax details                                                  */
      /* ---------------------------------------------------------------------- */
      const taxDetails = taxSource.map((tax) => ({
        particular: tax?.particulars || tax?.particular || "",
        taxPercent: tax?.taxPercent || 0,
        amount: tax?.amount || 0,
      }));

      /* ---------------------------------------------------------------------- */
      /* Generate PDF                                                           */
      /* ---------------------------------------------------------------------- */
      const result = generatePurchaseContractPDF({
        company: {
          name: row?.plantId || "Company Name",
        },

        contract: {
          plantId: row?.plantId || "",
          belongsTo: row?.belongsTo || "",
          contractNo: row?.contractNo || String(row?.id || ""),
          department: row?.department || "",
          date: row?.date || row?.validFrom || "",
          supplierCode: row?.supplierCode || "",
          supplierName: row?.supplierName || "",
          supplierRefNo: row?.supplierRefNo || "",
          refDate: row?.refDate || "",
          gstState: row?.gstState || "",
          validFrom: row?.validFrom || "",
          validTo: row?.validTo || "",
          isIgstAppl: row?.isIgstAppl ? "Yes" : "No",
          poType: row?.poType || "",
          gstnNo: row?.gstnNo || "",
          currency: row?.currency || "",
          taxDescription: row?.taxDescription || "",
          financialYear: row?.financialYear || "",
        },

        items,

        taxDetails,

        chargesSummary: {
          modeOfDespatch: row?.modeOfDespatch || "",
          paymentTerms: row?.paymentTerms || "",
          delivery: row?.delivery || "",
          freightType: row?.freightType || "",
          packingType: row?.packingType || "",
          insuranceAmount: row?.insuranceAmount || 0,
          bankAccounts: row?.bank || row?.accounts || "",
          swiftCode: row?.swiftCode || "",
          checkedBy: row?.checkedBy || "",
          preparedBy: row?.preparedBy || "",
          authorisedBy: row?.authorisedBy || "",
          freightForwarder: row?.freightForwarder || "",
          notes: row?.notes || "",
          termsConditions: row?.termsConditions || "",
        },

        /* -------------------------------------------------------------------- */
        /* ✅ Attachments passed through so the PDF renders them                */
        /* -------------------------------------------------------------------- */
        attachments: Array.isArray(row?.attachments) ? row.attachments : [],
      });

      if (result?.blobUrl) {
        setPdfPreview(result);
      } else {
        toast.error("Failed to generate PDF preview");
      }
    } catch (error) {
      console.error("PDF generation failed:", error);

      toast.error(
        `Failed to generate PDF: ${error?.message || "Unknown error"}`
      );
    }
  };

  /*
   * ==========================================================================
   * CLOSE PDF PREVIEW
   * ==========================================================================
   */
  const closePdfPreview = () => {
    if (pdfPreview?.blobUrl) {
      URL.revokeObjectURL(pdfPreview.blobUrl);
    }

    setPdfPreview(null);
  };

  /*
   * ==========================================================================
   * TABLE COLUMNS
   * ==========================================================================
   */
  const columns = [
    {
      key: "contractNo",
      label: "Contract No",
      accessor: "contractNo",
      type: "text",
    },
    {
      key: "date",
      label: "Date",
      accessor: "date",
      type: "text",
    },
    {
      key: "plantId",
      label: "Plant",
      accessor: "plantId",
      type: "text",
    },
    {
      key: "department",
      label: "Department",
      accessor: "department",
      type: "text",
    },
    {
      key: "supplierCode",
      label: "Supplier Code",
      accessor: "supplierCode",
      type: "text",
    },
    {
      key: "supplierName",
      label: "Supplier Name",
      accessor: "supplierName",
      type: "text",
    },
    {
      key: "poType",
      label: "P.O Type",
      accessor: "poType",
      type: "text",
    },
    {
      key: "validFrom",
      label: "Valid From",
      accessor: "validFrom",
      type: "text",
    },
    {
      key: "validTo",
      label: "Valid To",
      accessor: "validTo",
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

  /*
   * ==========================================================================
   * SEARCH FIELDS
   * ==========================================================================
   */
  const searchFields = [
    "contractNo",
    "date",
    "plantId",
    "belongsTo",
    "department",
    "supplierCode",
    "supplierName",
    "poType",
    "validFrom",
    "validTo",
    "active",
    "financialYear",
    "gstState",
  ];

  /*
   * ==========================================================================
   * FILTER OPTIONS
   * ==========================================================================
   */
  const filterOptions = [
    {
      value: "all",
      label: "All",
      field: null,
    },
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
      activeValue: "Inactive",
    },
    {
      value: "local",
      label: "Local",
      field: "poType",
      filterValue: "Local",
      activeValue: "Local",
    },
    {
      value: "import",
      label: "Import",
      field: "poType",
      filterValue: "Import",
      activeValue: "Import",
    },
  ];

  /*
   * ==========================================================================
   * RENDER
   * ==========================================================================
   */
  return (
    <>
      <CommonListViewTable
        title="Purchase Contract (Open)"
        data={contractData}
        loading={loading}
        columns={columns}
        searchFields={searchFields}
        filterOptions={filterOptions}
        defaultFilter="all"
        onBack={onBack}
        onAddNew={onAddNew}
        onEdit={onEdit}
        onDownload={handleDownloadPDF}
        onView={false}
        showSerialNumber={true}
        itemsPerPageOptions={[5, 10, 20, 50, 100]}
        defaultItemsPerPage={10}
        emptyMessage="No Purchase Contracts found"
        loadingMessage="Loading Purchase Contracts..."
        enableRefresh={true}
        onRefresh={loadContracts}
        enableExport={true}
        exportFileName="PurchaseContracts"
      />

      {pdfPreview && (
        <PDFPreviewModal
          blobUrl={pdfPreview.blobUrl}
          fileName={pdfPreview.fileName}
          onClose={closePdfPreview}
        />
      )}
    </>
  );
};

export default PurchaseContractList;