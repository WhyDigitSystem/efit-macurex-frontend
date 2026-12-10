import apiClient from "./apiClient";

const workingDaysCalculationAPI = {
  /* ================================================================
     CREATE / UPDATE WORKING DAYS CALCULATION
  ================================================================ */

  createUpdateWorkingDaysCalculation: async (workingDaysCalculationDTO) => {
    try {
      const response = await apiClient.put(
        `/api/lcinvoice/createUpdateWorkingDaysCalculation`,
        workingDaysCalculationDTO,
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error saving working days calculation:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET WORKING DAYS CALCULATION BY ID
  ================================================================ */

  getWorkingDaysCalculationById: async (id) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getWorkingDaysCalculationById`,
        {
          params: { id },
        },
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error fetching working days calculation:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET WORKING DAYS CALCULATIONS BY BRANCH + ORG
  ================================================================ */

  getWorkingDaysCalculationByOrgId: async (branch, orgId) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getWorkingDaysCalculationByOrgId`,
        {
          params: { branch, orgId },
        },
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error fetching working days calculations:",
        error?.response?.data || error,
      );

      throw error;
    }
  },
};

export default workingDaysCalculationAPI;
