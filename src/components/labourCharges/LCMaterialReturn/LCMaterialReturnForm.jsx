import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Save, X, Plus, Trash2 } from "lucide-react";
import { useToast } from "../../Toast/ToastContext";
import lcMaterialReturnAPI from "../../../api/LabourCharges/lcMaterialReturnAPI";
import { branchAPI } from "../../../api/branchAPI";
import currencyAPI from "../../../api/currencyAPI";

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
  "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-3 items-start";


const BELONGS_TO_OPTIONS = [

  { value: "APPLINCES", label: "Appliances" },
  { value: "BOSCH", label: "Bosch" },
];

const INVOICE_TYPE_OPTIONS = [
  { value: "WITHOUT INVOICE", label: "Without Invoice" },
  { value: "WITH INVOICE", label: "With Invoice" },
];

const RETURN_TYPE_OPTIONS = [
  { value: "DEFECTIVE", label: "Defective" },
  { value: "EXCESS", label: "Excess" },
  { value: "LINE REJECTION", label: "Line Rejection" },
  { value: "WARRANTY", label: "Warranty" },
];

// Tax type carries its percentage, used for Amount With ED
const TAX_TYPE_OPTIONS = [
  { value: "GST", label: "GST", percent: 18 },
  { value: "ED", label: "Excise Duty", percent: 12.5 },
  { value: "EXEMPT", label: "Exempt", percent: 0 },
];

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

const emptyRow = () => ({
  id: Date.now() + Math.random(),
  itemCode: "",
  itemDescription: "",
  unit: "",
  unitLabel: "",
  qtySold: "",
  recdQty: "",
  rate: "",
  taxType: "",
});

const emptyTaxRow = () => ({
  id: Date.now() + Math.random(),
  particulars: "",
  amount: "",
});

// Derived row values.
// Rate In Selected Currency = Rate x Exchange Rate
// Amount = Recd. Qty x Rate
// Amount With ED only adds Excise Duty when the row tax type is ED
const calcRow = (row, exchangeRate) => {
  const qty = parseFloat(row.recdQty) || 0;
  const rate = parseFloat(row.rate) || 0;
  const rateSelected = rate * (exchangeRate > 0 ? exchangeRate : 0);
  const amount = qty * rate;
  const edPercent =
    row.taxType === "ED"
      ? TAX_TYPE_OPTIONS.find((t) => t.value === "ED")?.percent || 0
      : 0;
  return {
    rateInSelectedCurrency: rateSelected.toFixed(2),
    amountInSelectedCurrency: (qty * rateSelected).toFixed(2),
    amount: amount.toFixed(2),
    amountWithEd: (amount + (amount * edPercent) / 100).toFixed(2),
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

const TABS = [
  { key: "salesReturn", label: "1-SalesReturn" },
  { key: "taxDetails", label: "2-Tax Details" },
  { key: "summary", label: "3-Sales Return Summary" },
];

const LCMaterialReturnForm = ({ data, onBack }) => {
  const [orgId] = useState(Number(localStorage.getItem("orgId")) || 0);
  const [branchId] = useState(Number(localStorage.getItem("branchId")) || 0);
  const { addToast } = useToast();

  const financialYear = String(new Date().getFullYear());

  const [activeTab, setActiveTab] = useState("salesReturn");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const [plantOptions, setPlantOptions] = useState([]);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [itemOptions, setItemOptions] = useState([]);
  const [currencyOptions, setCurrencyOptions] = useState([]);
  const [locationOptions, setLocationOptions] = useState([]);

  // Placeholders — populated once the LC invoice / tax config APIs are wired
  const [invoiceOptions] = useState([]);
  const [taxCodeOptions] = useState([]);
  const [particularsOptions] = useState([]);

  const [recordId, setRecordId] = useState(data?.id ?? null);
  const [recordActive, setRecordActive] = useState(data?.active ?? true);
  const [recordCreatedBy, setRecordCreatedBy] = useState(data?.createdBy || "");

  const [form, setForm] = useState({
    plantId: data?.plantId || "",
    docNo: data?.docNo || "",
    belongsTo: data?.belongsTo || "CUSTOMER",
    date: data?.date || "",
    customerId: data?.customerId || "",
    customerName: data?.customerName || "",
    locationId: data?.locationId || "",
    refNo: data?.refNo || "",
    refDate: data?.refDate || "",
    invoiceType: data?.invoiceType || "WITHOUT INVOICE",
    invoiceNo: data?.invoiceNo || "",
    invoiceDate: data?.invoiceDate || "",
    returnType: data?.returnType || "SALES RETURN",
    taxCode: data?.taxCode || "",
    currency: data?.currency || "",
    exchangeRate: data?.exchangeRate || "1",
    narration: data?.narration || "",
  });

  const [rows, setRows] = useState([emptyRow()]);
  const [taxRows, setTaxRows] = useState([emptyTaxRow()]);

  const exchangeRate = parseFloat(form.exchangeRate) || 0;

  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const init = async () => {
      setLoading(true);
      try {
        const [customers, items, currencies, locations, branches] =
          await Promise.all([
            lcMaterialReturnAPI.getCustomers(branchId, orgId).catch((e) => {
              console.error("Failed to load customers:", e);
              return [];
            }),
            lcMaterialReturnAPI.getItems(branchId, orgId).catch((e) => {
              console.error("Failed to load items:", e);
              return [];
            }),
            currencyAPI.getCurrencies(orgId).catch((e) => {
              console.error("Failed to load currencies:", e);
              return [];
            }),
            lcMaterialReturnAPI.getLocations(branchId, orgId).catch((e) => {
              console.error("Failed to load locations:", e);
              return [];
            }),
            branchAPI.getBranchByOrgId(orgId).catch((e) => {
              console.error("Failed to load branches:", e);
              return [];
            }),
          ]);

        const plantOpts = (branches || []).map((b) => ({
          value: String(b.id),
          label: b.branchName || b.branchCode || String(b.id),
        }));

        const customerOpts = (customers || []).map((c) => ({
          value: String(c.id),
          label: c.customerCode
            ? `${c.customerCode} - ${c.customerName || ""}`
            : c.customerName || String(c.id),
          name: c.customerName || "",
        }));

        const itemOpts = (items || []).map((it) => ({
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
          rate: it.rate ?? it.sellingRate ?? "",
        }));

        const currencyOpts = (currencies || []).map((c) => {
          const primary =
            c.currency ||
            c.mainCurrency ||
            c.currencyName ||
            c.currencyCode ||
            "";
          const name = [
            c.currency,
            c.mainCurrency,
            c.currencyName,
            c.currencyCode,
          ]
            .filter(Boolean)
            .join(" ");
          return {
            value: String(c.id),
            label: primary || `Currency ${c.id}`,
            name,
          };
        });

        const locationOpts = (locations || []).map((l) => ({
          value: String(l.id),
          label: l.locationName || l.locationId || String(l.id),
        }));

        setPlantOptions(plantOpts);
        setCustomerOptions(customerOpts);
        setItemOptions(itemOpts);
        setCurrencyOptions(currencyOpts);
        setLocationOptions(locationOpts);

        if (data?.id) {
          const record = await lcMaterialReturnAPI.getLCMaterialReturnById(
            data.id,
          );
          if (!record) return;

          const cust = record.customer || {};
          const curr = record.currency || {};
          const loc = record.location || {};

          if (cust.id != null) {
            setCustomerOptions((prev) =>
              mergeOptions(prev, [
                {
                  value: String(cust.id),
                  label: cust.customerName || String(cust.id),
                  name: cust.customerName || "",
                },
              ]),
            );
          }
          if (curr.id != null) {
            const currName =
              curr.currency ||
              curr.mainCurrency ||
              curr.currencyName ||
              curr.currencyCode ||
              "";
            setCurrencyOptions((prev) =>
              mergeOptions(prev, [
                {
                  value: String(curr.id),
                  label: currName || String(curr.id),
                  name: currName,
                },
              ]),
            );
          }
          if (loc.id != null) {
            setLocationOptions((prev) =>
              mergeOptions(prev, [
                {
                  value: String(loc.id),
                  label: loc.locationName || String(loc.id),
                },
              ]),
            );
          }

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

          setForm({
            plantId:
              record.branch?.id != null ? String(record.branch.id) : "",
            docNo: record.docId || "",
            belongsTo: record.belongsTo || "",
            date: record.docDate || "",
            customerId: cust.id != null ? String(cust.id) : "",
            customerName: cust.customerName || "",
            locationId: loc.id != null ? String(loc.id) : "",
            refNo: record.refNo || "",
            refDate: record.refDate || "",
            invoiceType: record.invoiceType || "",
            invoiceNo: record.invoiceNo || "",
            invoiceDate: record.invoiceDate || "",
            returnType: record.returnType || "",
            taxCode: "",
            currency: curr.id != null ? String(curr.id) : "",
            exchangeRate:
              record.exchangeRate != null ? String(record.exchangeRate) : "1",
            narration: record.narration || "",
          });

          const details =
            record.lcmaterialReturnDetailsResponseDTO ||
            record.lcMaterialReturnDetailsResponseDTO ||
            [];

          const detailItemOpts = details
            .filter((d) => d.item?.id != null)
            .map((d) => ({
              value: String(d.item.id),
              label: d.item.itemCode
                ? `${d.item.itemCode} - ${d.item.itemDescription || ""}`
                : d.item.itemDescription || String(d.item.id),
              description: d.item.itemDescription || "",
              unitId: d.unit?.id != null ? String(d.unit.id) : "",
              unitLabel: d.unit?.unitId || "",
              rate: d.rate ?? "",
            }));
          setItemOptions((prev) => mergeOptions(prev, detailItemOpts));

          setRows(
            details.length > 0
              ? details.map((d, i) => ({
                  id: d.id ?? Date.now() + i,
                  detailId: d.id ?? null,
                  itemCode: d.item?.id != null ? String(d.item.id) : "",
                  itemDescription: d.item?.itemDescription || "",
                  unit: d.unit?.id != null ? String(d.unit.id) : "",
                  unitLabel: d.unit?.unitId || "",
                  qtySold: d.qtySold ?? "",
                  recdQty: d.recdQty ?? "",
                  rate: d.rate ?? "",
                  taxType: d.taxType || "",
                }))
              : [emptyRow()],
          );

          const taxes =
            record.lcMaterialReturnTaxDetailsResponseDTO ||
            record.lcmaterialReturnTaxDetailsResponseDTO ||
            [];
          setTaxRows(
            taxes.length > 0
              ? taxes.map((t, i) => ({
                  id: Date.now() + i,
                  particulars: t.particulars || "",
                  amount: t.amount ?? "",
                }))
              : [emptyTaxRow()],
          );

          setRecordId(record.id ?? data.id);
          setRecordActive(record.active ?? true);
          setRecordCreatedBy(record.createdBy || "");
        } else {
          const docId = await lcMaterialReturnAPI.getLCMaterialReturnDocId(
            financialYear,
            orgId,
          );

          const inr =
            currencyOpts.find((c) => /INR|RUPEE/i.test(c.name)) ||
            currencyOpts[0];

          const today = new Date().toISOString().slice(0, 10);
          setForm((prev) => ({
            ...prev,
            docNo: docId || prev.docNo,
            currency: prev.currency || inr?.value || "",
            plantId: prev.plantId || String(branchId) || "",
            date: prev.date || today,
            invoiceDate: prev.invoiceDate || today,
          }));
        }
      } catch (error) {
        console.error("Failed to initialize LC Material Return form:", error);
        addToast("Failed to load LC Material Return data", "error");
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

      if (name === "currency") {
        const curr = currencyOptions.find(
          (c) => String(c.value) === String(value),
        );
        if (/INR|RUPEE/i.test(curr?.name || "")) {
          next.exchangeRate = "1";
        }
      }

      return next;
    });
  };

  const handleRowChange = (index, field, value) => {
    const updatedRows = [...rows];
    let row = { ...updatedRows[index], [field]: value };

    // Item selection fills description, unit and (when available) rate
    if (field === "itemCode") {
      const item = itemOptions.find(
        (i) => String(i.value) === String(value),
      );
      row = {
        ...row,
        itemDescription: item?.description || "",
        unit: item?.unitId != null ? String(item.unitId) : "",
        unitLabel: item?.unitLabel || "",
      };
      if (item?.rate !== undefined && item.rate !== "") {
        row.rate = item.rate;
      }
    }

    updatedRows[index] = row;
    setRows(updatedRows);
  };

  const handleAddRow = () => setRows([...rows, emptyRow()]);
  const handleRemoveRow = (index) => {
    if (rows.length > 1) setRows(rows.filter((_, i) => i !== index));
  };

  const getAvailableItems = (currentIndex) => {
    const selectedItems = rows
      .filter((_, i) => i !== currentIndex)
      .map((r) => String(r.itemCode));
    return itemOptions.filter(
      (item) => !selectedItems.includes(String(item.value)),
    );
  };

  const handleTaxRowChange = (index, field, value) => {
    const updatedRows = [...taxRows];
    updatedRows[index] = { ...updatedRows[index], [field]: value };
    setTaxRows(updatedRows);
  };

  const handleAddTaxRow = () => setTaxRows([...taxRows, emptyTaxRow()]);
  const handleRemoveTaxRow = (index) => {
    if (taxRows.length > 1) setTaxRows(taxRows.filter((_, i) => i !== index));
  };

  // Derived values for display and totals
  const derivedRows = rows.map((row) => calcRow(row, exchangeRate));
  const itemsTotal = derivedRows.reduce(
    (s, d) => s + (parseFloat(d.amount) || 0),
    0,
  );
  const otherTaxTotal = taxRows.reduce(
    (s, r) => s + (parseFloat(r.amount) || 0),
    0,
  );
  const netAmount = itemsTotal + otherTaxTotal;

  const isBaseCurrency = /INR|RUPEE/i.test(
    currencyOptions.find((c) => String(c.value) === String(form.currency))
      ?.name || "",
  );

  const validate = () => {
    const errors = {};
    if (!form.plantId) errors.plantId = "Plant ID is required";
    if (!form.date) errors.date = "Date is required";
    if (!form.customerId) errors.customerId = "Customer ID is required";
    if (!form.locationId) errors.locationId = "Location ID is required";
    if (!form.invoiceType) errors.invoiceType = "Invoice Type is required";
    if (!form.invoiceNo) errors.invoiceNo = "Invoice No is required";
    if (!form.returnType) errors.returnType = "Return Type is required";
    // if (!form.taxCode) errors.taxCode = "Tax Code is required";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      addToast("Please fill all mandatory fields", "error");
      return false;
    }

    if (!rows.some((row) => row.itemCode)) {
      addToast("Add at least one Sales Return detail record", "error");
      return false;
    }

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      if (!row.itemCode) continue;
      const recd = parseFloat(row.recdQty);
      if (!recd || recd <= 0) {
        addToast(
          `Row ${i + 1}: Recd. Qty must be greater than zero`,
          "error",
        );
        return false;
      }
      if (row.qtySold !== "" && row.qtySold != null) {
        const sold = parseFloat(row.qtySold);
        if (!Number.isNaN(sold) && recd > sold) {
          addToast(
            `Row ${i + 1}: Recd. Qty cannot exceed Qty Sold`,
            "error",
          );
          return false;
        }
      }
    }

    if (!isBaseCurrency && !(exchangeRate > 0)) {
      addToast("Exchange Rate must be greater than zero", "error");
      return false;
    }

    if (netAmount <= 0) {
      addToast("Net Amount must be greater than zero", "error");
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setIsSubmitting(true);

    const isUpdate = Boolean(recordId);

    const payload = {
      ...(isUpdate ? { id: recordId } : {}),
      active: recordActive,
      belongsTo: form.belongsTo || "CUSTOMER",
      branch: Number(form.plantId) || Number(branchId),
      cancelRemarks: "",
      createdBy: recordCreatedBy || localStorage.getItem("usersId") || "",
      currency: Number(form.currency) || 0,
      exchangeRate: Number(form.exchangeRate) || 1,
      financialYear,
      inWords: amountToWords(netAmount),
      invoiceDate: form.invoiceDate || form.date || "",
      invoiceNo: form.invoiceNo || "",
      invoiceType: form.invoiceType || "",
      customer: Number(form.customerId) || 0,
      lcMaterialReturnDetailsDTO: rows
        .map((row, i) => ({ row, i }))
        .filter(({ row }) => row.itemCode)
        .map(({ row, i }) => {
          const d = derivedRows[i];
          return {
            amount: Number(d.amount) || 0,
            amountInSelectedCurrency:
              Number(d.amountInSelectedCurrency) || 0,
            amountWithED: Number(d.amountWithEd) || 0,
            item: Number(row.itemCode) || 0,
            qtySold: Number(row.qtySold) || Number(row.recdQty) || 0,
            rate: Number(row.rate) || 0,
            rateInSelectedCurrency:
              Number(d.rateInSelectedCurrency) || 0,
            recdQty: Number(row.recdQty) || 0,
            taxType: row.taxType || "",
            unit: Number(row.unit) || 0,
          };
        }),
      lcMaterialReturnTaxDetailsDTO: taxRows
        .filter((t) => t.particulars || t.amount)
        .map((t) => ({
          amount: Number(t.amount) || 0,
          particulars: t.particulars || "",
        })),
      location: Number(form.locationId) || 0,
      narration: form.narration || "",
      netAmount: Number(netAmount.toFixed(2)),
      orgId: Number(orgId),
      refDate: form.refDate || "",
      refNo: form.refNo || "",
      returnType: form.returnType || "",
    };

    console.log("LC Material Return Payload:", payload);

    try {
      const response =
        await lcMaterialReturnAPI.createUpdateLCMaterialReturn(payload);

      if (response?.status) {
        addToast(
          response?.paramObjectsMap?.message ||
            (isUpdate
              ? "LC Material Return updated successfully!"
              : "LC Material Return created successfully!"),
          "success",
        );
        onBack();
      } else {
        addToast(
          response?.errors?.[0]?.shortMessage ||
            response?.errors?.[0]?.longMessage ||
            response?.message ||
            "Failed to save LC Material Return.",
          "error",
        );
      }
    } catch (err) {
      console.error("Save LC Material Return Error:", err);
      if (err.response?.data) {
        addToast(
          err.response.data.message ||
            err.response.data.statusMessage ||
            err.response.data.error ||
            JSON.stringify(err.response.data),
          "error",
        );
      } else {
        addToast(err.message || "Failed to save LC Material Return.", "error");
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
          {data ? "Edit LC Material Return" : "Add LC Material Return"}
        </h2>
      </div>

      {/* Card */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 space-y-4">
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
            label="Doc. No"
            name="docNo"
            value={loading ? "Generating..." : form.docNo || "Auto"}
            onChange={handleChange}
            required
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
            label="Date"
            name="date"
            value={form.date}
            onChange={handleChange}
            error={fieldErrors.date}
            required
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
            required
            disabled
          />
          <Field
            type="select"
            label="Location ID"
            name="locationId"
            value={form.locationId}
            onChange={handleChange}
            error={fieldErrors.locationId}
            required
            options={locationOptions}
          />

          <Field
            label="Ref. No."
            name="refNo"
            value={form.refNo}
            onChange={handleChange}
            placeholder="Enter Ref. No."
          />
          <Field
            type="date"
            label="Ref. Date"
            name="refDate"
            value={form.refDate}
            onChange={handleChange}
          />

          <Field
            type="select"
            label="Invoice Type"
            name="invoiceType"
            value={form.invoiceType}
            onChange={handleChange}
            error={fieldErrors.invoiceType}
            required
            options={INVOICE_TYPE_OPTIONS}
          />
          {invoiceOptions.length > 0 ? (
            <Field
              type="select"
              label="Invoice No"
              name="invoiceNo"
              value={form.invoiceNo}
              onChange={handleChange}
              error={fieldErrors.invoiceNo}
              required
              options={invoiceOptions}
            />
          ) : (
            <Field
              label="Invoice No"
              name="invoiceNo"
              value={form.invoiceNo}
              onChange={handleChange}
              error={fieldErrors.invoiceNo}
              required
              placeholder="Enter Invoice No"
            />
          )}
          <Field
            type="date"
            label="Invoice Date"
            name="invoiceDate"
            value={form.invoiceDate}
            onChange={handleChange}
            disabled
          />

          <Field
            type="select"
            label="Return Type"
            name="returnType"
            value={form.returnType}
            onChange={handleChange}
            error={fieldErrors.returnType}
            required
            options={RETURN_TYPE_OPTIONS}
          />
          {taxCodeOptions.length > 0 ? (
            <Field
              type="select"
              label="Tax Code"
              name="taxCode"
              value={form.taxCode}
              onChange={handleChange}
              error={fieldErrors.taxCode}
              options={taxCodeOptions}
            />
          ) : (
            <Field
              label="Tax Code"
              name="taxCode"
              value={form.taxCode}
              onChange={handleChange}
              error={fieldErrors.taxCode}
              // required
              placeholder="Enter Tax Code"
            />
          )}
          <Field
            type="select"
            label="Currency"
            name="currency"
            value={form.currency}
            onChange={handleChange}
            options={currencyOptions.map(({ value, label }) => ({
              value,
              label,
            }))}
          />
          <Field
            label="Exchange Rate"
            name="exchangeRate"
            type="number"
            step="0.01"
            value={form.exchangeRate}
            onChange={handleChange}
            placeholder="Enter Exchange Rate"
          />
        </div>

        {/* Tabs */}
        <div className="flex items-center border-b border-gray-200 dark:border-gray-700 mt-5">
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

        {/* 1 - Sales Return */}
        {activeTab === "salesReturn" && (
          <div className="mt-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitle}>Sales Return</h3>
              <button
                type="button"
                onClick={handleAddRow}
                className={addBtnClass}
              >
                <Plus size={12} />
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-gray-200 dark:border-gray-700">
              <table className="w-full text-xs min-w-[1500px]">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      S.no
                    </th>
                    <th className={`${th} min-w-[130px]`}>Item Code *</th>
                    <th className={`${th} min-w-[200px]`}>Item Description</th>
                    <th className={`${th} min-w-[80px]`}>Unit</th>
                    <th className={`${th} min-w-[100px]`}>Qty Sold</th>
                    <th className={`${th} min-w-[100px]`}>Recd. Qty *</th>
                    <th className={`${th} min-w-[100px]`}>Rate *</th>
                    <th className={`${th} min-w-[130px]`}>
                      Rate In Selected Currency
                    </th>
                    <th className={`${th} min-w-[140px]`}>
                      Amount In Selected Currency
                    </th>
                    <th className={`${th} min-w-[120px]`}>Tax Type</th>
                    <th className={`${th} min-w-[100px]`}>Amount</th>
                    <th className={`${th} min-w-[110px]`}>Amount With ED</th>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.id} className={rowClass}>
                      <td className="p-1 text-center font-medium dark:text-gray-300">
                        {index + 1}
                      </td>
                      <td className="p-1">
                        <select
                          value={row.itemCode}
                          onChange={(e) =>
                            handleRowChange(index, "itemCode", e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[120px]`}
                        >
                          <option value="">Select</option>
                          {getAvailableItems(index).map((item) => (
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
                          className={`${controlClasses} h-8 text-xs w-full min-w-[70px]`}
                          disabled
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.qtySold || row.recdQty || ""}
                          className={cellInput}
                          placeholder="0.00"
                          step="0.01"
                          disabled
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.recdQty}
                          onChange={(e) =>
                            handleRowChange(index, "recdQty", e.target.value)
                          }
                          className={cellInput}
                          placeholder="0.00"
                          step="0.01"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.rate}
                          onChange={(e) =>
                            handleRowChange(index, "rate", e.target.value)
                          }
                          className={cellInput}
                          placeholder="0.00"
                          step="0.01"
                        />
                      </td>
                      <td className={readOnlyCell}>
                        {derivedRows[index].rateInSelectedCurrency}
                      </td>
                      <td className={readOnlyCell}>
                        {derivedRows[index].amountInSelectedCurrency}
                      </td>
                      <td className="p-1">
                        <select
                          value={row.taxType}
                          onChange={(e) =>
                            handleRowChange(index, "taxType", e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[110px]`}
                        >
                          <option value="">Select</option>
                          {TAX_TYPE_OPTIONS.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className={readOnlyCell}>
                        {derivedRows[index].amount}
                      </td>
                      <td className={`${readOnlyCell} font-medium`}>
                        {derivedRows[index].amountWithEd}
                      </td>
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(index)}
                          disabled={rows.length <= 1}
                          className={removeBtnClass(rows.length <= 1)}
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

        {/* 2 - Tax Details */}
        {activeTab === "taxDetails" && (
          <div className="mt-3">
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
              <table className="w-full text-xs min-w-[500px]">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      S.No
                    </th>
                    <th className={`${th} min-w-[200px]`}>Particulars</th>
                    <th className={`${th} min-w-[140px]`}>Amount</th>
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
                        {particularsOptions.length > 0 ? (
                          <select
                            value={row.particulars}
                            onChange={(e) =>
                              handleTaxRowChange(
                                index,
                                "particulars",
                                e.target.value,
                              )
                            }
                            className={`${controlClasses} h-8 text-xs w-full min-w-[190px]`}
                          >
                            <option value="">Select</option>
                            {particularsOptions.map(({ value, label }) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ))}
                          </select>
                        ) : (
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
                            className={`${controlClasses} h-8 text-xs w-full min-w-[190px]`}
                            placeholder="e.g. CGST 9%"
                          />
                        )}
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.amount}
                          onChange={(e) =>
                            handleTaxRowChange(index, "amount", e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[120px]`}
                          placeholder="0.00"
                          step="0.01"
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

        {/* 3 - Sales Return Summary */}
        {activeTab === "summary" && (
          <div className="mt-3 space-y-3">
            <div className={fieldGrid}>
              <Field
                label="Net Amount"
                name="netAmount"
                value={netAmount.toFixed(2)}
                onChange={handleChange}
                disabled
              />
              <div className="w-full md:col-span-2">
                <label className={labelClasses}>In Words</label>
                <textarea
                  rows={2}
                  value={amountToWords(netAmount)}
                  disabled
                  className={`${controlClasses} h-auto py-1 resize-none`}
                />
              </div>
              <div className="w-full">
                <label className={labelClasses}>Narration</label>
                <textarea
                  rows={2}
                  name="narration"
                  value={form.narration}
                  onChange={handleChange}
                  placeholder="Enter Narration"
                  className={`${controlClasses} h-auto py-1 resize-none`}
                />
              </div>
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

export default LCMaterialReturnForm;
