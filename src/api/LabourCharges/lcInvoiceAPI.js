// lcInvoiceAPI.js
// Labour Charges — LC Invoice (Tax Invoice)
import apiClient from "../apiClient";

const BASE = "/api/lcinvoice";

const lcInvoiceAPI = {
  /* ------------------------- CRUD ------------------------- */

  // List — Response: paramObjectsMap.lcInvoiceResponseVO[]
  getLCInvoiceByOrgId: async (branch, orgId) => {
    try {
      const res = await apiClient.get(`${BASE}/getLCInvoiceByOrgId`, {
        params: { branch, orgId },
      });
      return res?.paramObjectsMap?.lcInvoiceResponseVO || [];
    } catch (error) {
      console.error("Error fetching LC Invoice records:", error);
      throw error;
    }
  },

  // Get by ID — Response: paramObjectsMap.lcInvoiceVO
  getLCInvoiceById: async (id) => {
    try {
      const res = await apiClient.get(`${BASE}/getLCInvoiceById`, {
        params: { id },
      });
      return res?.paramObjectsMap?.lcInvoiceVO || null;
    } catch (error) {
      console.error("Error fetching LC Invoice by ID:", error);
      throw error;
    }
  },

  // Create / Update — PUT, body: lcInvoiceDTO
  createUpdateLCInvoice: async (payload) => {
    try {
      const res = await apiClient.put(`${BASE}/createUpdateLCInvoice`, payload);
      return res;
    } catch (error) {
      console.error("Error saving LC Invoice:", error);
      throw error;
    }
  },

  // Get next LC Invoice Doc No — Response: paramObjectsMap.lcInvoiceDocId
  getLCInvoiceDocId: async (financialYear, orgId) => {
    try {
      const res = await apiClient.get(`${BASE}/getLCInvoiceDocId`, {
        params: { financialYear, orgId },
      });
      return res?.paramObjectsMap?.lcInvoiceDocId || "";
    } catch (error) {
      console.error("Error fetching LC Invoice doc id:", error);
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

  // Unit — Response: paramObjectsMap.unitMasterList[]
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

  // Department — Response: paramObjectsMap.departmentVO[]
  getDepartments: async (orgId) => {
    try {
      const res = await apiClient.get(
        `/api/efitmaster/getAllDepartmentByOrgId?orgId=${orgId}`,
      );
      return res?.paramObjectsMap?.departmentVO || [];
    } catch (error) {
      console.error("Error fetching departments:", error);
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

  // Tax Definition — Response: paramObjectsMap.taxList[]
  getTaxDefinitions: async (branch, orgId) => {
    try {
      const res = await apiClient.get(
        `/api/commonmaster/getTaxDefinitionByOrgId?branch=${branch}&orgId=${orgId}`,
      );
      return res?.paramObjectsMap?.taxList || [];
    } catch (error) {
      console.error("Error fetching tax definitions:", error);
      throw error;
    }
  },

  // Production Schedule Order (for Schedule No. dropdown)
  // Response: paramObjectsMap.productionScheduleOrderResponseVO[]
  getProductionScheduleOrders: async (branch, orgId) => {
    try {
      const res = await apiClient.get(
        "/api/purchaseOrder/getProductionScheduleOrderByOrgId",
        { params: { branch, orgId } },
      );
      return (
        res?.paramObjectsMap?.productionScheduleOrderResponseVO || []
      );
    } catch (error) {
      console.error("Error fetching production schedule orders:", error);
      throw error;
    }
  },

  // Material Indent (Production) — Response: paramObjectsMap.materialIndentForProductionResponseVO[]
  getMaterialIndents: async (branch, orgId) => {
    try {
      const res = await apiClient.get(
        "/api/purchaseOrder/getMaterialIndentForProductionByOrgId",
        { params: { branch, orgId } },
      );
      return (
        res?.paramObjectsMap?.materialIndentForProductionResponseVO || []
      );
    } catch (error) {
      console.error("Error fetching material indents:", error);
      throw error;
    }
  },
};

export default lcInvoiceAPI;
