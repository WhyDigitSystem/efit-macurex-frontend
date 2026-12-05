// lcMaterialReturnAPI.js
// Labour Charges — LC Material Return
import apiClient from "../apiClient";

const BASE = "/api/lcinvoice";

const lcMaterialReturnAPI = {
  /* ------------------------- CRUD ------------------------- */

  // List — Response: paramObjectsMap.lcMaterialReturnVO[]
  getLCMaterialReturnByOrgId: async (branch, orgId) => {
    try {
      const res = await apiClient.get(`${BASE}/getLCMaterialReturnByOrgId`, {
        params: { branch, orgId },
      });
      return res?.paramObjectsMap?.lcMaterialReturnVO || [];
    } catch (error) {
      console.error("Error fetching LC Material Return records:", error);
      throw error;
    }
  },

  // Get by ID — Response: paramObjectsMap.lcMaterialReturnVO
  getLCMaterialReturnById: async (id) => {
    try {
      const res = await apiClient.get(`${BASE}/getLCMaterialReturnById`, {
        params: { id },
      });
      return res?.paramObjectsMap?.lcMaterialReturnVO || null;
    } catch (error) {
      console.error("Error fetching LC Material Return by ID:", error);
      throw error;
    }
  },

  // Auto-generated Doc No — Response: paramObjectsMap.docId
  getLCMaterialReturnDocId: async (financialYear, orgId) => {
    try {
      const res = await apiClient.get(`${BASE}/getLCMaterialReturnDocId`, {
        params: { financialYear, orgId },
      });
      return res?.paramObjectsMap?.docId || "";
    } catch (error) {
      console.error("Error fetching LC Material Return Doc ID:", error);
      throw error;
    }
  },

  // Create / Update
  createUpdateLCMaterialReturn: async (payload) => {
    try {
      const res = await apiClient.put(
        `${BASE}/createUpdateLCMaterialReturn`,
        payload,
      );
      return res;
    } catch (error) {
      console.error("Error saving LC Material Return:", error);
      throw error;
    }
  },

  /* ------------------------- Dropdowns ------------------------- */

  // Customer — Response: paramObjectsMap.customerList[]
  getCustomers: async (branch, orgId) => {
    try {
      const res = await apiClient.get("/api/partyMaster/getCustomerByOrgId", {
        params: { branch, orgId },
      });
      return res?.paramObjectsMap?.customerList || [];
    } catch (error) {
      console.error("Error fetching customers:", error);
      throw error;
    }
  },

  // Item — Response: paramObjectsMap.itemMasterVO[]
  getItems: async (branchId, orgId) => {
    try {
      const res = await apiClient.get("/api/itemMaster/getItemMasterByOrgId", {
        params: { branchId, orgId },
      });
      return res?.paramObjectsMap?.itemMasterVO || [];
    } catch (error) {
      console.error("Error fetching items:", error);
      throw error;
    }
  },

  // Currency — Response: paramObjectsMap.currencyVO[]
  getCurrencies: async (orgId) => {
    try {
      const res = await apiClient.get("/api/commonmaster/currency", {
        params: { orgid: orgId },
      });
      return res?.paramObjectsMap?.currencyVO || [];
    } catch (error) {
      console.error("Error fetching currencies:", error);
      throw error;
    }
  },

  // Location — Response: paramObjectsMap.transportList[]
  getLocations: async (branch, orgId) => {
    try {
      const res = await apiClient.get("/api/commonmaster/getLocationByOrgId", {
        params: { branch, orgId },
      });
      return res?.paramObjectsMap?.transportList || [];
    } catch (error) {
      console.error("Error fetching locations:", error);
      throw error;
    }
  },
};

export default lcMaterialReturnAPI;
