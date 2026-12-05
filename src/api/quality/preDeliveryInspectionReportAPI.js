// preDeliveryInspectionReportAPI.js
import apiClient from "../apiClient";

const preDeliveryInspectionReportAPI = {
  // Get Pre-Delivery Inspection Reports by Organization ID (list)
  getPreDeliveryInspectionReportByOrgId: async (orgId, branch) => {
    try {
      const res = await apiClient.get(
        `/api/productionEntry/getPreDeliveryInspectionByOrgId?branch=${branch}&orgId=${orgId}`,
      );
      return res?.paramObjectsMap?.preDeliveryInspectionResponseVO || [];
    } catch (error) {
      console.error("Error fetching pre-delivery inspection reports:", error);
      throw error;
    }
  },

  // Get Pre-Delivery Inspection Report by ID
  getPreDeliveryInspectionReportById: async (id) => {
    try {
      const res = await apiClient.get(
        `/api/productionEntry/getPreDeliveryInspectionById?id=${id}`,
      );
      return res?.paramObjectsMap?.preDeliveryInspectionResponseVO || null;
    } catch (error) {
      console.error("Error fetching pre-delivery inspection report by ID:", error);
      throw error;
    }
  },

  // Create / Update
  createUpdatePreDeliveryInspectionReport: async (payload) => {
    try {
      const res = await apiClient.put(
        "/api/productionEntry/createUpdatePreDeliveryInspection",
        payload,
      );
      return res;
    } catch (error) {
      console.error("Error saving pre-delivery inspection report:", error);
      throw error;
    }
  },

  // Doc id
  getPreDeliveryInspectionDocId: async (financialYear, orgId) => {
    try {
      const res = await apiClient.get(
        `/api/productionEntry/getPreDeliveryInspectionDocId?financialYear=${financialYear}&orgId=${orgId}`,
      );
      return res?.paramObjectsMap?.preDeliveryInspectionDocId || "";
    } catch (error) {
      console.error("Error fetching pre-delivery inspection doc id:", error);
      throw error;
    }
  },
};

export default preDeliveryInspectionReportAPI;