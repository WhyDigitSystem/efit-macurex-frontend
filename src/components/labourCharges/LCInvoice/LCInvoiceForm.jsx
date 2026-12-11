import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Save, X, Plus, Trash2 } from "lucide-react";
import { useToast } from "../../Toast/ToastContext";
import lcInvoiceAPI from "../../../api/LabourCharges/lcInvoiceAPI";
import { branchAPI } from "../../../api/branchAPI";

const controlClasses =
  "w-full h-[30px] px-2 rounded border text-xs leading-none transition-colors " +
  "bg-white dark:bg-gray-900 " +
  "border-gray-300 dark:border-gray-600 " +
  "text-gray-900 dark:text-gray-100 " +
  "placeholder-gray-400 dark:placeholder-gray-500 " +
  "focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 " +
  "dark:focus:ring-blue-400 dark:focus:border-blue-400 " +
  "disabled:bg-gray-100 dark:disabled:bg-gray-800 disabled:cursor-not-allowed";

const labelClasses =
  "block text-[11px] text-gray-500 dark:text-gray-400 mb-0.5";

const Field = ({
  label,
  name,
  value,
  onChange,
  error,
  required,
  type = "text",
  options = [],
  className = "",
  placeholder = "",
  disabled = false,
  step,
}) => {
  if (type === "select") {
    return (
      <div className={`w-full ${className}`}>
        <label className={labelClasses}>
          {label}
          {required && <span className="text-red-500"> *</span>}
        </label>
        <select
          name={name}
          value={value}
          onChange={onChange}
          className={`${controlClasses} ${error ? "border-red-500" : ""}`}
          disabled={disabled}
        >
          <option value="">-- Select --</option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && (
          <p className="text-[11px] text-red-500 dark:text-red-400 mt-0.5">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={`w-full ${className}`}>
      <label className={labelClasses}>
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      <input
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        className={`${controlClasses} ${error ? "border-red-500" : ""}`}
        placeholder={placeholder}
        disabled={disabled}
        step={step}
      />
      {error && (
        <p className="text-[11px] text-red-500 dark:text-red-400 mt-0.5">
          {error}
        </p>
      )}
    </div>
  );
};

const fieldGrid =
  "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-3 gap-y-2 items-start";

const BELONGS_TO_OPTIONS = [
  { value: "APPLIANCES", label: "Appliances" },
  { value: "BOSCH", label: "Bosch" },
];

const STOCK_POSTING_OPTIONS = [
  { value: "YES", label: "Yes" },
  { value: "NO", label: "No" },
];

const TRANSPORT_MODE_OPTIONS = [
  { value: "Road", label: "Road" },
  { value: "Rail", label: "Rail" },
  { value: "Air", label: "Air" },
  { value: "Sea", label: "Sea" },
];

const PKG_TYPE_OPTIONS = [
  { value: "Box", label: "Box" },
  { value: "Bag", label: "Bag" },
  { value: "Carton", label: "Carton" },
  { value: "Pallet", label: "Pallet" },
];

const TAX_TYPE_OPTIONS = [
  { value: "GST", label: "GST" },
  { value: "IGST", label: "IGST" },
  { value: "EXEMPT", label: "Exempt" },
];

const TABS = [
  { key: "lcDetails", label: "LC Details" },
  { key: "consumedRm", label: "Consumed RM Details" },
  { key: "taxDetails", label: "Tax Details" },
  { key: "lcSummary", label: "LC Summary" },
];

const num = (v) => {
  const n = parseFloat(v);
  return Number.isNaN(n) ? 0 : n;
};

const toNumber = (v) => {
  const n = Number(v);
  return Number.isNaN(n) ? 0 : n;
};

// datetime-local ("YYYY-MM-DDTHH:mm") <-> API ("YYYY-MM-DDTHH:mm:ss")
const toDateTimeLocal = (v) => (v ? String(v).slice(0, 16) : "");
const toDateTimeOut = (v) => {
  if (!v) return "";
  return v.length === 16 ? `${v}:00` : v;
};

// Merge API-loaded values into existing options without duplicates
const mergeOptions = (current, incoming) => {
  const map = new Map(current.map((opt) => [String(opt.value), opt]));
  (incoming || []).forEach((opt) => {
    if (opt && opt.value != null && !map.has(String(opt.value))) {
      map.set(String(opt.value), opt);
    }
  });
  return Array.from(map.values());
};

const emptyLcRow = () => ({
  id: Date.now() + Math.random(),
  itemCode: "",
  itemDescription: "",
  taxType: "GST",
  taxCode: "",
  taxPercent: "18",
  unit: "",
  rate: "",
  availableQty: "",
  qty: "",
  noOfPkg: "",
  pkgType: "",
  amount: "0.00",
  sgstRate: "0.00",
  sgstAmount: "0.00",
  cgstRate: "0.00",
  cgstAmount: "0.00",
  igstRate: "0.00",
  igstAmount: "0.00",
});

const emptyRmRow = () => ({
  id: Date.now() + Math.random(),
  itemCode: "",
  itemDescription: "",
  unitLabel: "",
  consumedQty: "",
});

const emptyTaxRow = () => ({
  id: Date.now() + Math.random(),
  particulars: "",
  amount: "",
  glAccountName: "",
});

// Amount = Qty x Rate; IGST rows apply the full rate, GST rows split evenly,
// EXEMPT rows carry no tax.
const recalcRow = (row) => {
  const amount = num(row.qty) * num(row.rate);
  const pct = num(row.taxPercent);
  const isIgst = row.taxType === "IGST";
  const isExempt = row.taxType === "EXEMPT";
  const sgstRate = isExempt || isIgst ? 0 : pct / 2;
  const cgstRate = isExempt || isIgst ? 0 : pct / 2;
  const igstRate = isIgst && !isExempt ? pct : 0;
  return {
    ...row,
    amount: amount.toFixed(2),
    sgstRate: sgstRate.toFixed(2),
    cgstRate: cgstRate.toFixed(2),
    igstRate: igstRate.toFixed(2),
    sgstAmount: ((amount * sgstRate) / 100).toFixed(2),
    cgstAmount: ((amount * cgstRate) / 100).toFixed(2),
    igstAmount: ((amount * igstRate) / 100).toFixed(2),
  };
};

// Amount in words (Indian numbering)
const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

const twoDigits = (n) =>
  n < 20
    ? ONES[n]
    : TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");

const threeDigits = (n) =>
  (n >= 100
    ? ONES[Math.floor(n / 100)] + " Hundred" + (n % 100 ? " " : "")
    : "") + (n % 100 ? twoDigits(n % 100) : "");

const integerToWords = (n) => {
  if (n === 0) return "Zero";
  const parts = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  if (crore) parts.push(integerToWords(crore) + " Crore");
  if (lakh) parts.push(twoDigits(lakh) + " Lakh");
  if (thousand) parts.push(twoDigits(thousand) + " Thousand");
  if (rest) parts.push(threeDigits(rest));
  return parts.join(" ");
};

const amountToWords = (amount) => {
  const total = Math.round((parseFloat(amount) || 0) * 100);
  const rupees = Math.floor(total / 100);
  const paise = total % 100;
  let words = "Rupees " + integerToWords(rupees);
  if (paise) words += " and " + twoDigits(paise) + " Paise";
  return words + " Only";
};

const LCInvoiceForm = ({ data, onBack }) => {
  const [orgId] = useState(Number(localStorage.getItem("orgId")) || 0);
  const [branchId] = useState(Number(localStorage.getItem("branchId")) || 0);
  const { addToast } = useToast();

  const financialYear = String(new Date().getFullYear());

  const [activeTab, setActiveTab] = useState("lcDetails");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const [plantOptions, setPlantOptions] = useState([]);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [itemOptions, setItemOptions] = useState([]);
  const [unitOptions, setUnitOptions] = useState([]);
  const [departmentOptions, setDepartmentOptions] = useState([]);
  const [locationOptions, setLocationOptions] = useState([]);
  const [taxOptions, setTaxOptions] = useState([]);
  const [indentOptions, setIndentOptions] = useState([]);
  const [scheduleOptions, setScheduleOptions] = useState([]);

  const [recordId, setRecordId] = useState(
    typeof data?.id === "number" ? data.id : null,
  );
  const [recordActive, setRecordActive] = useState(data?.active ?? true);
  const [recordCreatedBy, setRecordCreatedBy] = useState(data?.createdBy || "");

  const [form, setForm] = useState({
    plantId: data?.plantId ? String(data.plantId) : "",
    docNo: data?.docNo || data?.invoiceNo || "",
    belongsTo: "",
    docDate: data?.invoiceDate || "",
    department: "",
    customerId: "",
    customerName: data?.customerName || "",
    indentNo: "",
    scheduleNo: "",
    locationId: "",
    stockPosting: "Pending",
    lcPoNo: data?.lcPoNo || "",
    pdiNo: "",
    timeOfIssue: "",
    timeOfRemoval: "",
    fright: "",
    paymentTerms: "",
    modeOfTransport: "",
    packageType: "",
  });

  const [lcRows, setLcRows] = useState([emptyLcRow()]);
  const [rmRows, setRmRows] = useState([emptyRmRow()]);
  const [taxRows, setTaxRows] = useState([emptyTaxRow()]);

  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const init = async () => {
      setLoading(true);
      try {
        const [
          customers,
          items,
          branches,
          units,
          departments,
          locations,
          taxes,
          indents,
          schedules,
          generatedDocNo,
        ] = await Promise.all([
          lcInvoiceAPI.getCustomers(branchId, orgId).catch(() => []),
          lcInvoiceAPI.getItems(branchId, orgId).catch(() => []),
          branchAPI.getBranchByOrgId(orgId).catch(() => []),
          lcInvoiceAPI.getUnits(orgId).catch(() => []),
          lcInvoiceAPI.getDepartments(orgId).catch(() => []),
          lcInvoiceAPI.getLocations(branchId, orgId).catch(() => []),
          lcInvoiceAPI.getTaxDefinitions(branchId, orgId).catch(() => []),
          lcInvoiceAPI.getMaterialIndents(branchId, orgId).catch(() => []),
          lcInvoiceAPI
            .getProductionScheduleOrders(branchId, orgId)
            .catch(() => []),
          typeof data?.id === "number"
            ? Promise.resolve("")
            : lcInvoiceAPI
                .getLCInvoiceDocId(financialYear, orgId)
                .catch(() => ""),
        ]);

        setPlantOptions(
          (branches || []).map((b) => ({
            value: String(b.id),
            label: b.branchName || b.branchCode || String(b.id),
          })),
        );

        setCustomerOptions(
          (customers || []).map((c) => ({
            value: String(c.id),
            label: c.customerCode
              ? `${c.customerCode} - ${c.customerName || ""}`
              : c.customerName || String(c.id),
            name: c.customerName || "",
          })),
        );

        setItemOptions(
          (items || []).map((it) => ({
            value: String(it.id),
            label: it.itemCode
              ? `${it.itemCode} - ${it.itemDescription || ""}`
              : it.itemDescription || String(it.id),
            description: it.itemDescription || "",
            unitId:
              it.primaryUnits?.id != null ? String(it.primaryUnits.id) : "",
            unitLabel:
              it.primaryUnits?.unitId ||
              it.primaryUnits?.primaryUnit ||
              it.primaryUnits?.unitDescription ||
              "",
          })),
        );

        setUnitOptions(
          (units || []).map((u) => ({
            value: String(u.id),
            label:
              u.unitName ||
              u.unitDescription ||
              u.unitId ||
              u.primaryUnit ||
              String(u.id),
          })),
        );

        setDepartmentOptions(
          (departments || []).map((d) => ({
            value: String(d.id),
            label: d.departmentName || d.departmentCode || String(d.id),
          })),
        );

        setLocationOptions(
          (locations || []).map((l) => ({
            value: String(l.id),
            label: l.locationName || l.locationCode || String(l.id),
          })),
        );

        setTaxOptions(
          (taxes || []).map((t) => {
            const detail = t.details?.[0] || {};
            return {
              value: String(t.id),
              label: t.taxDescription || t.taxNo || String(t.id),
              percentage:
                detail.taxPercent ??
                t.taxPercentage ??
                t.percentage ??
                t.tax ??
                "",
              taxType: detail.taxType?.valueDescription || "",
            };
          }),
        );

        setIndentOptions(
          (indents || []).map((m) => ({
            value: m.docId || String(m.id),
            label: m.docId || String(m.id),
          })),
        );

        setScheduleOptions(
          (schedules || []).map((s) => ({
            value: s.docId || String(s.id),
            label: s.docId || String(s.id),
          })),
        );

        let record = data?.raw || null;
        if (typeof data?.id === "number") {
          const fetched = await lcInvoiceAPI
            .getLCInvoiceById(data.id)
            .catch(() => null);
          if (fetched) record = fetched;
        }

        if (record) {
          // Ensure select values for nested objects exist as options.
          if (record.branch?.id != null) {
            setPlantOptions((prev) =>
              mergeOptions(prev, [
                {
                  value: String(record.branch.id),
                  label:
                    record.branch.branchName ||
                    record.branch.branchCode ||
                    String(record.branch.id),
                },
              ]),
            );
          }
          if (record.customerId?.id != null) {
            setCustomerOptions((prev) =>
              mergeOptions(prev, [
                {
                  value: String(record.customerId.id),
                  label: record.customerId.customerName || String(record.customerId.id),
                  name: record.customerId.customerName || "",
                },
              ]),
            );
          }
          if (record.department?.id != null) {
            setDepartmentOptions((prev) =>
              mergeOptions(prev, [
                {
                  value: String(record.department.id),
                  label:
                    record.department.departmentName ||
                    record.department.departmentCode ||
                    String(record.department.id),
                },
              ]),
            );
          }
          if (record.location?.id != null) {
            setLocationOptions((prev) =>
              mergeOptions(prev, [
                {
                  value: String(record.location.id),
                  label:
                    record.location.locationName || String(record.location.id),
                },
              ]),
            );
          }

          if (record.indentNo) {
            setIndentOptions((prev) =>
              mergeOptions(prev, [
                { value: record.indentNo, label: record.indentNo },
              ]),
            );
          }

          if (record.scheduleNo) {
            setScheduleOptions((prev) =>
              mergeOptions(prev, [
                { value: record.scheduleNo, label: record.scheduleNo },
              ]),
            );
          }

          setForm({
            plantId:
              record.branch?.id != null ? String(record.branch.id) : "",
            docNo: record.docId || "",
            belongsTo: record.belongsTo || "Purchase",
            docDate: record.docDate || "",
            department:
              record.department?.id != null
                ? String(record.department.id)
                : "",
            customerId:
              record.customerId?.id != null
                ? String(record.customerId.id)
                : "",
            customerName: record.customerId?.customerName || "",
            indentNo: record.indentNo || "",
            scheduleNo: record.scheduleNo || "",
            locationId:
              record.location?.id != null ? String(record.location.id) : "",
            stockPosting: record.stockPosting || "Pending",
            lcPoNo: record.lcpoNo || "",
            pdiNo: record.pdiNo || "",
            timeOfIssue: toDateTimeLocal(record.timeOfIssue),
            timeOfRemoval: toDateTimeLocal(record.timeOfRemoval),
            fright: record.fright ?? "",
            paymentTerms: record.paymentTerms || "",
            modeOfTransport: record.modeOfTransport || "",
            packageType: record.packagesType || "",
          });

          const details = record.lcInvoiceDetailsResponseDTO || [];
          const detailItemOpts = details
            .filter((d) => d.outGoingItemCode?.id != null)
            .map((d) => ({
              value: String(d.outGoingItemCode.id),
              label: d.outGoingItemCode.itemCode
                ? `${d.outGoingItemCode.itemCode} - ${
                    d.outGoingItemCode.itemDescription || ""
                  }`
                : d.outGoingItemCode.itemDescription ||
                  String(d.outGoingItemCode.id),
              description: d.outGoingItemCode.itemDescription || "",
              unitId: "",
              unitLabel: d.outGoingItemCode.unit || "",
            }));
          if (detailItemOpts.length > 0) {
            setItemOptions((prev) => mergeOptions(prev, detailItemOpts));
          }

          const detailTaxOpts = details
            .filter((d) => d.taxPercentage != null)
            .map((d) => ({
              value: String(d.taxPercentage),
              label: `${d.taxPercentage}%`,
              percentage: d.taxPercentage,
            }));
          if (detailTaxOpts.length > 0) {
            setTaxOptions((prev) => mergeOptions(prev, detailTaxOpts));
          }

          // API returns the GST rate, not the tax definition id — map it back
          // to the matching Tax Code option so the dropdown shows correctly.
          const findTaxIdByPercent = (pct) => {
            const match = (taxes || []).find((t) => {
              const detail = t.details?.[0] || {};
              const defPct =
                detail.taxPercent ??
                t.taxPercentage ??
                t.percentage ??
                t.tax;
              return defPct != null && Number(defPct) === Number(pct);
            });
            return match?.id != null ? String(match.id) : "";
          };

          setLcRows(
            details.length > 0
              ? details.map((d, i) => {
                  const sgstRate = d.sgstRate != null ? num(d.sgstRate) : 0;
                  const igstRate = d.igstRate != null ? num(d.igstRate) : 0;
                  const percent =
                    sgstRate > 0 ? sgstRate * 2 : igstRate > 0 ? igstRate : 0;
                  return {
                    id: d.id ?? Date.now() + i,
                    itemCode:
                      d.outGoingItemCode?.id != null
                        ? String(d.outGoingItemCode.id)
                        : "",
                    itemDescription:
                      d.outGoingItemCode?.itemDescription || "",
                    taxType: d.taxType || "",
                    taxCode:
                      findTaxIdByPercent(d.taxPercentage) ||
                      (d.taxPercentage != null
                        ? String(d.taxPercentage)
                        : ""),
                    taxPercent: percent ? String(percent) : "",
                    unit: d.unit != null ? String(d.unit) : "",
                    rate: d.rate ?? "",
                    availableQty: d.availableQty ?? "",
                    qty: d.qty ?? "",
                    noOfPkg: d.noOfPackage ?? "",
                    pkgType: d.packageType || "",
                    amount:
                      d.amount != null ? num(d.amount).toFixed(2) : "0.00",
                    sgstRate:
                      d.sgstRate != null ? num(d.sgstRate).toFixed(2) : "0.00",
                    sgstAmount:
                      d.sgstAmount != null
                        ? num(d.sgstAmount).toFixed(2)
                        : "0.00",
                    cgstRate:
                      d.cgstRate != null ? num(d.cgstRate).toFixed(2) : "0.00",
                    cgstAmount:
                      d.cgstAmount != null
                        ? num(d.cgstAmount).toFixed(2)
                        : "0.00",
                    igstRate:
                      d.igstRate != null ? num(d.igstRate).toFixed(2) : "0.00",
                    igstAmount:
                      d.igstAmount != null
                        ? num(d.igstAmount).toFixed(2)
                        : "0.00",
                  };
                })
              : [emptyLcRow()],
          );

          const rm = record.lcConsumedRMDetailsResponseDTO || [];
          const rmItemOpts = rm
            .filter((r) => r.item?.id != null)
            .map((r) => ({
              value: String(r.item.id),
              label: r.item.itemCode
                ? `${r.item.itemCode} - ${r.item.itemDescription || ""}`
                : r.item.itemDescription || String(r.item.id),
              description: r.item.itemDescription || "",
              unitId: "",
              unitLabel: r.item.unit || "",
            }));
          if (rmItemOpts.length > 0) {
            setItemOptions((prev) => mergeOptions(prev, rmItemOpts));
          }
          setRmRows(
            rm.length > 0
              ? rm.map((r, i) => ({
                  id: r.id ?? Date.now() + i,
                  itemCode: r.item?.id != null ? String(r.item.id) : "",
                  itemDescription: r.item?.itemDescription || "",
                  unitLabel: r.item?.unit || "",
                  consumedQty: r.consumedQty ?? "",
                }))
              : [emptyRmRow()],
          );

          const tax = record.lcInvoiceTaxDetailsResponseDTO || [];
          setTaxRows(
            tax.length > 0
              ? tax.map((t, i) => ({
                  id: t.id ?? Date.now() + i,
                  particulars: t.particulars || "",
                  amount: t.amount ?? "",
                  glAccountName: t.glAccountName || "",
                }))
              : [emptyTaxRow()],
          );

          setRecordId(
            record.id ?? (typeof data?.id === "number" ? data.id : null),
          );
          setRecordActive(record.active ?? true);
          setRecordCreatedBy(record.createdBy || "");
        } else {
          const today = new Date().toISOString().slice(0, 10);
          setForm((prev) => ({
            ...prev,
            plantId: prev.plantId || String(branchId) || "",
            docNo: prev.docNo || generatedDocNo || "",
            docDate: prev.docDate || today,
          }));
        }
      } catch (error) {
        console.error("Failed to initialize LC Invoice form:", error);
        addToast("Failed to load LC Invoice data", "error");
      } finally {
        setLoading(false);
      }
    };

    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }

    setForm((prev) => {
      const next = { ...prev, [name]: type === "checkbox" ? checked : value };
      if (name === "customerId") {
        const cust = customerOptions.find(
          (c) => String(c.value) === String(value),
        );
        next.customerName = cust?.name || "";
      }
      return next;
    });
  };

  // LC rows
  const handleLcRowChange = (index, field, value) => {
    const updatedRows = [...lcRows];
    let row = { ...updatedRows[index], [field]: value };

    if (field === "itemCode") {
      const item = itemOptions.find((i) => String(i.value) === String(value));
      row = {
        ...row,
        itemDescription: item?.description || "",
        unit: item?.unitId || row.unit || "",
      };
    }

    if (field === "taxCode") {
      const tax = taxOptions.find((t) => String(t.value) === String(value));
      if (tax) {
        row = {
          ...row,
          taxPercent:
            tax.percentage != null && tax.percentage !== ""
              ? String(tax.percentage)
              : row.taxPercent,
          taxType: tax.taxType || row.taxType,
        };
      }
    }

    if (
      ["itemCode", "qty", "rate", "taxCode", "taxPercent", "taxType"].includes(
        field,
      )
    ) {
      row = recalcRow(row);
    }

    updatedRows[index] = row;
    setLcRows(updatedRows);
  };

  const handleAddLcRow = () => setLcRows([...lcRows, emptyLcRow()]);
  const handleRemoveLcRow = (index) => {
    if (lcRows.length > 1) setLcRows(lcRows.filter((_, i) => i !== index));
  };

  // RM rows
  const handleRmRowChange = (index, field, value) => {
    const updatedRows = [...rmRows];
    let row = { ...updatedRows[index], [field]: value };

    if (field === "itemCode") {
      const item = itemOptions.find((i) => String(i.value) === String(value));
      row = {
        ...row,
        itemDescription: item?.description || "",
        unitLabel: item?.unitLabel || "",
      };
    }

    updatedRows[index] = row;
    setRmRows(updatedRows);
  };

  const handleAddRmRow = () => setRmRows([...rmRows, emptyRmRow()]);
  const handleRemoveRmRow = (index) => {
    if (rmRows.length > 1) setRmRows(rmRows.filter((_, i) => i !== index));
  };

  // Tax rows
  const handleTaxRowChange = (index, field, value) => {
    const updatedRows = [...taxRows];
    updatedRows[index] = { ...updatedRows[index], [field]: value };
    setTaxRows(updatedRows);
  };

  const handleAddTaxRow = () => setTaxRows([...taxRows, emptyTaxRow()]);
  const handleRemoveTaxRow = (index) => {
    if (taxRows.length > 1) setTaxRows(taxRows.filter((_, i) => i !== index));
  };

  const validate = () => {
    const errors = {};
    if (!form.plantId) errors.plantId = "Plant ID is required";
    if (!form.customerId) errors.customerId = "Customer ID is required";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      addToast("Please fill all mandatory fields", "error");
      return false;
    }
    if (!lcRows.some((row) => row.itemCode)) {
      addToast("Add at least one item in LC Details", "error");
      return false;
    }
    return true;
  };

  // Totals
  const lcAmountTotal = lcRows.reduce((s, r) => s + num(r.amount), 0);
  const lcGstTotal = lcRows.reduce(
    (s, r) => s + num(r.sgstAmount) + num(r.cgstAmount) + num(r.igstAmount),
    0,
  );
  const otherTaxTotal = taxRows.reduce((s, r) => s + num(r.amount), 0);
  const fright = num(form.fright);
  const grandTotal = lcAmountTotal + lcGstTotal + otherTaxTotal + fright;

  const handleSave = async () => {
    if (!validate()) return;
    setIsSubmitting(true);

    const isUpdate = recordId != null;

    const details = lcRows
      .filter((row) => row.itemCode)
      .map((row) => ({
        amount: num(row.amount),
        availableQty: num(row.availableQty),
        cgstAmount: num(row.cgstAmount),
        cgstRate: num(row.cgstRate),
        igstAmount: num(row.igstAmount),
        igstRate: num(row.igstRate),
        noOfPackage: num(row.noOfPkg),
        outGoingItemCode: toNumber(row.itemCode),
        packageType: row.pkgType || "",
        qty: num(row.qty),
        rate: num(row.rate),
        sgstAmount: num(row.sgstAmount),
        sgstRate: num(row.sgstRate),
        taxPercentage: num(row.taxPercent),
        taxType: row.taxType || "",
        unit: toNumber(row.unit),
      }));

    const consumedRm = rmRows
      .filter((row) => row.itemCode)
      .map((row) => ({
        consumedQty: num(row.consumedQty),
        item: toNumber(row.itemCode),
      }));

    const taxes = taxRows
      .filter((row) => row.particulars || row.amount)
      .map((row) => ({
        amount: num(row.amount),
        glAccountName: row.glAccountName || "",
        particulars: row.particulars || "",
      }));

    const payload = {
      ...(isUpdate ? { id: recordId } : {}),
      active: recordActive,
      amountInWords: amountToWords(grandTotal),
      belongsTo: form.belongsTo || "",
      branch: toNumber(form.plantId) || branchId,
      createdBy: recordCreatedBy || localStorage.getItem("usersId") || "",
      customerId: toNumber(form.customerId),
      department: toNumber(form.department),
      financialYear,
      fright: fright,
      indentNo: form.indentNo || "",
      lcConsumedRMDetailsDTO: consumedRm,
      lcInvoiceDetailsDTO: details,
      lcInvoiceTaxDetailsDTO: taxes,
      lcpoNo: form.lcPoNo || "",
      location: toNumber(form.locationId),
      modeOfTransport: form.modeOfTransport || "",
      orgId: toNumber(orgId),
      packagesType: form.packageType || "",
      paymentTerms: form.paymentTerms || "",
      pdiNo: form.pdiNo || "",
      scheduleNo: form.scheduleNo || "",
      stockPosting: form.stockPosting || "",
      timeOfIssue: toDateTimeOut(form.timeOfIssue),
      timeOfRemoval: toDateTimeOut(form.timeOfRemoval),
      totalAmount: grandTotal,
    };

    console.log("LC Invoice Payload:", payload);

    try {
      const response = await lcInvoiceAPI.createUpdateLCInvoice(payload);
      if (response?.status) {
        addToast(
          response?.paramObjectsMap?.message ||
            (isUpdate
              ? "LC Invoice updated successfully!"
              : "LC Invoice created successfully!"),
          "success",
        );
        onBack();
      } else {
        addToast(
          response?.errors?.[0]?.shortMessage ||
            response?.errors?.[0]?.longMessage ||
            response?.message ||
            "Failed to save LC Invoice.",
          "error",
        );
      }
    } catch (err) {
      console.error("Save LC Invoice Error:", err);
      if (err.response?.data) {
        addToast(
          err.response.data.message ||
            err.response.data.statusMessage ||
            err.response.data.error ||
            JSON.stringify(err.response.data),
          "error",
        );
      } else {
        addToast(err.message || "Failed to save LC Invoice.", "error");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const tabButtonClass = (key) =>
    `px-4 py-1.5 text-xs font-semibold rounded-t transition-colors ${
      activeTab === key
        ? "bg-blue-600 text-white"
        : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
    }`;

  const removeBtnClass = (disabled) =>
    `h-5 w-5 rounded text-white flex items-center justify-center transition-colors ${
      disabled
        ? "bg-gray-400 dark:bg-gray-600 cursor-not-allowed"
        : "bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-800"
    }`;

  const addBtnClass =
    "h-6 w-6 rounded-md bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-colors";
  const sectionTitle =
    "text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400";
  const cellInput = `${controlClasses} h-8 text-xs w-full min-w-[90px]`;
  const th = "p-1 text-left dark:text-gray-200";
  const readOnlyCell = "p-1 pt-2 dark:text-gray-300 text-right";
  const rowClass =
    "border-t border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors";

  return (
    <div className="p-2 max-w-7xl">
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <button
          onClick={onBack}
          className="p-1 rounded-md text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">
          {data
            ? "Edit LC Invoice - Tax Invoice"
            : "Add LC Invoice - Tax Invoice"}
        </h2>
      </div>

      {/* Card */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-3">
        {/* Form Fields */}
        <div className={fieldGrid}>
          <Field
            type="select"
            label="Plant ID"
            name="plantId"
            value={form.plantId}
            onChange={handleChange}
            error={fieldErrors.plantId}
            required
            options={plantOptions}
          />
          <Field
            label="LC Invoice No"
            name="docNo"
            value={loading ? "Generating..." : form.docNo || "Auto"}
            onChange={handleChange}
            disabled
          />
          <Field
            type="select"
            label="Belongs to"
            name="belongsTo"
            value={form.belongsTo}
            onChange={handleChange}
            options={BELONGS_TO_OPTIONS}
          />
          <Field
            type="date"
            label="Invoice Date"
            name="docDate"
            value={form.docDate}
            onChange={handleChange}
            disabled
          />

          <Field
            type="select"
            label="Department"
            name="department"
            value={form.department}
            onChange={handleChange}
            options={departmentOptions}
          />
          <Field
            type="select"
            label="Customer ID"
            name="customerId"
            value={form.customerId}
            onChange={handleChange}
            error={fieldErrors.customerId}
            required
            options={customerOptions.map(({ value, label }) => ({
              value,
              label,
            }))}
          />
          <Field
            label="Customer Name"
            name="customerName"
            value={form.customerName}
            onChange={handleChange}
            disabled
          />
          <Field
            type="select"
            label="Indent No."
            name="indentNo"
            value={form.indentNo}
            onChange={handleChange}
            options={indentOptions}
          />

          <Field
            type="select"
            label="Schedule No."
            name="scheduleNo"
            value={form.scheduleNo}
            onChange={handleChange}
            options={scheduleOptions}
          />
          <Field
            type="select"
            label="Location ID"
            name="locationId"
            value={form.locationId}
            onChange={handleChange}
            options={locationOptions}
          />
          <Field
            type="select"
            label="Stock Posting?"
            name="stockPosting"
            value={form.stockPosting}
            onChange={handleChange}
            options={STOCK_POSTING_OPTIONS}
          />
          <Field
            label="LC PO No."
            name="lcPoNo"
            value={form.lcPoNo}
            onChange={handleChange}
            placeholder="Enter LC PO No."
          />

          <Field
            label="PDI No"
            name="pdiNo"
            value={form.pdiNo}
            onChange={handleChange}
            placeholder="Enter PDI No"
          />
          <Field
            type="datetime-local"
            label="Time of Issue"
            name="timeOfIssue"
            value={form.timeOfIssue}
            onChange={handleChange}
          />
          <Field
            type="datetime-local"
            label="Time of Removal"
            name="timeOfRemoval"
            value={form.timeOfRemoval}
            onChange={handleChange}
          />
        </div>

        {/* Tabs */}
        <div className="flex items-center border-b border-gray-200 dark:border-gray-700 mt-4">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={tabButtonClass(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* LC Details */}
        {activeTab === "lcDetails" && (
          <div className="mt-2">
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitle}>LC Details</h3>
              <button
                type="button"
                onClick={handleAddLcRow}
                className={addBtnClass}
              >
                <Plus size={12} />
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-gray-200 dark:border-gray-700">
              <table className="w-full text-xs min-w-[1900px]">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      S.no
                    </th>
                    <th className={`${th} min-w-[130px]`}>
                      Outgoing Item Code *
                    </th>
                    <th className={`${th} min-w-[170px]`}>
                      Outgoing Item Description
                    </th>
                    <th className={`${th} min-w-[90px]`}>Tax Type</th>
                    <th className={`${th} min-w-[130px]`}>Tax Code</th>
                    <th className={`${th} min-w-[90px]`}>Tax (%)</th>
                    <th className={`${th} min-w-[90px]`}>Unit</th>
                    <th className={`${th} min-w-[100px]`}>Rate</th>
                    <th className={`${th} min-w-[100px]`}>Available Qty</th>
                    <th className={`${th} min-w-[100px]`}>Qty *</th>
                    <th className={`${th} min-w-[100px]`}>No. Of Pkg.</th>
                    <th className={`${th} min-w-[110px]`}>Pkg Type</th>
                    <th className={`${th} min-w-[100px]`}>Amount</th>
                    <th className={`${th} min-w-[80px]`}>SGSTRate</th>
                    <th className={`${th} min-w-[100px]`}>SGST Amount</th>
                    <th className={`${th} min-w-[80px]`}>CGST Rate</th>
                    <th className={`${th} min-w-[100px]`}>CGST Amount</th>
                    <th className={`${th} min-w-[80px]`}>IGST Rate</th>
                    <th className={`${th} min-w-[100px]`}>IGST Amount</th>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lcRows.map((row, index) => (
                    <tr key={row.id} className={rowClass}>
                      <td className="p-1 text-center font-medium dark:text-gray-300">
                        {index + 1}
                      </td>
                      <td className="p-1">
                        <select
                          value={row.itemCode}
                          onChange={(e) =>
                            handleLcRowChange(
                              index,
                              "itemCode",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[120px]`}
                        >
                          <option value="">Select</option>
                          {itemOptions.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.itemDescription}
                          className={`${controlClasses} h-8 text-xs w-full min-w-[160px]`}
                          disabled
                        />
                      </td>
                      <td className="p-1">
                        <select
                          value={row.taxType}
                          onChange={(e) =>
                            handleLcRowChange(index, "taxType", e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[90px]`}
                        >
                          <option value="">Select</option>
                          {TAX_TYPE_OPTIONS.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <select
                          value={row.taxCode}
                          onChange={(e) =>
                            handleLcRowChange(index, "taxCode", e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[120px]`}
                        >
                          <option value="">Select</option>
                          {taxOptions.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.taxPercent}
                          onChange={(e) =>
                            handleLcRowChange(
                              index,
                              "taxPercent",
                              e.target.value,
                            )
                          }
                          className={cellInput}
                          placeholder="0.00"
                          step="0.01"
                        />
                      </td>
                      <td className="p-1">
                        <select
                          value={row.unit}
                          onChange={(e) =>
                            handleLcRowChange(index, "unit", e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[80px]`}
                        >
                          <option value="">Select</option>
                          {unitOptions.map((u) => (
                            <option key={u.value} value={u.value}>
                              {u.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.rate}
                          onChange={(e) =>
                            handleLcRowChange(index, "rate", e.target.value)
                          }
                          className={cellInput}
                          placeholder="0.00"
                          step="0.01"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.availableQty}
                          onChange={(e) =>
                            handleLcRowChange(
                              index,
                              "availableQty",
                              e.target.value,
                            )
                          }
                          className={cellInput}
                          placeholder="0.00"
                          step="0.01"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.qty}
                          onChange={(e) =>
                            handleLcRowChange(index, "qty", e.target.value)
                          }
                          className={cellInput}
                          placeholder="0.00"
                          step="0.01"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.noOfPkg}
                          onChange={(e) =>
                            handleLcRowChange(index, "noOfPkg", e.target.value)
                          }
                          className={cellInput}
                          placeholder="0"
                        />
                      </td>
                      <td className="p-1">
                        <select
                          value={row.pkgType}
                          onChange={(e) =>
                            handleLcRowChange(index, "pkgType", e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[100px]`}
                        >
                          <option value="">Select</option>
                          {PKG_TYPE_OPTIONS.map((p) => (
                            <option key={p.value} value={p.value}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className={`${readOnlyCell} font-medium`}>
                        {row.amount}
                      </td>
                      <td className={readOnlyCell}>{row.sgstRate}</td>
                      <td className={readOnlyCell}>{row.sgstAmount}</td>
                      <td className={readOnlyCell}>{row.cgstRate}</td>
                      <td className={readOnlyCell}>{row.cgstAmount}</td>
                      <td className={readOnlyCell}>{row.igstRate}</td>
                      <td className={readOnlyCell}>{row.igstAmount}</td>
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveLcRow(index)}
                          disabled={lcRows.length <= 1}
                          className={removeBtnClass(lcRows.length <= 1)}
                        >
                          <Trash2 size={10} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Consumed RM Details */}
        {activeTab === "consumedRm" && (
          <div className="mt-2">
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitle}>Consumed RM Details</h3>
              <button
                type="button"
                onClick={handleAddRmRow}
                className={addBtnClass}
              >
                <Plus size={12} />
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-gray-200 dark:border-gray-700">
              <table className="w-full text-xs min-w-[800px]">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      S.No
                    </th>
                    <th className={`${th} min-w-[130px]`}>RM Item Code *</th>
                    <th className={`${th} min-w-[200px]`}>
                      RM Item Description
                    </th>
                    <th className={`${th} min-w-[90px]`}>Unit</th>
                    <th className={`${th} min-w-[110px]`}>Consumed Qty</th>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rmRows.map((row, index) => (
                    <tr key={row.id} className={rowClass}>
                      <td className="p-1 text-center font-medium dark:text-gray-300">
                        {index + 1}
                      </td>
                      <td className="p-1">
                        <select
                          value={row.itemCode}
                          onChange={(e) =>
                            handleRmRowChange(
                              index,
                              "itemCode",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[120px]`}
                        >
                          <option value="">Select</option>
                          {itemOptions.map((item) => (
                            <option key={item.value} value={item.value}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.itemDescription}
                          className={`${controlClasses} h-8 text-xs w-full min-w-[190px]`}
                          disabled
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.unitLabel || ""}
                          className={cellInput}
                          disabled
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.consumedQty}
                          onChange={(e) =>
                            handleRmRowChange(
                              index,
                              "consumedQty",
                              e.target.value,
                            )
                          }
                          className={cellInput}
                          placeholder="0.00"
                          step="0.01"
                        />
                      </td>
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRmRow(index)}
                          disabled={rmRows.length <= 1}
                          className={removeBtnClass(rmRows.length <= 1)}
                        >
                          <Trash2 size={10} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tax Details */}
        {activeTab === "taxDetails" && (
          <div className="mt-2">
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitle}>Tax Details</h3>
              <button
                type="button"
                onClick={handleAddTaxRow}
                className={addBtnClass}
              >
                <Plus size={12} />
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-gray-200 dark:border-gray-700">
              <table className="w-full text-xs min-w-[650px]">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      S.No
                    </th>
                    <th className={`${th} min-w-[220px]`}>Particulars</th>
                    <th className={`${th} min-w-[120px]`}>Amount</th>
                    <th className={`${th} min-w-[200px]`}>GL Account Name</th>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {taxRows.map((row, index) => (
                    <tr key={row.id} className={rowClass}>
                      <td className="p-1 text-center font-medium dark:text-gray-300">
                        {index + 1}
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.particulars}
                          onChange={(e) =>
                            handleTaxRowChange(
                              index,
                              "particulars",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[210px]`}
                          placeholder="Enter Particulars"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.amount}
                          onChange={(e) =>
                            handleTaxRowChange(index, "amount", e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[110px]`}
                          placeholder="0.00"
                          step="0.01"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.glAccountName}
                          onChange={(e) =>
                            handleTaxRowChange(
                              index,
                              "glAccountName",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[190px]`}
                          placeholder="Enter GL Account Name"
                        />
                      </td>
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveTaxRow(index)}
                          disabled={taxRows.length <= 1}
                          className={removeBtnClass(taxRows.length <= 1)}
                        >
                          <Trash2 size={10} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* LC Summary */}
        {activeTab === "lcSummary" && (
          <div className="mt-2 space-y-3">
            <div className={fieldGrid}>
              <Field
                label="Freight"
                name="fright"
                type="number"
                step="0.01"
                value={form.fright}
                onChange={handleChange}
                placeholder="0.00"
              />
              <Field
                label="Payment Terms"
                name="paymentTerms"
                value={form.paymentTerms}
                onChange={handleChange}
                placeholder="Enter Payment Terms"
              />
              <Field
                type="select"
                label="Mode Of Transport"
                name="modeOfTransport"
                value={form.modeOfTransport}
                onChange={handleChange}
                options={TRANSPORT_MODE_OPTIONS}
              />
              <Field
                label="Package Type"
                name="packageType"
                value={form.packageType}
                onChange={handleChange}
                placeholder="Enter Package Type"
              />
              <Field
                label="Total Amount"
                name="totalAmount"
                value={grandTotal.toFixed(2)}
                onChange={handleChange}
                disabled
              />
              <Field
                label="Amount In Words"
                name="amountInWords"
                value={amountToWords(grandTotal)}
                onChange={handleChange}
                disabled
                className="md:col-span-2"
              />
            </div>
          </div>
        )}

        {/* Buttons */}
        <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onBack}
            disabled={isSubmitting}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-xs border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            <X className="h-3 w-3" />
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={isSubmitting}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-xs text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            <Save className="h-3 w-3" />
            {isSubmitting ? "Saving..." : data ? "Update" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LCInvoiceForm;
