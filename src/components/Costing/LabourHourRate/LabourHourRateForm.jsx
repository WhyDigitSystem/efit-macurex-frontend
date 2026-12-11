import React, { useEffect, useState } from "react";
import { ArrowLeft, Save, X } from "lucide-react";
import labourHourRateAPI from "../../../api/labourHourRateAPI"; // adjust path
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
  className = "",
  placeholder = "",
  disabled = false,
  step,
  min,
}) => (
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
      min={min}
    />
    {error && (
      <p className="text-[11px] text-red-500 dark:text-red-400 mt-0.5">
        {error}
      </p>
    )}
  </div>
);

const fieldGrid =
  "grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-3 gap-y-2 items-start";

const str = (v) => (v === null || v === undefined ? "" : String(v));

// Pulls the record out of getLabourHourRateById
const parseRecord = (response) => {
  const map =
    response?.paramObjectsMap || response?.data?.paramObjectsMap || {};

  let record =
    map.labourHourRateVO ||
    map.labourHourRateVOs ||
    map.labourHourRate ||
    Object.values(map).find((v) => v && typeof v === "object");

  if (Array.isArray(record)) record = record[0];

  return record || null;
};

const LabourHourRateForm = ({ data, onBack }) => {
  const { addToast } = useToast();

  const [orgId] = useState(localStorage.getItem("orgId"));
  const [branchId] = useState(localStorage.getItem("branchId"));
  // adjust these keys to whatever your login stores
  const [branchCode, setBranchCode] = useState(
    localStorage.getItem("branchCode") || "",
  );
  const [userName] = useState(localStorage.getItem("userName") || "");
  const [financialYear] = useState(localStorage.getItem("finYear") || "");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const [recordId, setRecordId] = useState(data?.id || null);
  const [isActive, setIsActive] = useState(
    data ? data.active === "Active" || data.active === true : true,
  );

  const [form, setForm] = useState({
    labourHourRate: str(data?.labourHourRate),
  });

  /* ---------------- BRANCH CODE FOR THE LOGGED-IN BRANCH ---------------- */

  useEffect(() => {
    if (!orgId || !branchId) return;

    let cancelled = false;

    const loadBranchCode = async () => {
      try {
        const branches = await labourHourRateAPI.getBranchByOrgId(orgId);
        const mine = branches.find((b) => String(b.id) === String(branchId));
        if (!cancelled && mine?.branchCode) setBranchCode(mine.branchCode);
      } catch (err) {
        console.error("Failed to load branch code:", err);
      }
    };

    loadBranchCode();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- LOAD RECORD FOR EDIT ---------------- */

  const applyRecord = (record) => {
    if (!record) return;

    setRecordId(record.id ?? null);
    setIsActive(record.active === "Active" || record.active === true);
    setForm({ labourHourRate: str(record.labourHourRate) });
  };

  useEffect(() => {
    if (!data?.id) return;

    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      try {
        const response = await labourHourRateAPI.getLabourHourRateById(data.id);

        if (cancelled) return;

        if (response?.status === false) {
          throw new Error(
            response?.paramObjectsMap?.errorMessage || "Record not found",
          );
        }

        applyRecord(parseRecord(response) || data);
      } catch (err) {
        console.error("Failed to load Labour Hour Rate:", err);
        addToast("Failed to load Labour Hour Rate", "error");
        // fall back to whatever the list row already carried
        if (!cancelled) applyRecord(data);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.id]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const validate = () => {
    const errors = {};
    if (form.labourHourRate === "")
      errors.labourHourRate = "Labour Hour Rate is required";
    else if (!(parseFloat(form.labourHourRate) > 0))
      errors.labourHourRate = "Must be greater than 0";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) return;
    setIsSubmitting(true);

    const payload = {
      ...(recordId ? { id: recordId } : {}),
      active: isActive,
      branch: branchId ? Number(branchId) : 0,
      branchCode,
      orgId: orgId ? Number(orgId) : 0,
      createdBy: userName,
      financialYear,
      labourHourRate: Number(parseFloat(form.labourHourRate).toFixed(2)),
    };

    try {
      const response =
        await labourHourRateAPI.createUpdateLabourHourRate(payload);

      if (response?.status === false || response?.statusFlag === "Error") {
        const msg =
          response?.paramObjectsMap?.errorMessage ||
          response?.paramObjectsMap?.message ||
          response?.errors?.[0]?.longMessage ||
          "Failed to save Labour Hour Rate";
        addToast(msg, "error");
        return;
      }

      addToast(
        response?.paramObjectsMap?.message ||
          (recordId
            ? "Labour Hour Rate Updated Successfully!"
            : "Labour Hour Rate Saved Successfully!"),
        "success",
      );
      onBack();
    } catch (err) {
      const msg =
        err?.response?.data?.paramObjectsMap?.errorMessage ||
        err?.response?.data?.paramObjectsMap?.message ||
        err?.message ||
        "Failed to save Labour Hour Rate";
      addToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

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
          {data ? "Edit Labour Hour Rate" : "Add Labour Hour Rate"}
        </h2>
        {isLoading && (
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            Loading...
          </span>
        )}
      </div>

      {/* Card */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-3">
        {/* Form Fields */}
        <div className={fieldGrid}>
          <Field
            label="Labour Hour Rate"
            name="labourHourRate"
            type="number"
            step="0.01"
            min="0"
            value={form.labourHourRate}
            onChange={handleChange}
            error={fieldErrors.labourHourRate}
            required
            placeholder="0.00"
          />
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
            disabled={isSubmitting || isLoading}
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

export default LabourHourRateForm;
