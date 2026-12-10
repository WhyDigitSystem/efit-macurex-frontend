import React, { useEffect, useState } from "react";
import { ArrowLeft, Save, X } from "lucide-react";
import locationCostMasterAPI from "../../../api/locationCostMasterAPI";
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
  min,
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
        min={min}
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

const toLocationOption = (loc) => ({
  value: String(loc.id),
  label: `${loc.locationId || ""}${
    loc.locationId && loc.locationName ? " - " : ""
  }${loc.locationName || ""}`,
});

const APPROVED_OPTIONS = [
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
];

// Safely convert input values to numbers.
const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

// Round decimal values before displaying or sending to the API.
const roundTo = (value, decimals = 2) => {
  const factor = Math.pow(10, decimals);
  return Math.round((num(value) + Number.EPSILON) * factor) / factor;
};

const normalizeApproved = (value) => {
  const s = String(value ?? "").toLowerCase();

  if (["yes", "y", "true", "approved"].includes(s)) return "Yes";
  if (["no", "n", "false", "pending"].includes(s)) return "No";

  return "";
};

const formatDate = (value) => {
  const d = value ? new Date(value) : new Date();

  if (isNaN(d.getTime())) return value || "";

  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");

  return `${dd}/${mm}/${d.getFullYear()}`;
};

const parseRecord = (response) => {
  const map =
    response?.paramObjectsMap || response?.data?.paramObjectsMap || {};

  let record =
    map.locationCostMasterVO ||
    map.locationCostMasterVOs ||
    map.locationCostMaster ||
    Object.values(map).find((value) => value && typeof value === "object");

  if (Array.isArray(record)) record = record[0];

  return record || null;
};

const emptyForm = {
  plantId: "",
  locationCostId: "",
  date: "",
  location: "",
  totalBuildingCost: "",
  depreciationRate: "",
  totalBuildingArea: "",
  totalAreaForLocation: "",
  noOfMachines: "",
  approved: "",
};

const LocationCostMasterForm = ({ data, onBack }) => {
  const { addToast } = useToast();

  const [orgId] = useState(localStorage.getItem("orgId"));
  const [branchId] = useState(localStorage.getItem("branchId"));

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

  const [extraLocation, setExtraLocation] = useState(null);

  const [form, setForm] = useState({
    ...emptyForm,
    plantId: branchId || "",
    date: formatDate(),
  });

  const [locationList, setLocationList] = useState([]);
  const [branchList, setBranchList] = useState([]);

  /* ---------------- LOAD PLANTS (BRANCHES) ---------------- */

  useEffect(() => {
    if (!orgId) return;

    let cancelled = false;

    const loadBranches = async () => {
      try {
        const list = await locationCostMasterAPI.getBranchByOrgId(orgId);

        if (cancelled) return;

        setBranchList(
          (Array.isArray(list) ? list : []).filter(
            (b) => b.active === "Active" || b.active === true,
          ),
        );
      } catch (err) {
        console.error("Failed to load Plants:", err);

        if (!cancelled) {
          addToast("Failed to load Plants", "error");
        }
      }
    };

    loadBranches();

    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------------- LOAD LOCATIONS ---------------- */

  useEffect(() => {
    if (!orgId) return;

    let cancelled = false;

    const loadLocations = async () => {
      try {
        const list = await locationCostMasterAPI.getLocationByOrgId(
          branchId,
          orgId,
        );

        if (cancelled) return;

        setLocationList(
          (Array.isArray(list) ? list : [])
            .filter((l) => l.active === "Active" || l.active === true)
            .map(toLocationOption),
        );
      } catch (err) {
        console.error("Failed to load Locations:", err);

        if (!cancelled) {
          addToast("Failed to load Locations", "error");
        }
      }
    };

    loadLocations();

    return () => {
      cancelled = true;
    };
  }, []);

  /* ---------------- LOAD DOC ID ---------------- */

  useEffect(() => {
    if (data?.id || !orgId) return;

    let cancelled = false;

    const loadDocId = async () => {
      try {
        const docId = await locationCostMasterAPI.getLocationCostMasterDocId(
          financialYear,
          orgId,
        );

        if (!cancelled && docId) {
          setForm((prev) => ({
            ...prev,
            locationCostId: docId,
          }));
        }
      } catch (err) {
        console.error("Failed to load Location Cost Id:", err);
      }
    };

    loadDocId();

    return () => {
      cancelled = true;
    };
  }, [data?.id]);

  /* ---------------- LOAD RECORD FOR EDIT ---------------- */

  const applyRecord = (record) => {
    if (!record) return;

    setRecordId(record.id ?? null);

    setIsActive(record.active === "Active" || record.active === true);

    if (record.branchCode) {
      setBranchCode(record.branchCode);
    }

    const loc = record.location;

    const locId = loc && typeof loc === "object" ? loc.id : (loc ?? "");

    const locLabel =
      record.locationName ||
      (loc && typeof loc === "object"
        ? loc.locationName || loc.location
        : "") ||
      `Location ${locId}`;

    if (locId !== "" && locId !== null && locId !== undefined) {
      setExtraLocation({
        value: String(locId),
        label: locLabel,
      });
    }

    const str = (value) =>
      value === null || value === undefined ? "" : String(value);

    const br = record.branch ?? record.branchId;

    const brId = br && typeof br === "object" ? br.id : br;

    setForm({
      plantId: str(brId),
      locationCostId: record.docId || "",
      date: formatDate(record.docDate),
      location: str(locId),
      totalBuildingCost: str(record.totalBuildingCost),
      depreciationRate: str(record.depreciationRate),
      totalBuildingArea: str(record.totalBuildingArea),
      totalAreaForLocation: str(record.totalAreaFor),
      noOfMachines: str(record.noOfMachineInLocation),
      approved: normalizeApproved(record.approved),
    });
  };

  useEffect(() => {
    if (!data?.id) return;

    let cancelled = false;

    const load = async () => {
      setIsLoading(true);

      try {
        const response = await locationCostMasterAPI.getLocationCostMasterById(
          data.id,
        );

        if (cancelled) return;

        if (response?.status === false) {
          throw new Error(
            response?.paramObjectsMap?.errorMessage || "Record not found",
          );
        }

        applyRecord(parseRecord(response) || data);
      } catch (err) {
        console.error("Failed to load Location Cost Master:", err);

        addToast("Failed to load Location Cost Master", "error");

        if (!cancelled) {
          applyRecord(data);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [data?.id]);

  /* ---------------- DROPDOWN OPTIONS ---------------- */

  const plantOptions = branchList.map((b) => ({
    value: String(b.id),
    label: b.branchName || b.branchCode || String(b.id),
  }));

  if (form.plantId && !plantOptions.some((o) => o.value === form.plantId)) {
    plantOptions.push({
      value: form.plantId,
      label: branchCode || form.plantId,
    });
  }

  const locationOptions =
    extraLocation && !locationList.some((o) => o.value === extraLocation.value)
      ? [...locationList, extraLocation]
      : locationList;

  /* ---------------- HANDLE CHANGE ---------------- */

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  /* ---------------- CALCULATIONS ---------------- */

  // Building depreciation per annum.
  const depreciationForBuilding = roundTo(
    (num(form.totalBuildingCost) * num(form.depreciationRate)) / 100,
    2,
  );

  // Building area.
  const buildingArea = num(form.totalBuildingArea);

  // Depreciation per square foot.
  const depreciationPerSqFt =
    buildingArea > 0 ? roundTo(depreciationForBuilding / buildingArea, 2) : 0;

  // Total depreciation for selected location.
  const totalDepreciationForLocation = roundTo(
    depreciationPerSqFt * num(form.totalAreaForLocation),
    2,
  );

  /* ---------------- VALIDATION ---------------- */

  const validate = () => {
    const errors = {};

    if (!form.plantId) {
      errors.plantId = "Plant Id is required";
    }

    if (!form.location) {
      errors.location = "Location is required";
    }

    if (!form.totalBuildingArea) {
      errors.totalBuildingArea = "Total Building Area is required";
    } else if (num(form.totalBuildingArea) <= 0) {
      errors.totalBuildingArea = "Must be greater than 0";
    }

    if (!form.totalAreaForLocation) {
      errors.totalAreaForLocation = "Total Area is required";
    } else if (num(form.totalAreaForLocation) <= 0) {
      errors.totalAreaForLocation = "Must be greater than 0";
    } else if (
      buildingArea > 0 &&
      num(form.totalAreaForLocation) > buildingArea
    ) {
      errors.totalAreaForLocation = "Cannot exceed Total Building Area";
    }

    if (form.depreciationRate !== "" && num(form.depreciationRate) > 100) {
      errors.depreciationRate = "Rate cannot exceed 100%";
    }

    if (form.totalBuildingCost !== "" && num(form.totalBuildingCost) < 0) {
      errors.totalBuildingCost = "Cannot be negative";
    }

    if (form.depreciationRate !== "" && num(form.depreciationRate) < 0) {
      errors.depreciationRate = "Cannot be negative";
    }

    if (form.noOfMachines !== "") {
      const n = Number(form.noOfMachines);

      if (!Number.isInteger(n) || n < 0) {
        errors.noOfMachines = "Enter a whole number (0 or more)";
      }
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };

  /* ---------------- SAVE ---------------- */

  const handleSave = async () => {
    if (!validate()) return;

    setIsSubmitting(true);

    const selectedBranch = branchList.find(
      (b) => String(b.id) === String(form.plantId),
    );

    const payload = {
      ...(recordId ? { id: recordId } : {}),

      active: isActive,
      approved: form.approved,

      branch: form.plantId ? Number(form.plantId) : 0,

      branchCode: selectedBranch?.branchCode || branchCode,

      orgId: orgId ? Number(orgId) : 0,

      createdBy: userName,
      financialYear,

      location: Number(form.location),

      totalBuildingCost: roundTo(form.totalBuildingCost, 2),

      depreciationRate: roundTo(form.depreciationRate, 2),

      depreciationForTotalBuilding: roundTo(depreciationForBuilding, 2),

      totalBuildingArea: roundTo(form.totalBuildingArea, 2),

      depreciationPerSqFt: roundTo(depreciationPerSqFt, 2),

      totalAreaFor: roundTo(form.totalAreaForLocation, 2),

      totalDepreciationForLocation: roundTo(totalDepreciationForLocation, 2),

      noOfMachineInLocation: form.noOfMachines
        ? parseInt(form.noOfMachines, 10)
        : 0,
    };

    try {
      const response =
        await locationCostMasterAPI.createUpdateLocationCostMaster(payload);

      if (response?.status === false || response?.statusFlag === "Error") {
        const msg =
          response?.paramObjectsMap?.errorMessage ||
          response?.paramObjectsMap?.message ||
          response?.errors?.[0]?.longMessage ||
          "Failed to save Location Cost Master";

        addToast(msg, "error");
        return;
      }

      addToast(
        response?.paramObjectsMap?.message ||
          (recordId
            ? "Location Cost Master Updated Successfully!"
            : "Location Cost Master Saved Successfully!"),
        "success",
      );

      onBack();
    } catch (err) {
      const msg =
        err?.response?.data?.paramObjectsMap?.errorMessage ||
        err?.response?.data?.paramObjectsMap?.message ||
        err?.message ||
        "Failed to save Location Cost Master";

      addToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const noop = () => {};

  /* ---------------- UI ---------------- */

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
          {data ? "Edit Location Cost Master" : "Add Location Cost Master"}
        </h2>

        {isLoading && (
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            Loading...
          </span>
        )}
      </div>

      {/* Form Card */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-3">
        <div className={fieldGrid}>
          <Field
            type="select"
            label="Plant Id"
            name="plantId"
            value={form.plantId}
            onChange={handleChange}
            error={fieldErrors.plantId}
            required
            options={plantOptions}
          />

          <Field
            label="Location Cost Id"
            name="locationCostId"
            value={form.locationCostId || "Auto"}
            onChange={noop}
            disabled
          />

          <Field
            label="Date"
            name="date"
            value={form.date}
            onChange={noop}
            disabled
          />

          <Field
            type="select"
            label="Location"
            name="location"
            value={form.location}
            onChange={handleChange}
            error={fieldErrors.location}
            required
            options={locationOptions}
          />

          <Field
            label="Total Building Cost"
            name="totalBuildingCost"
            type="number"
            step="0.01"
            min="0"
            value={form.totalBuildingCost}
            onChange={handleChange}
            error={fieldErrors.totalBuildingCost}
            placeholder="0.00"
          />

          <Field
            label="Depreciation Rate%"
            name="depreciationRate"
            type="number"
            step="0.01"
            min="0"
            value={form.depreciationRate}
            onChange={handleChange}
            error={fieldErrors.depreciationRate}
            placeholder="0.00"
          />

          <Field
            label="Depreciation For Total Building/Annum"
            name="depreciationForBuilding"
            value={depreciationForBuilding.toFixed(2)}
            onChange={noop}
            disabled
          />

          <Field
            label="Total Building Area"
            name="totalBuildingArea"
            type="number"
            step="0.01"
            min="0"
            value={form.totalBuildingArea}
            onChange={handleChange}
            error={fieldErrors.totalBuildingArea}
            required
            placeholder="0.00"
          />

          <Field
            label="Depreciation Per Sq/Ft"
            name="depreciationPerSqFt"
            value={depreciationPerSqFt.toFixed(2)}
            onChange={noop}
            disabled
          />

          <Field
            label="Total Area For Location (Sq/Ft)"
            name="totalAreaForLocation"
            type="number"
            step="0.01"
            min="0"
            value={form.totalAreaForLocation}
            onChange={handleChange}
            error={fieldErrors.totalAreaForLocation}
            required
            placeholder="0.00"
          />

          <Field
            label="Total Depreciation For Location/Annum"
            name="totalDepreciationForLocation"
            value={totalDepreciationForLocation.toFixed(2)}
            onChange={noop}
            disabled
          />

          <Field
            label="No.of Machine In Location"
            name="noOfMachines"
            type="number"
            step="1"
            min="0"
            value={form.noOfMachines}
            onChange={handleChange}
            error={fieldErrors.noOfMachines}
            placeholder="0"
          />

          <Field
            type="select"
            label="Approved"
            name="approved"
            value={form.approved}
            onChange={handleChange}
            options={APPROVED_OPTIONS}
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

export default LocationCostMasterForm;
