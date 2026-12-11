import apiClient from "../apiClient";

const BASE = "/api/lcinvoice";

const lcDeliveryScheduleAPI = {
  getLCDeliveryScheduleByOrgId: async (branch, orgId) => {
    try {
      const res = await apiClient.get(`${BASE}/getLCDeliveryScheduleByOrgId`, {
        params: { branch, orgId },
      });
      return res?.paramObjectsMap?.lcDeliveryScheduleResponseVO || [];
    } catch (error) {
      console.error("Error fetching LC Delivery Schedule records:", error);
      throw error;
    }
  },

  getLCDeliveryScheduleById: async (id) => {
    try {
      const res = await apiClient.get(`${BASE}/getLCDeliveryScheduleById`, {
        params: { id },
      });
      return res?.paramObjectsMap?.lcDeliveryScheduleResponseVO || null;
    } catch (error) {
      console.error("Error fetching LC Delivery Schedule by ID:", error);
      throw error;
    }
  },

  getLCDeliveryScheduleDocId: async (financialYear, orgId) => {
    try {
      const res = await apiClient.get(`${BASE}/getLCDeliveryScheduleDocId`, {
        params: { financialYear, orgId },
      });
      return res?.paramObjectsMap?.docId || "";
    } catch (error) {
      console.error("Error fetching LC Delivery Schedule Doc ID:", error);
      throw error;
    }
  },

  createUpdateLCDeliverySchedule: async (payload) => {
    try {
      const res = await apiClient.put(
        `${BASE}/createUpdateLCDeliverySchedule`,
        payload,
      );
      return res;
    } catch (error) {
      console.error("Error saving LC Delivery Schedule:", error);
      throw error;
    }
  },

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

  getUnits: async (orgId) => {
    try {
      const res = await apiClient.get("/api/commonmaster/getUnitMasterByOrgId", {
        params: { orgId },
      });
      return res?.paramObjectsMap?.unitMasterList || [];
    } catch (error) {
      console.error("Error fetching units:", error);
      throw error;
    }
  },
};

export default lcDeliveryScheduleAPI;
