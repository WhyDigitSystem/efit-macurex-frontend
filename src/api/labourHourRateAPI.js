import apiClient from "./apiClient";

const labourHourRateAPI = {
  /* ================================================================
     CREATE / UPDATE LABOUR HOUR RATE
  ================================================================ */

  createUpdateLabourHourRate: async (labourHourRateDTO) => {
    try {
      const response = await apiClient.put(
        `/api/lcinvoice/createUpdateLabourHourRate`,
        labourHourRateDTO,
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error saving labour hour rate:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET LABOUR HOUR RATE BY ID
  ================================================================ */

  getLabourHourRateById: async (id) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getLabourHourRateById`,
        {
          params: { id },
        },
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error fetching labour hour rate:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET LABOUR HOUR RATES BY BRANCH + ORG
  ================================================================ */

  getLabourHourRateByOrgId: async (branch, orgId) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getLabourHourRateByOrgId`,
        {
          params: { branch, orgId },
        },
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error fetching labour hour rates:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     BRANCHES (used to find the branch code for the save)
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

export default labourHourRateAPI;
