import apiClient from "./apiClient";

const unwrap = (response) => response?.data ?? response;

const NUMERIC_FIELDS = [
  "adminOverHead",
  "buildingDepreciationRate",
  "commissionPercentage",
  "consumablesCost",
  "directSpecialManufacturingCost",
  "distributionOverHead",
  "imputedInterest",
  "imputedMaintenanceCost",
  "imputedSurcharge",
  "indirectProductionCost",
  "insuranceRate",
];

const toNumber = (v) => (v === "" || v == null ? 0 : Number(v));

const errorMessageOf = (data, fallback) =>
  data?.paramObjectsMap?.errorMessage ||
  data?.errors?.[0]?.shortMessage ||
  data?.paramObjectsMap?.message ||
  fallback;

// Indian financial year (Apr-Mar). Backend expects the start year, e.g. "2026" -> 26-27
export const getCurrentFinancialYear = () => {
  const now = new Date();
  return String(
    now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1,
  );
};

// Backend may send active as boolean or "Active" / "Inactive"
const toActive = (value) => value !== false && value !== "Inactive";

// Finds the record id: "id", or a name like "costRateMasterId"
const findId = (vo) => {
  if (vo.id) return vo.id;
  const key = Object.keys(vo).find(
    (k) => /^cost\w*id$/i.test(k) && !/docid/i.test(k),
  );
  return key ? vo[key] : undefined;
};

// Backend record -> UI row/form shape
export const normalizeCostRate = (vo = {}) => ({
  id: findId(vo),
  docId: vo.docId || "",
  costDescription: vo.costDescription || "",
  date: vo.docDate || vo.date || "",
  financialYear: vo.financialYear || "",
  active: toActive(vo.active),
  costOfEnergyPerHour: vo.costOfEnergy ?? vo.costOfEnergyPerHour ?? "",
  handlingCharges: vo.handling_charges ?? vo.handlingCharges ?? "",
  ...Object.fromEntries(NUMERIC_FIELDS.map((f) => [f, vo[f] ?? ""])),
});

// UI form -> backend DTO (note the backend's own field names)
const toDTO = (form, { orgId, createdBy, financialYear }) => ({
  // id is sent only on update; create has no id key at all
  ...(Number(form.id) > 0 && { id: Number(form.id) }),
  orgId: Number(orgId),
  createdBy,
  financialYear,
  active: Boolean(form.active),
  costDescription: form.costDescription.trim(),
  costOfEnergy: toNumber(form.costOfEnergyPerHour),
  handling_charges: toNumber(form.handlingCharges),
  ...Object.fromEntries(NUMERIC_FIELDS.map((f) => [f, toNumber(form[f])])),
});

const costRateMasterAPI = {
  createUpdateCostRateMaster: async (form, ctx) => {
    try {
      const response = await apiClient.put(
        "/api/lcinvoice/createUpdateCostRateMaster",
        toDTO(form, ctx),
      );
      const data = unwrap(response);
      if (data?.status === false) {
        throw new Error(
          errorMessageOf(data, "Failed to save Cost Rate Master"),
        );
      }
      return data;
    } catch (error) {
      console.error(
        "Error saving cost rate master:",
        error?.response?.data || error,
      );
      throw error;
    }
  },

  getCostRateMasterById: async (id) => {
    try {
      const response = await apiClient.get(
        "/api/lcinvoice/getCostRateMasterById",
        { params: { id } },
      );
      const data = unwrap(response);
      if (data?.status === false) {
        throw new Error(errorMessageOf(data, "Cost Rate Master not found"));
      }
      const pm = data?.paramObjectsMap || {};
      const payload = Object.values(pm).find((v) => v && typeof v === "object");
      const record = Array.isArray(payload) ? payload[0] : payload;
      if (!record) throw new Error("Cost Rate Master not found");
      return normalizeCostRate(record);
    } catch (error) {
      console.error(
        "Error fetching cost rate master:",
        error?.response?.data || error,
      );
      throw error;
    }
  },

  getCostRateMasterByOrgId: async (orgId) => {
    try {
      const response = await apiClient.get(
        "/api/lcinvoice/getCostRateMasterByOrgId",
        { params: { orgId } },
      );
      const data = unwrap(response);
      // "Not Found" comes back as status:false with HTTP 200 -> empty list
      if (data?.status === false) return [];
      const pm = data?.paramObjectsMap || {};
      const list = Object.values(pm).find(Array.isArray) || [];
      return list.map(normalizeCostRate);
    } catch (error) {
      console.error(
        "Error fetching cost rate masters:",
        error?.response?.data || error,
      );
      throw error;
    }
  },

  getCostRateMasterDocId: async (financialYear, orgId) => {
    try {
      const response = await apiClient.get(
        "/api/lcinvoice/getCostRateMasterDocId",
        { params: { financialYear, orgId } },
      );
      const pm = unwrap(response)?.paramObjectsMap || {};
      // Accept docId, invoiceDocId, costRateMasterDocId, etc.
      const key = Object.keys(pm).find((k) => /docid/i.test(k));
      return key ? pm[key] || "" : "";
    } catch (error) {
      console.error(
        "Error fetching cost rate master doc id:",
        error?.response?.data || error,
      );
      throw error;
    }
  },
};

export default costRateMasterAPI;
