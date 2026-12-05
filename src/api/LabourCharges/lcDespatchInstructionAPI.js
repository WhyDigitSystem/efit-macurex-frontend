import apiClient from "../apiClient";

const BASE = "/api/lcinvoice";

// The backend returns HTTP 200 even on failure, so check status in the body
const unwrap = (response) => {
  const body = response?.data ?? response;
  if (body?.status === false || body?.statusFlag === "Error") {
    const map = body?.paramObjectsMap || {};
    throw new Error(map.errorMessage || map.message || "Request failed");
  }
  return body?.paramObjectsMap || {};
};

const lcDespatchInstructionAPI = {
  createUpdateLCDespatchInstruction: async (dto) =>
    unwrap(
      await apiClient.put(`${BASE}/createUpdateLCDespatchInstruction`, dto),
    ),

  getLCDespatchById: async (id) => {
    const map = unwrap(
      await apiClient.get(`${BASE}/getLCDespatchById`, { params: { id } }),
    );
    const vo = map.lcDespatchResponseVO || map.lcDespatchInstructionVO;
    return Array.isArray(vo) ? vo[0] : vo;
  },

  getLCDespatchByOrgId: async (branch, orgId) => {
    const map = unwrap(
      await apiClient.get(`${BASE}/getLCDespatchByOrgId`, {
        params: { branch, orgId },
      }),
    );
    return map.lcDespatchResponseVO || [];
  },

  getLCDespatchDocId: async (financialYear, orgId) => {
    const map = unwrap(
      await apiClient.get(`${BASE}/getLCDespatchDocId`, {
        params: { financialYear, orgId },
      }),
    );
    const key = Object.keys(map).find((k) => /docid$/i.test(k));
    return key ? map[key] : "";
  },

  getCustomers: async (branch, orgId) => {
    const map = unwrap(
      await apiClient.get(`/api/partyMaster/getCustomerByOrgId`, {
        params: { branch, orgId },
      }),
    );
    return map.customerList || [];
  },

  // The backend returns the locations under the key "transportList"
  getLocations: async (branch, orgId) => {
    const map = unwrap(
      await apiClient.get(`/api/commonmaster/getLocationByOrgId`, {
        params: { branch, orgId },
      }),
    );
    return map.transportList || [];
  },

  getUnits: async (orgId) => {
    const map = unwrap(
      await apiClient.get(`/api/commonmaster/getUnitMasterByOrgId`, {
        params: { orgId },
      }),
    );
    return map.unitMasterList || [];
  },
};

export default lcDespatchInstructionAPI;
