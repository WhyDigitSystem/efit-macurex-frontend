import apiClient from "./apiClient";

const locationCostMasterAPI = {
  /* ================================================================
     CREATE / UPDATE LOCATION COST MASTER
  ================================================================ */

  createUpdateLocationCostMaster: async (locationCostMasterDTO) => {
    try {
      const response = await apiClient.put(
        `/api/lcinvoice/createUpdateLocationCostMaster`,
        locationCostMasterDTO,
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error saving location cost master:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET LOCATION COST MASTER BY ID
  ================================================================ */

  getLocationCostMasterById: async (id) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getLocationCostMasterById`,
        {
          params: { id },
        },
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error fetching location cost master:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET LOCATION COST MASTERS BY BRANCH + ORG
  ================================================================ */

  getLocationCostMasterByOrgId: async (branch, orgId) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getLocationCostMasterByOrgId`,
        {
          params: { branch, orgId },
        },
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error fetching location cost masters:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET LOCATION COST MASTER DOCUMENT NUMBER
  ================================================================ */

  getLocationCostMasterDocId: async (financialYear, orgId) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getLocationCostMasterDocId`,
        {
          params: { financialYear, orgId },
        },
      );

      const data = response?.data ?? response;

      return data?.paramObjectsMap?.invoiceDocId || "";
    } catch (error) {
      console.error(
        "Error fetching location cost master doc id:",
        error?.response?.data || error,
      );

      throw error;
    }
  },
  /* ================================================================
     LOCATIONS (DROPDOWN)
  ================================================================ */

  getLocationByOrgId: async (branch, orgId) => {
    try {
      const response = await apiClient.get(
        `/api/commonmaster/getLocationByOrgId`,
        {
          params: { branch, orgId },
        },
      );

      const data = response?.data ?? response;

      return data?.paramObjectsMap?.transportList || [];
    } catch (error) {
      console.error(
        "Error fetching locations:",
        error?.response?.data || error,
      );

      throw error;
    }
  },
  /* ================================================================
     BRANCHES / PLANTS (DROPDOWN)
  ================================================================ */

  getBranchByOrgId: async (orgId) => {
    try {
      const response = await apiClient.get(
        `/api/commonmaster/getBranchByOrgId`,
        {
          params: { orgId },
        },
      );

      const data = response?.data ?? response;

      return data?.paramObjectsMap?.branchList || [];
    } catch (error) {
      console.error("Error fetching branches:", error?.response?.data || error);

      throw error;
    }
  },
};

export default locationCostMasterAPI;
