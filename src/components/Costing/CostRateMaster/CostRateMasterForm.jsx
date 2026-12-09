import React, { useEffect, useState } from "react";
import { ArrowLeft, Save, X } from "lucide-react";

import costRateMasterAPI, {
  getCurrentFinancialYear,
} from "../../../api/costRateMasterAPI";

/* ---------------- STYLES ---------------- */

const inputClass =
  "w-full h-[30px] px-2 rounded border text-xs " +
  "bg-white dark:bg-gray-900 " +
  "border-gray-300 dark:border-gray-600 " +
  "text-gray-900 dark:text-gray-100 " +
  "focus:outline-none focus:ring-1 focus:ring-blue-500 " +
  "disabled:bg-gray-100 dark:disabled:bg-gray-800";

const labelClass = "block text-[11px] text-gray-500 dark:text-gray-400 mb-0.5";

/* ---------------- RATE FIELDS ---------------- */

const RATE_FIELDS = [
  { name: "adminOverHead", label: "Admin Over Head" },
  { name: "buildingDepreciationRate", label: "Building Depreciation Rate" },
  { name: "commissionPercentage", label: "Commission Percentage" },
  { name: "costOfEnergyPerHour", label: "Cost of Energy / Hour" },
  {
    name: "directSpecialManufacturingCost",
    label: "Direct Special Manufacturing Cost",
  },
  { name: "consumablesCost", label: "Consumables Cost" },
  { name: "distributionOverHead", label: "Distribution Over Head" },
  { name: "handlingCharges", label: "Handling Charges" },
  { name: "imputedInterest", label: "Imputed Interest" },
  { name: "imputedMaintenanceCost", label: "Imputed Maintenance Cost" },
  { name: "imputedSurcharge", label: "Imputed Surcharge" },
  { name: "indirectProductionCost", label: "Indirect Production Cost" },
  { name: "insuranceRate", label: "Insurance Rate" },
];

/* ---------------- HELPERS ---------------- */

const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-MM-dd, local

// <input type="date"> needs yyyy-MM-dd
const toInputDate = (value) => {
  if (!value) return "";
  const text = String(value);
  const dmy = text.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
  return dmy ? `${dmy[3]}-${dmy[2]}-${dmy[1]}` : text.substring(0, 10);
};

const getInitialForm = (data) => ({
  id: data?.id || 0,
  costDescription: data?.costDescription || "",
  docId: data?.docId || "",
  date: data?.id ? toInputDate(data.date) : today(),
  financialYear: data?.financialYear || "",
  active: data?.active ?? true,
  ...Object.fromEntries(
    RATE_FIELDS.map((field) => [field.name, data?.[field.name] ?? ""]),
  ),
});

/* ---------------- FIELD COMPONENT ---------------- */

const Field = ({ label, error, required = false, value, ...props }) => (
  <div className="w-full">
    <label className={labelClass}>
      {label}
      {required && <span className="text-red-500"> *</span>}
    </label>

    <input
      {...props}
      value={value ?? ""}
      className={`${inputClass} ${error ? "border-red-500" : ""}`}
    />

    {error && <p className="text-[11px] text-red-500 mt-0.5">{error}</p>}
  </div>
);

/* ---------------- MAIN COMPONENT ---------------- */

const CostRateMasterForm = ({ data, onBack }) => {
  const isEdit = Boolean(data); // a row was passed in

  const [form, setForm] = useState(() => getInitialForm(data));
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  /* ---------------- FETCH RECORD / DOC ID ---------------- */

  useEffect(() => {
    let cancelled = false;

    const initializeForm = async () => {
      setLoading(true);

      try {
        if (isEdit) {
          if (!data.id) return; // keep the row values already shown

          const record = await costRateMasterAPI.getCostRateMasterById(data.id);

          if (!cancelled) setForm(getInitialForm(record));
        } else {
          const docId = await costRateMasterAPI.getCostRateMasterDocId(
            getCurrentFinancialYear(),
            localStorage.getItem("orgId"),
          );

          if (!cancelled) setForm((prev) => ({ ...prev, docId }));
        }
      } catch (error) {
        console.error("Error initializing Cost Rate Master:", error);

        if (!cancelled) {
          alert(
            error?.response?.data?.message ||
              error?.message ||
              "Unable to load Cost Rate Master",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initializeForm();

    return () => {
      cancelled = true;
    };
  }, [data?.id, isEdit]);

  /* ---------------- HANDLE CHANGE ---------------- */

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));

    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
  };

  /* ---------------- VALIDATION ---------------- */

  const validate = () => {
    const errors = {};

    if (!form.costDescription.trim()) {
      errors.costDescription = "Cost Description is required";
    }

    RATE_FIELDS.forEach(({ name }) => {
      const value = form[name];

      if (value !== "" && !(Number(value) >= 0)) {
        errors[name] = "Enter a valid non-negative number";
      }
    });

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };

  /* ---------------- SAVE / UPDATE ---------------- */

  const handleSave = async () => {
    if (!validate()) return;

    // Never save an edit without id: it would create a duplicate
    if (isEdit && !data.id) {
      console.log("Row without id:", data);
      alert("This record has no id, so it cannot be updated.");
      return;
    }

    const orgId = localStorage.getItem("orgId");

    if (!Number(orgId)) {
      alert("Invalid Organization ID");
      return;
    }

    setIsSubmitting(true);

    try {
      // Update takes the id from the row being edited; create has none
      await costRateMasterAPI.createUpdateCostRateMaster(
        { ...form, id: data?.id },
        {
          orgId,
          createdBy: localStorage.getItem("userName") || "",
          financialYear: form.financialYear || getCurrentFinancialYear(),
        },
      );

      alert(
        isEdit
          ? "Cost Rate Master Updated Successfully!"
          : "Cost Rate Master Created Successfully!",
      );

      onBack();
    } catch (error) {
      alert(
        error?.response?.data?.paramObjectsMap?.errorMessage ||
          error?.response?.data?.errors?.[0]?.shortMessage ||
          error?.response?.data?.message ||
          error?.message ||
          "Something went wrong while saving",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ---------------- UI ---------------- */

  return (
    <div className="p-2 max-w-7xl">
      {/* HEADER */}
      <div className="flex items-center gap-2 mb-3">
        <button
          type="button"
          onClick={onBack}
          disabled={isSubmitting}
          className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700"
        >
          <ArrowLeft className="h-4 w-4 text-gray-600 dark:text-gray-300" />
        </button>

        <h2 className="text-base font-semibold text-gray-900 dark:text-white">
          {isEdit ? "Edit Cost Rate Master" : "Add Cost Rate Master"}
        </h2>
      </div>

      {/* FORM CARD */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-3 gap-y-2">
          <Field
            label="Cost Description"
            name="costDescription"
            value={form.costDescription}
            onChange={handleChange}
            error={fieldErrors.costDescription}
            required
          />

          <Field label="Document ID" name="docId" value={form.docId} disabled />

          <Field
            label="Date"
            name="date"
            type="date"
            value={form.date}
            disabled
          />

          {RATE_FIELDS.map((field) => (
            <Field
              key={field.name}
              label={field.label}
              name={field.name}
              type="number"
              value={form[field.name]}
              onChange={handleChange}
              error={fieldErrors[field.name]}
              min="0"
              step="0.01"
            />
          ))}

          {/* ACTIVE */}
          <div>
            <label className={labelClass}>Active</label>

            <label
              className={`${inputClass} flex items-center gap-2 cursor-pointer`}
            >
              <input
                type="checkbox"
                name="active"
                checked={Boolean(form.active)}
                onChange={handleChange}
                className="accent-blue-600"
              />
              <span>Active</span>
            </label>
          </div>
        </div>

        {/* ACTION BUTTONS */}
        <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={onBack}
            disabled={isSubmitting}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-xs border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <X className="w-3 h-3" />
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSubmitting || loading}
            className="flex items-center gap-1 px-3 py-1.5 rounded text-xs bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Save className="w-3 h-3" />
            {loading
              ? "Loading..."
              : isSubmitting
                ? "Saving..."
                : isEdit
                  ? "Update"
                  : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CostRateMasterForm;
