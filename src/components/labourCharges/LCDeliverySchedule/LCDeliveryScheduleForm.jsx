import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Save, X, Plus, Trash2 } from "lucide-react";
import { useToast } from "../../Toast/ToastContext";
import lcDeliveryScheduleAPI from "../../../api/LabourCharges/lcDeliveryScheduleAPI";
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

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTH_OPTIONS = MONTH_NAMES.map((m) => ({ value: m, label: m }));

const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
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

const emptyScheduleRow = () => ({
  id: Date.now() + Math.random(),
  lcPoNo: "",
  itemCode: "",
  itemDescription: "",
  unit: "",
  unitLabel: "",
  poQty: "",
  pendingQty: "",
  plannedQty: "",
});

const emptyBomRow = () => ({
  id: Date.now() + Math.random(),
  itemCode: "",
  itemDescription: "",
  unitLabel: "",
});

const emptyDeliveryRow = () => ({
  id: Date.now() + Math.random(),
  dayNo: "",
  deliveryDate: "",
  weekNo: "",
  day: "",
  deliveryQty: "",
});

// Derive Day No. (day of month), Week No. (week of month) and Day (weekday name)
const deriveFromDate = (dateStr) => {
  if (!dateStr) return { dayNo: "", weekNo: "", day: "" };
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return {
    dayNo: String(d),
    weekNo: String(Math.ceil(d / 7)),
    day: DAY_NAMES[date.getDay()],
  };
};

// API stores "MM-YYYY", the month input needs "YYYY-MM"
const toMonthInput = (mmYYYY) => {
  if (!mmYYYY) return "";
  const match = /^(\d{1,2})-(\d{4})$/.exec(mmYYYY);
  return match ? `${match[2]}-${match[1].padStart(2, "0")}` : mmYYYY;
};

const fromMonthInput = (yyyyMM) => {
  if (!yyyyMM) return "";
  const [y, m] = yyyyMM.split("-");
  return m && y ? `${m}-${y}` : yyyyMM;
};

const TABS = [
  { key: "scheduleDetails", label: "1.1-Schedule Details" },
  { key: "bomDetails", label: "1.2-Bom Details" },
  { key: "lcSummary", label: "1.3-LC Summary" },
];

const LCDeliveryScheduleForm = ({ data, onBack }) => {
  const [orgId] = useState(Number(localStorage.getItem("orgId")) || 0);
  const [branchId] = useState(Number(localStorage.getItem("branchId")) || 0);
  const { addToast } = useToast();

  const financialYear = String(new Date().getFullYear());

  const [activeTab, setActiveTab] = useState("scheduleDetails");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const [plantOptions, setPlantOptions] = useState([]);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [itemOptions, setItemOptions] = useState([]);
  const [unitOptions, setUnitOptions] = useState([]);

  const [recordId, setRecordId] = useState(data?.id ?? null);
  const [recordActive, setRecordActive] = useState(data?.active ?? true);
  const [recordCreatedBy, setRecordCreatedBy] = useState(data?.createdBy || "");

  const [form, setForm] = useState({
    plantId: data?.plantId || "",
    docNo: data?.docNo || "",
    monthOfSchedule: data?.monthOfSchedule || "",
    docDate: data?.docDate || "",
    customerId: data?.customerId || "",
    monthYear: toMonthInput(data?.monthYear || ""),
    customerName: data?.customerName || "",
    remarks: data?.remarks || "",
  });

  const [scheduleRows, setScheduleRows] = useState([emptyScheduleRow()]);
  const [bomRows, setBomRows] = useState([emptyBomRow()]);
  const [deliveryRows, setDeliveryRows] = useState([emptyDeliveryRow()]);

  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const init = async () => {
      setLoading(true);
      try {
        const [customers, items, branches, units] = await Promise.all([
          lcDeliveryScheduleAPI.getCustomers(branchId, orgId).catch((e) => {
            console.error("Failed to load customers:", e);
            return [];
          }),
          lcDeliveryScheduleAPI.getItems(branchId, orgId).catch((e) => {
            console.error("Failed to load items:", e);
            return [];
          }),
          branchAPI.getBranchByOrgId(orgId).catch((e) => {
            console.error("Failed to load branches:", e);
            return [];
          }),
          lcDeliveryScheduleAPI.getUnits(orgId).catch((e) => {
            console.error("Failed to load units:", e);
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
        }));

        const unitOpts = (units || []).map((u) => ({
          value: String(u.id),
          label:
            u.unitName ||
            u.unitDescription ||
            u.unitId ||
            u.primaryUnit ||
            String(u.id),
        }));

        setPlantOptions(plantOpts);
        setCustomerOptions(customerOpts);
        setItemOptions(itemOpts);
        setUnitOptions(unitOpts);

        if (data?.id) {
          const record = await lcDeliveryScheduleAPI.getLCDeliveryScheduleById(
            data.id,
          );
          if (!record) return;

          const cust = record.customerId || {};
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
            monthOfSchedule: record.monthOfSchedule || "",
            docDate: record.docDate || "",
            customerId: cust.id != null ? String(cust.id) : "",
            monthYear: toMonthInput(record.monthYear || ""),
            customerName: cust.customerName || "",
            remarks: record.remarks || "",
          });

          const details = record.lcDeliveryScheduleDetailsResponseDTO || [];

          const detailItemOpts = details
            .filter((d) => d.item?.id != null)
            .map((d) => ({
              value: String(d.item.id),
              label: d.item.itemCode
                ? `${d.item.itemCode} - ${d.item.itemDescription || ""}`
                : d.item.itemDescription || String(d.item.id),
              description: d.item.itemDescription || "",
              unitId: "",
              unitLabel: d.item.unit || "",
            }));
          if (detailItemOpts.length > 0) {
            setItemOptions((prev) => mergeOptions(prev, detailItemOpts));
          }

          const detailUnitOpts = details
            .filter((d) => d.unit?.id != null)
            .map((d) => ({
              value: String(d.unit.id),
              label: d.unit.unitId || String(d.unit.id),
            }));
          if (detailUnitOpts.length > 0) {
            setUnitOptions((prev) => mergeOptions(prev, detailUnitOpts));
          }

          setScheduleRows(
            details.length > 0
              ? details.map((d, i) => ({
                  id: d.id ?? Date.now() + i,
                  lcPoNo: d.lcPONO || "",
                  itemCode: d.item?.id != null ? String(d.item.id) : "",
                  itemDescription: d.item?.itemDescription || "",
                  unit: d.unit?.id != null ? String(d.unit.id) : "",
                  unitLabel: d.unit?.unitId || d.item?.unit || "",
                  poQty: d.poQty ?? "",
                  pendingQty: d.pendingQty ?? "",
                  plannedQty: d.plannedQty ?? "",
                }))
              : [emptyScheduleRow()],
          );

          const bom = record.lcDeliveryScheduleBOMResponseDTO || [];
          const bomItemOpts = bom
            .filter((b) => b.item?.id != null)
            .map((b) => ({
              value: String(b.item.id),
              label: b.item.itemCode
                ? `${b.item.itemCode} - ${b.item.itemDescription || ""}`
                : b.item.itemDescription || String(b.item.id),
              description: b.item.itemDescription || "",
              unitId: "",
              unitLabel: b.item.unit || "",
            }));
          if (bomItemOpts.length > 0) {
            setItemOptions((prev) => mergeOptions(prev, bomItemOpts));
          }

          setBomRows(
            bom.length > 0
              ? bom.map((b, i) => ({
                  id: b.id ?? Date.now() + i,
                  itemCode: b.item?.id != null ? String(b.item.id) : "",
                  itemDescription: b.item?.itemDescription || "",
                  unitLabel: b.item?.unit || "",
                }))
              : [emptyBomRow()],
          );

          const planned = details.flatMap(
            (d) => d.lcdeliverySchPlannedQtyResponseDTO || [],
          );
          setDeliveryRows(
            planned.length > 0
              ? planned.map((p, i) => ({
                  id: p.id ?? Date.now() + i,
                  dayNo: p.dayNo ?? "",
                  deliveryDate: p.deliveryDate ?? "",
                  weekNo: p.weekNo ?? "",
                  day: p.day ?? "",
                  deliveryQty: p.deliveryQty ?? "",
                }))
              : [emptyDeliveryRow()],
          );

          setRecordId(record.id ?? data.id);
          setRecordActive(record.active ?? true);
          setRecordCreatedBy(record.createdBy || "");
        } else {
          const docId = await lcDeliveryScheduleAPI.getLCDeliveryScheduleDocId(
            financialYear,
            orgId,
          );

          const today = new Date().toISOString().slice(0, 10);
          setForm((prev) => ({
            ...prev,
            docNo: docId || prev.docNo,
            plantId: prev.plantId || String(branchId) || "",
            docDate: prev.docDate || today,
          }));
        }
      } catch (error) {
        console.error("Failed to initialize LC Delivery Schedule form:", error);
        addToast("Failed to load LC Delivery Schedule data", "error");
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

      if (name === "monthYear" && value) {
        const monthIndex = parseInt(value.split("-")[1], 10) - 1;
        if (MONTH_NAMES[monthIndex]) {
          next.monthOfSchedule = MONTH_NAMES[monthIndex];
        }
      }

      return next;
    });
  };

  // Schedule rows
  const handleScheduleRowChange = (index, field, value) => {
    const updatedRows = [...scheduleRows];
    let row = { ...updatedRows[index], [field]: value };

    if (field === "itemCode") {
      const item = itemOptions.find((i) => String(i.value) === String(value));
      row = {
        ...row,
        itemDescription: item?.description || "",
        unit: item?.unitId || row.unit || "",
        unitLabel: item?.unitLabel || row.unitLabel || "",
      };
    }

    if (field === "unit") {
      const unit = unitOptions.find((u) => String(u.value) === String(value));
      row.unitLabel = unit?.label || "";
    }

    updatedRows[index] = row;
    setScheduleRows(updatedRows);
  };

  const handleAddScheduleRow = () =>
    setScheduleRows([...scheduleRows, emptyScheduleRow()]);
  const handleRemoveScheduleRow = (index) => {
    if (scheduleRows.length > 1)
      setScheduleRows(scheduleRows.filter((_, i) => i !== index));
  };

  // Bom rows
  const handleBomRowChange = (index, field, value) => {
    const updatedRows = [...bomRows];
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
    setBomRows(updatedRows);
  };

  const handleAddBomRow = () => setBomRows([...bomRows, emptyBomRow()]);
  const handleRemoveBomRow = (index) => {
    if (bomRows.length > 1) setBomRows(bomRows.filter((_, i) => i !== index));
  };

  const getAvailableBomItems = (currentIndex) => {
    const selected = bomRows
      .filter((_, i) => i !== currentIndex)
      .map((r) => String(r.itemCode));
    return itemOptions.filter(
      (item) => !selected.includes(String(item.value)),
    );
  };

  // Delivery rows
  const handleDeliveryRowChange = (index, field, value) => {
    const updatedRows = [...deliveryRows];
    let row = { ...updatedRows[index], [field]: value };

    if (field === "deliveryDate") {
      row = { ...row, ...deriveFromDate(value) };
    }

    updatedRows[index] = row;
    setDeliveryRows(updatedRows);
  };

  const handleAddDeliveryRow = () =>
    setDeliveryRows([...deliveryRows, emptyDeliveryRow()]);
  const handleRemoveDeliveryRow = (index) => {
    if (deliveryRows.length > 1)
      setDeliveryRows(deliveryRows.filter((_, i) => i !== index));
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
    if (!scheduleRows.some((row) => row.itemCode)) {
      addToast("Add at least one item in Schedule Details", "error");
      return false;
    }
    return true;
  };

  // Totals
  const totalPlannedQty = scheduleRows.reduce(
    (s, r) => s + (parseFloat(r.plannedQty) || 0),
    0,
  );
  const totalDeliveryQty = deliveryRows.reduce(
    (s, r) => s + (parseFloat(r.deliveryQty) || 0),
    0,
  );

  const handleSave = async () => {
    if (!validate()) return;
    setIsSubmitting(true);

    const isUpdate = Boolean(recordId);

    const plannedRows = deliveryRows
      .filter((d) => d.deliveryQty !== "" && d.deliveryQty != null)
      .map((d) => ({
        dayNo: d.dayNo || "",
        deliveryDate: d.deliveryDate || "",
        weekNo: d.weekNo || "",
        day: d.day || "",
        deliveryQty: Number(d.deliveryQty) || 0,
      }));

    const details = scheduleRows
      .filter((row) => row.itemCode)
      .map((row, index) => ({
        item: Number(row.itemCode) || 0,
        lcDeliverySchPlannedQtyDetailsDTO: index === 0 ? plannedRows : [],
        lcPONO: row.lcPoNo || "",
        pendingQty: Number(row.pendingQty) || 0,
        plannedQty: Number(row.plannedQty) || 0,
        poQty: Number(row.poQty) || 0,
        unit: Number(row.unit) || 0,
      }));

    const payload = {
      ...(isUpdate ? { id: recordId } : {}),
      active: recordActive,
      branch: Number(form.plantId) || Number(branchId),
      cancel: false,
      createdBy: recordCreatedBy || localStorage.getItem("usersId") || "",
      customerId: Number(form.customerId) || 0,
      financialYear,
      lcDeliveryScheduleBOMDetailsDTO: bomRows
        .filter((row) => row.itemCode)
        .map((row) => ({ item: Number(row.itemCode) || 0 })),
      lcDeliveryScheduleDetailsDTO: details,
      monthOfSchedule: form.monthOfSchedule || "",
      monthYear: fromMonthInput(form.monthYear),
      orgId: Number(orgId),
      remarks: form.remarks || "",
    };

    console.log("LC Delivery Schedule Payload:", payload);

    try {
      const response =
        await lcDeliveryScheduleAPI.createUpdateLCDeliverySchedule(payload);

      if (response?.status) {
        addToast(
          response?.paramObjectsMap?.message ||
            (isUpdate
              ? "LC Delivery Schedule updated successfully!"
              : "LC Delivery Schedule created successfully!"),
          "success",
        );
        onBack();
      } else {
        addToast(
          response?.errors?.[0]?.shortMessage ||
            response?.errors?.[0]?.longMessage ||
            response?.message ||
            "Failed to save LC Delivery Schedule.",
          "error",
        );
      }
    } catch (err) {
      console.error("Save LC Delivery Schedule Error:", err);
      if (err.response?.data) {
        addToast(
          err.response.data.message ||
            err.response.data.statusMessage ||
            err.response.data.error ||
            JSON.stringify(err.response.data),
          "error",
        );
      } else {
        addToast(err.message || "Failed to save LC Delivery Schedule.", "error");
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
          {data ? "Edit LC Delivery Schedule" : "Add LC Delivery Schedule"}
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
            label="Doc. No."
            name="docNo"
            value={loading ? "Generating..." : form.docNo || "Auto"}
            onChange={handleChange}
            disabled
          />
          <Field
            type="select"
            label="Month Of Schedule"
            name="monthOfSchedule"
            value={form.monthOfSchedule}
            onChange={handleChange}
            options={MONTH_OPTIONS}
          />
          <Field
            type="date"
            label="Doc. Date"
            name="docDate"
            value={form.docDate}
            onChange={handleChange}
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
            type="month"
            label="Month-Year"
            name="monthYear"
            value={form.monthYear}
            onChange={handleChange}
          />
          <Field
            label="Customer Name"
            name="customerName"
            value={form.customerName}
            onChange={handleChange}
            disabled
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

        {/* 1.1 Schedule Details */}
        {activeTab === "scheduleDetails" && (
          <div className="mt-2">
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitle}>Schedule Details</h3>
              <button
                type="button"
                onClick={handleAddScheduleRow}
                className={addBtnClass}
              >
                <Plus size={12} />
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-gray-200 dark:border-gray-700">
              <table className="w-full text-xs min-w-[1000px]">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      S.no
                    </th>
                    <th className={`${th} min-w-[120px]`}>LC PO No.</th>
                    <th className={`${th} min-w-[130px]`}>Item Code *</th>
                    <th className={`${th} min-w-[200px]`}>Item Description</th>
                    <th className={`${th} min-w-[100px]`}>Unit</th>
                    <th className={`${th} min-w-[100px]`}>PO Qty</th>
                    <th className={`${th} min-w-[100px]`}>Pending Qty</th>
                    <th className={`${th} min-w-[100px]`}>Planned Qty</th>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {scheduleRows.map((row, index) => (
                    <tr key={row.id} className={rowClass}>
                      <td className="p-1 text-center font-medium dark:text-gray-300">
                        {index + 1}
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.lcPoNo}
                          onChange={(e) =>
                            handleScheduleRowChange(
                              index,
                              "lcPoNo",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[110px]`}
                          placeholder="Enter LC PO No."
                        />
                      </td>
                      <td className="p-1">
                        <select
                          value={row.itemCode}
                          onChange={(e) =>
                            handleScheduleRowChange(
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
                        <select
                          value={row.unit}
                          onChange={(e) =>
                            handleScheduleRowChange(
                              index,
                              "unit",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[90px]`}
                        >
                          <option value="">Select</option>
                          {unitOptions.map((unit) => (
                            <option key={unit.value} value={unit.value}>
                              {unit.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.poQty}
                          onChange={(e) =>
                            handleScheduleRowChange(
                              index,
                              "poQty",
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
                          value={row.pendingQty}
                          onChange={(e) =>
                            handleScheduleRowChange(
                              index,
                              "pendingQty",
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
                          value={row.plannedQty}
                          onChange={(e) =>
                            handleScheduleRowChange(
                              index,
                              "plannedQty",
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
                          onClick={() => handleRemoveScheduleRow(index)}
                          disabled={scheduleRows.length <= 1}
                          className={removeBtnClass(scheduleRows.length <= 1)}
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

        {/* 1.2 Bom Details */}
        {activeTab === "bomDetails" && (
          <div className="mt-2">
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitle}>Bom Details</h3>
              <button
                type="button"
                onClick={handleAddBomRow}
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
                    <th className={`${th} min-w-[140px]`}>Item Code *</th>
                    <th className={`${th} min-w-[220px]`}>Item Description</th>
                    <th className={`${th} min-w-[90px]`}>Unit</th>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bomRows.map((row, index) => (
                    <tr key={row.id} className={rowClass}>
                      <td className="p-1 text-center font-medium dark:text-gray-300">
                        {index + 1}
                      </td>
                      <td className="p-1">
                        <select
                          value={row.itemCode}
                          onChange={(e) =>
                            handleBomRowChange(
                              index,
                              "itemCode",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[130px]`}
                        >
                          <option value="">Select</option>
                          {getAvailableBomItems(index).map((item) => (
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
                          className={`${controlClasses} h-8 text-xs w-full min-w-[210px]`}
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
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveBomRow(index)}
                          disabled={bomRows.length <= 1}
                          className={removeBtnClass(bomRows.length <= 1)}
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

        {/* 1.3 LC Summary */}
        {activeTab === "lcSummary" && (
          <div className="mt-2 space-y-3">
            <div className={fieldGrid}>
              <Field
                label="Remarks"
                name="remarks"
                value={form.remarks}
                onChange={handleChange}
                placeholder="Enter Remarks"
              />
            </div>
          </div>
        )}

        {/* 2.1 Delivery Schedule - always visible in its own row below the tabs */}
        <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className={sectionTitle}>2.1-Delivery Schedule</h3>
              <button
                type="button"
                onClick={handleAddDeliveryRow}
                className={addBtnClass}
              >
                <Plus size={12} />
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-gray-200 dark:border-gray-700">
              <table className="w-full text-xs min-w-[750px]">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      S.no
                    </th>
                    <th className={`${th} min-w-[90px]`}>Day No.</th>
                    <th className={`${th} min-w-[150px]`}>Delivery Date</th>
                    <th className={`${th} min-w-[90px]`}>Week No.</th>
                    <th className={`${th} min-w-[120px]`}>Day</th>
                    <th className={`${th} min-w-[120px]`}>Delivery Qty.</th>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {deliveryRows.map((row, index) => (
                    <tr key={row.id} className={rowClass}>
                      <td className="p-1 text-center font-medium dark:text-gray-300">
                        {index + 1}
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.dayNo}
                          className={cellInput}
                          disabled
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="date"
                          value={row.deliveryDate}
                          onChange={(e) =>
                            handleDeliveryRowChange(
                              index,
                              "deliveryDate",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[140px]`}
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.weekNo}
                          className={cellInput}
                          disabled
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.day}
                          className={cellInput}
                          disabled
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.deliveryQty}
                          onChange={(e) =>
                            handleDeliveryRowChange(
                              index,
                              "deliveryQty",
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
                          onClick={() => handleRemoveDeliveryRow(index)}
                          disabled={deliveryRows.length <= 1}
                          className={removeBtnClass(deliveryRows.length <= 1)}
                        >
                          <Trash2 size={10} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-50 dark:bg-gray-700/50">
                  <tr className="border-t border-gray-200 dark:border-gray-700">
                    <td
                      colSpan={5}
                      className="p-1 text-right font-semibold dark:text-gray-200"
                    >
                      Total Delivery Qty
                    </td>
                    <td className="p-1 pl-2 font-semibold dark:text-gray-200">
                      {totalDeliveryQty.toFixed(2)}
                    </td>
                    <td></td>
                  </tr>
                  <tr>
                    <td
                      colSpan={5}
                      className="p-1 text-right text-gray-500 dark:text-gray-400"
                    >
                      Total Planned Qty (Schedule Details)
                    </td>
                    <td className="p-1 pl-2 text-gray-500 dark:text-gray-400">
                      {totalPlannedQty.toFixed(2)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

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

export default LCDeliveryScheduleForm;
