import React, { useEffect, useState } from "react";
import { ArrowLeft, Save, X } from "lucide-react";
import machineHourRateAPI from "../../../api/machineHourRateAPI"; // adjust path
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

const APPROVED_OPTIONS = [
  { value: "Yes", label: "Yes" },
  { value: "No", label: "No" },
];

const num = (v) => parseFloat(v) || 0;
const fmt = (v) => v.toFixed(2);
const r2 = (v) => Number(num(v).toFixed(2));
const str = (v) => (v === null || v === undefined ? "" : String(v));
// value can be an id or an object with an id
const idOf = (v) => (v && typeof v === "object" ? v.id : v);

const joinLabel = (code, name) =>
  `${code || ""}${code && name ? " - " : ""}${name || ""}`;

const toLocationOption = (l) => ({
  value: String(l.id),
  label: joinLabel(l.locationId, l.locationName),
});

const toMachineOption = (m) => ({
  value: String(m.id),
  label: joinLabel(m.machineInstrumentNo, m.machineInstrumentName),
});

const normalizeApproved = (v) => {
  const s = String(v ?? "").toLowerCase();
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

// Pulls the record out of getMachineHourRateById
const parseRecord = (response) => {
  const map =
    response?.paramObjectsMap || response?.data?.paramObjectsMap || {};

  let record =
    map.machineHourRateVO ||
    map.machineHourRateVOs ||
    map.machineHourRate ||
    Object.values(map).find((v) => v && typeof v === "object");

  if (Array.isArray(record)) record = record[0];

  return record || null;
};

// All calculated values live here so the formulas are easy to adjust.
const calculate = (f) => {
  const operatingHoursPerAnnum =
    num(f.operatingHoursPerDay) * num(f.noOfWorkingDays);
  const life = num(f.assetLife);

  // Depreciation: replacement cost spread over the asset life
  const imputedDepreciation = life > 0 ? num(f.replacementCost) / life : 0;
  // Interest, insurance and maintenance: percentage of the machine's purchase cost, per annum
  const imputedInterestAmount =
    (num(f.costOfPurchase) * num(f.imputedInterestPct)) / 100;
  const insuranceCost = (num(f.costOfPurchase) * num(f.insuranceRatePct)) / 100;
  const imputedMaintenanceCostPerAnnum =
    (num(f.costOfPurchase) * num(f.imputedMaintenancePct)) / 100;

  // Energy: power consumption (KW/H) x cost of energy per hour = cost per operating hour
  const imputedEnergyCostPerHour =
    num(f.powerConsumption) * num(f.costOfEnergyPerHour);
  const imputedEnergyCostPerAnnum =
    imputedEnergyCostPerHour * operatingHoursPerAnnum;

  const machineCostPerAnnum =
    imputedDepreciation +
    imputedInterestAmount +
    insuranceCost +
    imputedMaintenanceCostPerAnnum +
    imputedEnergyCostPerAnnum +
    num(f.imputedCostOfRoom);

  const machineHourRate =
    operatingHoursPerAnnum > 0
      ? machineCostPerAnnum / operatingHoursPerAnnum
      : 0;
  const imputedSurchargeRate =
    (machineHourRate * num(f.imputedSurchargePct)) / 100;
  const machineHourRateWithSurcharge = machineHourRate + imputedSurchargeRate;

  return {
    operatingHoursPerAnnum,
    imputedDepreciation,
    imputedInterestAmount,
    insuranceCost,
    imputedMaintenanceCostPerAnnum,
    imputedEnergyCostPerHour,
    imputedEnergyCostPerAnnum,
    machineCostPerAnnum,
    machineHourRate,
    imputedSurchargeRate,
    machineHourRateWithSurcharge,
  };
};

const emptyForm = {
  plantId: "",
  mcCostId: "",
  machineName: "",
  date: "",
  machineLocation: "",
  costOfPurchase: "",
  assetLife: "",
  replacementCost: "",
  imputedInterestPct: "",
  powerConsumption: "",
  imputedCostOfRoom: "",
  operatingHoursPerDay: "",
  noOfWorkingDays: "",
  imputedMaintenancePct: "",
  costOfEnergyPerHour: "",
  insuranceRatePct: "",
  machineOccupiedArea: "",
  costOfGeneralMc: "",
  imputedSurchargePct: "",
  approved: "",
};

const MachineHourRateMasterForm = ({ data, onBack }) => {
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

  // Plant Id defaults to the logged-in branch
  const [form, setForm] = useState({
    ...emptyForm,
    plantId: branchId || "",
    date: formatDate(),
  });

  const [branchList, setBranchList] = useState([]);
  const [locationList, setLocationList] = useState([]);
  const [machineList, setMachineList] = useState([]); // raw machine master rows
  // saved machine/location that are not in the active lists stay selectable on edit
  const [extraMachine, setExtraMachine] = useState(null);
  const [extraLocation, setExtraLocation] = useState(null);

  /* ---------------- LOAD DROPDOWNS ---------------- */

  useEffect(() => {
    if (!orgId) {
      console.warn("Dropdowns not loaded: orgId missing in localStorage");
      return;
    }

    let cancelled = false;

    const loadAll = async () => {
      try {
        const branches = await machineHourRateAPI.getBranchByOrgId(orgId);
        if (!cancelled) {
          setBranchList(
            branches.filter((b) => b.active === "Active" || b.active === true),
          );
        }
      } catch (err) {
        console.error("Failed to load Plants:", err);
        if (!cancelled) addToast("Failed to load Plants", "error");
      }

      try {
        // orgId and branchId come straight from localStorage
        const locs = await machineHourRateAPI.getLocationByOrgId(
          branchId,
          orgId,
        );
        if (!cancelled) {
          setLocationList(
            locs.filter((l) => l.active === "Active" || l.active === true),
          );
        }
      } catch (err) {
        console.error("Failed to load Locations:", err);
        if (!cancelled) addToast("Failed to load Locations", "error");
      }

      try {
        const machines = await machineHourRateAPI.getMachineMasterByOrgId(
          branchId,
          orgId,
        );
        if (!cancelled) {
          setMachineList(machines.filter((m) => m.active !== false));
        }
      } catch (err) {
        console.error("Failed to load Machines:", err);
        if (!cancelled) addToast("Failed to load Machines", "error");
      }
    };

    loadAll();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------------- LOAD DOC ID (NEW) ---------------- */

  useEffect(() => {
    if (data?.id || !orgId) return;

    let cancelled = false;

    const loadDocId = async () => {
      try {
        const docId = await machineHourRateAPI.getMachineHourRateDocId(
          financialYear,
          orgId,
        );
        if (!cancelled && docId) {
          setForm((prev) => ({ ...prev, mcCostId: docId }));
        }
      } catch (err) {
        console.error("Failed to load M/C Cost Id:", err);
      }
    };

    loadDocId();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.id]);

  /* ---------------- LOAD RECORD FOR EDIT ---------------- */

  const applyRecord = (record) => {
    if (!record) return;

    setRecordId(record.id ?? null);
    setIsActive(record.active === "Active" || record.active === true);
    if (record.branchCode) setBranchCode(record.branchCode);

    const machineObj =
      record.machineName && typeof record.machineName === "object"
        ? record.machineName
        : null;
    const locationObj =
      record.machineLocation && typeof record.machineLocation === "object"
        ? record.machineLocation
        : null;

    const machineId = idOf(record.machineName);
    const locationId = idOf(record.machineLocation);

    if (machineId) {
      setExtraMachine({
        value: str(machineId),
        label: machineObj
          ? joinLabel(
              machineObj.machineInstrumentNo,
              machineObj.machineInstrumentName,
            )
          : `Machine ${machineId}`,
      });
    }
    if (locationId) {
      setExtraLocation({
        value: str(locationId),
        label: locationObj?.locationName || `Location ${locationId}`,
      });
    }

    // power consumption is not stored by the backend; it is a machine property.
    // The machine effect below refills it. This is only a fallback.
    const energyPerHour = num(record.imputedEnergyCostsPerHour);
    const energyRate = num(record.costOfEnergyPerHour);
    const derivedPower =
      energyRate > 0 ? String(energyPerHour / energyRate) : "";

    setForm({
      plantId: str(idOf(record.branch ?? record.branchId)),
      mcCostId: record.docId || record.machineHourRateDocId || "",
      machineName: str(machineId),
      date: formatDate(record.docDate),
      machineLocation: str(locationId),
      costOfPurchase: str(record.costOfPurchaseForMachine),
      assetLife: str(record.assetDepreciationRangeInYear),
      replacementCost: str(record.replacementCostForMachine),
      imputedInterestPct: str(record.imputedInterestPercent),
      powerConsumption: derivedPower,
      imputedCostOfRoom: str(record.imputedCostOfRoomDepreciationFor),
      operatingHoursPerDay: str(record.operatingHoursPerDay),
      noOfWorkingDays: str(record.noOfWorkingDays),
      imputedMaintenancePct: str(record.imputedMaintenanceCostPercent),
      costOfEnergyPerHour: str(record.costOfEnergyPerHour),
      insuranceRatePct: str(record.insuranceRate),
      machineOccupiedArea: str(record.machineOccupiedArea),
      costOfGeneralMc: str(record.costOfGeneralMC),
      imputedSurchargePct: str(record.imputedSurchargePercent),
      approved: normalizeApproved(record.approved),
    });
  };

  useEffect(() => {
    if (!data?.id) return;

    let cancelled = false;

    const load = async () => {
      setIsLoading(true);
      try {
        const response = await machineHourRateAPI.getMachineHourRateById(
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
        console.error("Failed to load Machine Hour Rate:", err);
        addToast("Failed to load Machine Hour Rate", "error");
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

  /* ---------------- POWER CONSUMPTION FROM MACHINE MASTER ---------------- */

  useEffect(() => {
    if (!form.machineName) return;

    const machine = machineList.find(
      (m) => String(m.id) === String(form.machineName),
    );
    if (!machine) return;

    const power = String(machine.powerConsumption ?? 0);
    setForm((prev) =>
      prev.powerConsumption === power
        ? prev
        : { ...prev, powerConsumption: power },
    );
  }, [form.machineName, machineList]);

  /* ---------------- OPTIONS ---------------- */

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

  const machineOptions = machineList.map(toMachineOption);
  if (
    extraMachine &&
    !machineOptions.some((o) => o.value === extraMachine.value)
  ) {
    machineOptions.push(extraMachine);
  }

  const locationOptions = locationList.map(toLocationOption);
  if (
    extraLocation &&
    !locationOptions.some((o) => o.value === extraLocation.value)
  ) {
    locationOptions.push(extraLocation);
  }

  /* ---------------- HANDLERS ---------------- */

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }

    if (name === "machineName") {
      // picking a machine also suggests its own location (can still be changed)
      const machine = machineList.find((m) => String(m.id) === String(value));
      const machineLocId = machine?.location?.id;

      if (machineLocId) {
        setExtraLocation({
          value: String(machineLocId),
          label: machine.location.locationName || `Location ${machineLocId}`,
        });
      }

      setForm((prev) => ({
        ...prev,
        machineName: value,
        machineLocation: machineLocId
          ? String(machineLocId)
          : prev.machineLocation,
      }));
      return;
    }

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const calc = calculate(form);

  /* ---------------- VALIDATION ---------------- */

  const validate = () => {
    const errors = {};

    if (!form.plantId) errors.plantId = "Plant Id is required";
    if (!form.machineName) errors.machineName = "Machine Name is required";

    // the rate divides by life and by operating hours, so both must be real
    if (!form.assetLife || num(form.assetLife) <= 0) {
      errors.assetLife = "Must be greater than 0";
    }

    if (!form.operatingHoursPerDay || num(form.operatingHoursPerDay) <= 0) {
      errors.operatingHoursPerDay = "Must be greater than 0";
    } else if (num(form.operatingHoursPerDay) > 24) {
      errors.operatingHoursPerDay = "Cannot exceed 24 hours";
    }

    if (!form.noOfWorkingDays || num(form.noOfWorkingDays) <= 0) {
      errors.noOfWorkingDays = "Must be greater than 0";
    } else if (num(form.noOfWorkingDays) > 366) {
      errors.noOfWorkingDays = "Cannot exceed 366 days";
    }

    ["imputedInterestPct", "insuranceRatePct", "imputedMaintenancePct"].forEach(
      (k) => {
        if (form[k] !== "" && num(form[k]) > 100) {
          errors[k] = "Cannot exceed 100%";
        }
      },
    );

    [
      "costOfPurchase",
      "replacementCost",
      "imputedInterestPct",
      "insuranceRatePct",
      "imputedMaintenancePct",
      "imputedCostOfRoom",
      "costOfGeneralMc",
      "costOfEnergyPerHour",
      "machineOccupiedArea",
      "imputedSurchargePct",
    ].forEach((k) => {
      if (!errors[k] && form[k] !== "" && num(form[k]) < 0) {
        errors[k] = "Cannot be negative";
      }
    });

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
      branch: Number(form.plantId),
      branchCode: selectedBranch?.branchCode || branchCode,
      orgId: orgId ? Number(orgId) : 0,
      createdBy: userName,
      financialYear,

      machineName: Number(form.machineName),
      machineLocation: form.machineLocation
        ? Number(form.machineLocation)
        : undefined,
      machineOccupiedArea: r2(form.machineOccupiedArea),

      costOfPurchaseForMachine: r2(form.costOfPurchase),
      replacementCostForMachine: r2(form.replacementCost),
      assetDepreciationRangeInYear: parseInt(form.assetLife, 10),
      imputedDepreciation: r2(calc.imputedDepreciation),

      imputedInterestPercent: r2(form.imputedInterestPct),
      imputedInterestAmount: r2(calc.imputedInterestAmount),
      insuranceRate: r2(form.insuranceRatePct),
      insuranceCost: r2(calc.insuranceCost),
      imputedMaintenanceCostPercent: r2(form.imputedMaintenancePct),
      imputedMaintenanceCostAmount: r2(calc.imputedMaintenanceCostPerAnnum),
      imputedMaintenanceCostPerAnnum: r2(calc.imputedMaintenanceCostPerAnnum),

      imputedCostOfRoomDepreciationFor: r2(form.imputedCostOfRoom),
      costOfGeneralMC: r2(form.costOfGeneralMc),

      operatingHoursPerDay: r2(form.operatingHoursPerDay),
      noOfWorkingDays: parseInt(form.noOfWorkingDays, 10),
      assumingOperatingHoursPerAnnum: r2(calc.operatingHoursPerAnnum),

      costOfEnergyPerHour: r2(form.costOfEnergyPerHour),
      imputedEnergyCostsPerHour: r2(calc.imputedEnergyCostPerHour),
      imputedEnergyCostPerAnnum: r2(calc.imputedEnergyCostPerAnnum),

      machineCostPerAnnum: r2(calc.machineCostPerAnnum),
      machineHourRate: r2(calc.machineHourRate),
      imputedSurchargePercent: r2(form.imputedSurchargePct),
      imputedSurchargeRate: r2(calc.imputedSurchargeRate),
      machineHourRateIncludingSurcharge: r2(calc.machineHourRateWithSurcharge),
    };

    try {
      const response =
        await machineHourRateAPI.createUpdateMachineHourRate(payload);

      if (response?.status === false || response?.statusFlag === "Error") {
        const msg =
          response?.paramObjectsMap?.errorMessage ||
          response?.paramObjectsMap?.message ||
          response?.errors?.[0]?.longMessage ||
          "Failed to save Machine Hour Rate Master";
        addToast(msg, "error");
        return;
      }

      addToast(
        response?.paramObjectsMap?.message ||
          (recordId
            ? "Machine Hour Rate Master Updated Successfully!"
            : "Machine Hour Rate Master Saved Successfully!"),
        "success",
      );
      onBack();
    } catch (err) {
      const msg =
        err?.response?.data?.paramObjectsMap?.errorMessage ||
        err?.response?.data?.paramObjectsMap?.message ||
        err?.message ||
        "Failed to save Machine Hour Rate Master";
      addToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const noop = () => {};

  // Helpers to keep the grid readable
  const input = (label, name, extra = {}) => (
    <Field
      label={label}
      name={name}
      type="number"
      step="0.01"
      min="0"
      value={form[name]}
      onChange={handleChange}
      error={fieldErrors[name]}
      placeholder="0.00"
      {...extra}
    />
  );
  const derived = (label, value) => (
    <Field
      label={label}
      name={label}
      value={fmt(value)}
      onChange={noop}
      disabled
    />
  );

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
            ? "Edit Machine Hour Rate Master"
            : "Add Machine Hour Rate Master"}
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
            label="M/C Cost Id"
            name="mcCostId"
            value={form.mcCostId || "Auto"}
            onChange={noop}
            disabled
          />
          <Field
            type="select"
            label="Machine Name"
            name="machineName"
            value={form.machineName}
            onChange={handleChange}
            error={fieldErrors.machineName}
            required
            options={machineOptions}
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
            label="Machine Location"
            name="machineLocation"
            value={form.machineLocation}
            onChange={handleChange}
            options={locationOptions}
          />
          {input("Machine Occupied Area(Sq/Ft)", "machineOccupiedArea")}
          {input("Cost of Purchase for Machine", "costOfPurchase")}
          {input("Replacement Cost For Machine", "replacementCost")}

          {input("Asset Depreciation Range In Year(Life Cycle)", "assetLife", {
            step: "1",
            required: true,
          })}
          {input("Imputed Interest%", "imputedInterestPct")}
          {input("Insurance Rate%", "insuranceRatePct")}
          {input("Imputed Maintenance Cost %", "imputedMaintenancePct")}

          {input("Imputed Cost of Room/Depreciation For", "imputedCostOfRoom")}
          {input("Cost of General M/C", "costOfGeneralMc")}
          {input("Operating Hours/Day", "operatingHoursPerDay", {
            required: true,
          })}
          {input("No. of Working Days", "noOfWorkingDays", {
            step: "1",
            required: true,
          })}

          {derived(
            "Assuming Operating Hours/Annum",
            calc.operatingHoursPerAnnum,
          )}
          {/* comes from the selected machine's master record */}
          <Field
            label="Power Consumption(KW/H)"
            name="powerConsumption"
            value={form.powerConsumption || "0"}
            onChange={noop}
            disabled
          />
          {input("Cost of Energy Per Hour", "costOfEnergyPerHour")}
          {derived("Imputed Energy Costs/Hour", calc.imputedEnergyCostPerHour)}

          {derived("Imputed Depreciation", calc.imputedDepreciation)}
          {derived("Imputed Interest Amount", calc.imputedInterestAmount)}
          {derived("Insurance Cost", calc.insuranceCost)}
          {derived(
            "Imputed Maintenance Cost Per Annum",
            calc.imputedMaintenanceCostPerAnnum,
          )}

          {derived(
            "Imputed Energy Cost Per Annum",
            calc.imputedEnergyCostPerAnnum,
          )}
          {derived("Machine Cost Per Annum", calc.machineCostPerAnnum)}
          {derived("Machine Hour Rate", calc.machineHourRate)}
          {input("Imputed Surcharge %", "imputedSurchargePct")}

          {derived("Imputed Surcharge Rate", calc.imputedSurchargeRate)}
          {derived(
            "Machine Hour Rate Including Surcharge",
            calc.machineHourRateWithSurcharge,
          )}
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

export default MachineHourRateMasterForm;
