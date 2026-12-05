import React, { useEffect, useState } from "react";
import { ArrowLeft, Save, X, Plus, Trash2 } from "lucide-react";
import lcDespatchInstructionAPI from "../../../api/LabourCharges/lcDespatchInstructionAPI"; // adjust path
import branchAPI from "../../../api/branchAPI"; // adjust path
import itemAPI from "../../../api/itemAPI"; // adjust path
import { useToast } from "../../Toast/ToastContext";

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

const MONTH_OPTIONS = [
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
].map((m) => ({ value: m, label: m }));

const PACKAGE_TYPE_OPTIONS = [
  { value: "box", label: "Box" },
  { value: "bag", label: "Bag" },
  { value: "carton", label: "Carton" },
  { value: "pallet", label: "Pallet" },
];

const TRANSPORT_MODE_OPTIONS = [
  { value: "road", label: "Road" },
  { value: "rail", label: "Rail" },
  { value: "air", label: "Air" },
  { value: "sea", label: "Sea" },
];

const emptyRow = () => ({
  key: Date.now() + Math.random(),
  item: "",
  itemLabel: "",
  itemDescription: "",
  unit: "",
  unitLabel: "",
  pdiNo: "",
  date: "",
  scheduleMonth: "",
  plannedQty: "",
  pendingQty: "",
  fromLocation: "",
  locationLabel: "",
  availableQty: "",
  despQty: "",
  noOfPackage: "",
  packageType: "",
});

// Field names differ between masters, so take the first one that exists
const pick = (obj, ...keys) =>
  keys.map((k) => obj?.[k]).find((v) => v !== undefined && v !== null) ?? "";

const itemCodeOf = (i) => pick(i, "itemCode", "code", "itemName");
const itemDescOf = (i) => pick(i, "itemDesc", "itemDescription", "itemName");
const unitNameOf = (u) => pick(u, "unitId", "unitName", "unitCode");
const locationNameOf = (l) =>
  [l?.locationId, l?.locationName].filter(Boolean).join(" - ");
const customerNameOf = (c) => pick(c, "customerName");
const customerCodeOf = (c) => pick(c, "customerCode") || customerNameOf(c);
const isActive = (r) => r.active !== "In-Active" && r.active !== "Inactive";

const toList = (res) => (Array.isArray(res) ? res : []);
const toNumber = (v) => (v === "" || v === null ? 0 : Number(v));

// Keeps the saved value selectable even if it is not in the dropdown list
const withSaved = (options, value, label) =>
  !value || options.some((o) => String(o.value) === String(value))
    ? options
    : [...options, { value, label: label || value }];

const TABS = [
  { key: "despatchDetails", label: "1-LC Despatch details" },
  { key: "despatchBasic", label: "2-Despatch Basic" },
];

const LCDespatchInstructionForm = ({ data, onBack }) => {
  const [activeTab, setActiveTab] = useState("despatchDetails");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const { addToast } = useToast();

  const orgId = Number(localStorage.getItem("orgId"));
  const branchId = Number(localStorage.getItem("branchId"));
  const finYear = localStorage.getItem("finYear") || "";
  const userName = localStorage.getItem("userName") || "";
  const editId = data?.id;

  const [branches, setBranches] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [units, setUnits] = useState([]);

  const [form, setForm] = useState({
    branch: branchId || "",
    docId: "",
    docDate: new Date().toLocaleDateString("en-CA"),
    financialYear: finYear,
    customer: "",
    customerLabel: "",
    customerName: "",
    branchLabel: "",
    scheduleNo: "",
    paymentTerms: "",
    modeOfTransport: "",
    deliveryInstructions: "",
    freight: "",
    insurance: "",
    consignee: "",
    cancelRemarks: "",
    active: true,
  });

  const [rows, setRows] = useState([emptyRow()]);

  // Dropdowns
  const load = async (request, setter, name) => {
    try {
      setter(toList(await request()));
    } catch (error) {
      console.error(`Error loading ${name}:`, error);
      addToast(`Failed to load ${name}`, "error");
    }
  };

  useEffect(() => {
    load(() => branchAPI.getBranchByOrgId(orgId), setBranches, "plants");
    load(() => itemAPI.getItems(orgId, branchId), setItems, "items");
    load(() => lcDespatchInstructionAPI.getUnits(orgId), setUnits, "units");
  }, [orgId, branchId]);

  // Parties and locations depend on the selected plant
  useEffect(() => {
    setCustomers([]);
    setLocations([]);
    if (!form.branch) return;

    load(
      () => lcDespatchInstructionAPI.getCustomers(form.branch, orgId),
      setCustomers,
      "parties",
    );
    load(
      () => lcDespatchInstructionAPI.getLocations(form.branch, orgId),
      setLocations,
      "locations",
    );
  }, [form.branch, orgId]);

  // DI No. preview for new records
  useEffect(() => {
    if (editId || !finYear || !orgId) return;
    lcDespatchInstructionAPI
      .getLCDespatchDocId(finYear, orgId)
      .then((docId) => setForm((prev) => ({ ...prev, docId })))
      .catch((error) => addToast(error.message, "error"));
  }, [editId, finYear, orgId]);

  // Edit mode
  useEffect(() => {
    if (!editId) return;

    const loadRecord = async () => {
      setLoading(true);
      try {
        const vo = await lcDespatchInstructionAPI.getLCDespatchById(editId);
        if (!vo) throw new Error("LC Despatch Instruction Not Found");

        setForm({
          branch: vo.branch?.id || "",
          branchLabel: vo.branch?.branchName || "",
          docId: vo.docId || "",
          docDate: vo.docDate || "",
          financialYear: vo.financialYear || finYear,
          customer: vo.customer?.id || "",
          customerLabel: customerCodeOf(vo.customer),
          customerName: customerNameOf(vo.customer),
          scheduleNo: vo.scheduleNo ?? "",
          paymentTerms: vo.paymentTerms ?? "",
          modeOfTransport: vo.modeOfTransport ?? "",
          deliveryInstructions: vo.deliveryInstructions ?? "",
          freight: vo.freight ?? "",
          insurance: vo.insurance ?? "",
          consignee: vo.consignee ?? "",
          cancelRemarks: vo.cancelRemarks ?? "",
          active: vo.active ?? true,
        });

        const details = vo.lcDespatchDetailsResponseDTO || [];
        setRows(
          details.length
            ? details.map((d) => ({
                ...emptyRow(),
                item: d.item?.id || "",
                itemLabel: itemCodeOf(d.item),
                itemDescription: itemDescOf(d.item),
                unit: d.unit?.id || "",
                unitLabel: unitNameOf(d.unit),
                pdiNo: d.pdiNo ?? "",
                date: d.date ?? "",
                scheduleMonth: d.scheduleMonth ?? "",
                plannedQty: d.plannedQty ?? "",
                pendingQty: d.pendingQty ?? "",
                fromLocation: d.fromLocation?.id || "",
                locationLabel: locationNameOf(d.fromLocation),
                availableQty: d.availableQty ?? "",
                despQty: d.despQty ?? "",
                noOfPackage: d.noOfPackage ?? "",
                packageType: d.packageType ?? "",
              }))
            : [emptyRow()],
        );
      } catch (error) {
        console.error("Error loading LC Despatch Instruction:", error);
        setLoadFailed(true);
        addToast(error.message, "error");
      } finally {
        setLoading(false);
      }
    };

    loadRecord();
  }, [editId]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }

    // Party and location belong to a plant, so clear them when it changes
    if (name === "branch") {
      setRows((prev) =>
        prev.map((r) => ({ ...r, fromLocation: "", locationLabel: "" })),
      );
    }

    setForm((prev) => {
      const next = { ...prev, [name]: type === "checkbox" ? checked : value };

      if (name === "branch") {
        next.customer = "";
        next.customerLabel = "";
        next.customerName = "";
      }

      if (name === "customer") {
        const customer = customers.find((c) => String(c.id) === value);
        next.customerName = customerNameOf(customer);
        next.customerLabel = customerCodeOf(customer);
      }

      return next;
    });
  };

  const updateRow = (key, changes) =>
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...changes } : row)),
    );

  const handleRowChange = (index, field, value) =>
    updateRow(rows[index].key, { [field]: value });

  // Item selection fills description and unit
  const handleItemChange = async (index, value) => {
    const { key } = rows[index];
    const fill = (item) => {
      const unit = [item?.primaryUnit, item?.unit, item?.uom].find(
        (u) => u?.id,
      );
      return {
        itemLabel: itemCodeOf(item),
        itemDescription: itemDescOf(item),
        unit: unit?.id || "",
        unitLabel: unitNameOf(unit),
      };
    };

    const listItem = items.find((i) => String(i.id) === value);
    updateRow(key, { item: value, ...fill(listItem) });
    if (!value) return;

    try {
      const detail = await itemAPI.getItemById(value);
      setRows((prev) =>
        prev.map((row) =>
          row.key === key && row.item === value
            ? { ...row, ...fill({ ...listItem, ...detail }) }
            : row,
        ),
      );
    } catch (error) {
      console.error("Error loading item:", error);
      addToast("Failed to load item details", "error");
    }
  };

  const handleAddRow = () => setRows([...rows, emptyRow()]);

  const handleRemoveRow = (index) => {
    if (rows.length > 1) {
      setRows(rows.filter((_, i) => i !== index));
    }
  };

  const getAvailableItems = (currentIndex) => {
    const selected = rows
      .filter((_, index) => index !== currentIndex)
      .map((row) => String(row.item));
    return items
      .filter((item) => !selected.includes(String(item.id)))
      .map((item) => ({ value: item.id, label: itemCodeOf(item) }));
  };

  const validate = () => {
    const errors = {};
    if (!form.branch) errors.branch = "Plant ID is required";
    if (!form.customer) errors.customer = "Party ID is required";
    setFieldErrors(errors);
    if (Object.keys(errors).length) return false;

    if (!form.financialYear) {
      addToast("Financial year is missing", "error");
      return false;
    }
    if (rows.some((r) => !r.item || !(Number(r.despQty) > 0))) {
      setActiveTab("despatchDetails");
      addToast("Item Code and Desp. Qty are required in every row", "error");
      return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setIsSubmitting(true);

    const payload = {
      ...(editId ? { id: editId } : {}),
      active: form.active,
      branch: Number(form.branch),
      cancelRemarks: form.cancelRemarks,
      consignee: form.consignee,
      createdBy: userName,
      customer: Number(form.customer),
      deliveryInstructions: form.deliveryInstructions,
      financialYear: form.financialYear,
      freight: toNumber(form.freight),
      insurance: toNumber(form.insurance),
      modeOfTransport: form.modeOfTransport,
      orgId,
      paymentTerms: form.paymentTerms,
      scheduleNo: form.scheduleNo,
      lcDespatchDetailsDTO: rows.map((r) => ({
        item: Number(r.item),
        unit: toNumber(r.unit),
        fromLocation: toNumber(r.fromLocation),
        pdiNo: r.pdiNo,
        date: r.date || null,
        scheduleMonth: r.scheduleMonth,
        plannedQty: toNumber(r.plannedQty),
        pendingQty: toNumber(r.pendingQty),
        availableQty: toNumber(r.availableQty),
        despQty: toNumber(r.despQty),
        noOfPackage: toNumber(r.noOfPackage),
        packageType: r.packageType,
      })),
    };

    try {
      const result =
        await lcDespatchInstructionAPI.createUpdateLCDespatchInstruction(
          payload,
        );
      addToast(result.message || "Saved successfully", "success");
      onBack();
    } catch (error) {
      console.error(
        "Error saving LC Despatch Instruction:",
        error?.response?.data || error,
      );
      addToast(
        error?.response?.data?.paramObjectsMap?.errorMessage || error.message,
        "error",
      );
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

  const cellInput = `${controlClasses} h-8 text-xs w-full min-w-[90px]`;
  const th = "p-1 text-left dark:text-gray-200";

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
            ? "Edit LC Despatch Instruction"
            : "Add LC Despatch Instruction"}
        </h2>
      </div>

      {/* Card */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-3">
        {/* Form Fields */}
        <div className={fieldGrid}>
          <Field
            type="select"
            label="Plant Id"
            name="branch"
            value={form.branch}
            onChange={handleChange}
            error={fieldErrors.branch}
            required
            options={withSaved(
              branches.map((b) => ({ value: b.id, label: b.branchName })),
              form.branch,
              form.branchLabel,
            )}
          />
          <Field
            label="DI No."
            name="docId"
            value={form.docId || "Auto"}
            disabled
          />
          <Field
            type="date"
            label="Date"
            name="docDate"
            value={form.docDate}
            disabled
          />
          <Field
            type="select"
            label="Party Id"
            name="customer"
            value={form.customer}
            onChange={handleChange}
            error={fieldErrors.customer}
            required
            options={withSaved(
              customers
                .filter(isActive)
                .map((c) => ({ value: c.id, label: customerCodeOf(c) })),
              form.customer,
              form.customerLabel,
            )}
          />
          <Field
            label="Party Name"
            name="customerName"
            value={form.customerName}
            disabled
          />
          <Field
            label="Schedule No."
            name="scheduleNo"
            value={form.scheduleNo}
            onChange={handleChange}
            placeholder="Enter Schedule No."
          />
          <label className="flex items-center gap-2 mt-5 text-xs text-gray-700 dark:text-gray-200">
            <input
              type="checkbox"
              name="active"
              checked={form.active}
              onChange={handleChange}
            />
            Active
          </label>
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

        {/* 1 - LC Despatch details */}
        {activeTab === "despatchDetails" && (
          <div className="mt-2">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                LC Despatch Details
              </h3>
              <button
                type="button"
                onClick={handleAddRow}
                className="h-6 w-6 rounded-md bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-colors"
              >
                <Plus size={12} />
              </button>
            </div>

            <div className="overflow-x-auto rounded-md border border-gray-200 dark:border-gray-700">
              <table className="w-full text-xs min-w-[1750px]">
                <thead className="bg-gray-100 dark:bg-gray-700">
                  <tr>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      S.no
                    </th>
                    <th className={`${th} min-w-[130px]`}>Item Code *</th>
                    <th className={`${th} min-w-[200px]`}>Item Description</th>
                    <th className={`${th} min-w-[80px]`}>Unit</th>
                    <th className={`${th} min-w-[100px]`}>PDI No</th>
                    <th className={`${th} min-w-[140px]`}>Date</th>
                    <th className={`${th} min-w-[120px]`}>Schedule Month</th>
                    <th className={`${th} min-w-[100px]`}>Planned Qty.</th>
                    <th className={`${th} min-w-[100px]`}>Pending Qty</th>
                    <th className={`${th} min-w-[130px]`}>From Location</th>
                    <th className={`${th} min-w-[100px]`}>Available Qty</th>
                    <th className={`${th} min-w-[100px]`}>Desp. Qty. *</th>
                    <th className={`${th} min-w-[110px]`}>NO.Of Package</th>
                    <th className={`${th} min-w-[120px]`}>Package Type</th>
                    <th className="p-1 text-center w-10 dark:text-gray-200">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr
                      key={row.key}
                      className="border-t border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                    >
                      <td className="p-1 text-center font-medium dark:text-gray-300">
                        {index + 1}
                      </td>
                      <td className="p-1">
                        <select
                          value={row.item}
                          onChange={(e) =>
                            handleItemChange(index, e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[120px]`}
                        >
                          <option value="">Select</option>
                          {withSaved(
                            getAvailableItems(index),
                            row.item,
                            row.itemLabel,
                          ).map((item) => (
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
                          onChange={(e) => {
                            const unit = units.find(
                              (u) => String(u.id) === e.target.value,
                            );
                            updateRow(row.key, {
                              unit: e.target.value,
                              unitLabel: unitNameOf(unit),
                            });
                          }}
                          className={`${controlClasses} h-8 text-xs w-full min-w-[80px]`}
                        >
                          <option value="">Select</option>
                          {withSaved(
                            units.filter(isActive).map((u) => ({
                              value: u.id,
                              label: unitNameOf(u),
                            })),
                            row.unit,
                            row.unitLabel,
                          ).map((u) => (
                            <option key={u.value} value={u.value}>
                              {u.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={row.pdiNo}
                          onChange={(e) =>
                            handleRowChange(index, "pdiNo", e.target.value)
                          }
                          className={cellInput}
                          placeholder="PDI No"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="date"
                          value={row.date}
                          onChange={(e) =>
                            handleRowChange(index, "date", e.target.value)
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[130px]`}
                        />
                      </td>
                      <td className="p-1">
                        <select
                          value={row.scheduleMonth}
                          onChange={(e) =>
                            handleRowChange(
                              index,
                              "scheduleMonth",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[110px]`}
                        >
                          <option value="">Select</option>
                          {MONTH_OPTIONS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.plannedQty}
                          onChange={(e) =>
                            handleRowChange(index, "plannedQty", e.target.value)
                          }
                          className={cellInput}
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.pendingQty}
                          onChange={(e) =>
                            handleRowChange(index, "pendingQty", e.target.value)
                          }
                          className={cellInput}
                        />
                      </td>
                      <td className="p-1">
                        <select
                          value={row.fromLocation}
                          onChange={(e) =>
                            handleRowChange(
                              index,
                              "fromLocation",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[120px]`}
                        >
                          <option value="">Select</option>
                          {withSaved(
                            locations.filter(isActive).map((l) => ({
                              value: l.id,
                              label: locationNameOf(l),
                            })),
                            row.fromLocation,
                            row.locationLabel,
                          ).map((l) => (
                            <option key={l.value} value={l.value}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.availableQty}
                          onChange={(e) =>
                            handleRowChange(
                              index,
                              "availableQty",
                              e.target.value,
                            )
                          }
                          className={cellInput}
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.despQty}
                          onChange={(e) =>
                            handleRowChange(index, "despQty", e.target.value)
                          }
                          className={cellInput}
                          placeholder="0.00"
                          step="0.01"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={row.noOfPackage}
                          onChange={(e) =>
                            handleRowChange(
                              index,
                              "noOfPackage",
                              e.target.value,
                            )
                          }
                          className={cellInput}
                          placeholder="0"
                        />
                      </td>
                      <td className="p-1">
                        <select
                          value={row.packageType}
                          onChange={(e) =>
                            handleRowChange(
                              index,
                              "packageType",
                              e.target.value,
                            )
                          }
                          className={`${controlClasses} h-8 text-xs w-full min-w-[110px]`}
                        >
                          <option value="">Select</option>
                          {PACKAGE_TYPE_OPTIONS.map((p) => (
                            <option key={p.value} value={p.value}>
                              {p.label}
                            </option>
                          ))}
                        </select>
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

        {/* 2 - Despatch Basic */}
        {activeTab === "despatchBasic" && (
          <div className="mt-2 space-y-3">
            <div className={fieldGrid}>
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
                label="Delivery Instructions"
                name="deliveryInstructions"
                value={form.deliveryInstructions}
                onChange={handleChange}
                placeholder="Enter Delivery Instructions"
              />
              <Field
                label="Freight"
                name="freight"
                type="number"
                step="0.01"
                value={form.freight}
                onChange={handleChange}
                placeholder="0.00"
              />
              <Field
                label="Insurance"
                name="insurance"
                type="number"
                step="0.01"
                value={form.insurance}
                onChange={handleChange}
                placeholder="0.00"
              />
              <Field
                label="Consignee"
                name="consignee"
                value={form.consignee}
                onChange={handleChange}
                placeholder="Enter Consignee"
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
            disabled={isSubmitting || loading || loadFailed}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-xs text-white bg-blue-600 hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            <Save className="h-3 w-3" />
            {loading
              ? "Loading..."
              : isSubmitting
                ? "Saving..."
                : data
                  ? "Update"
                  : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LCDespatchInstructionForm;
