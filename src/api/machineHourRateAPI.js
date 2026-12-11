import apiClient from "./apiClient";

const machineHourRateAPI = {
  /* ================================================================
     CREATE / UPDATE MACHINE HOUR RATE
  ================================================================ */

  createUpdateMachineHourRate: async (machineHourRateDTO) => {
    try {
      const response = await apiClient.put(
        `/api/lcinvoice/createUpdateMachineHourRate`,
        machineHourRateDTO,
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error saving machine hour rate:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET MACHINE HOUR RATE BY ID
  ================================================================ */

  getMachineHourRateById: async (id) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getMachineHourRateById`,
        {
          params: { id },
        },
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error fetching machine hour rate:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET MACHINE HOUR RATES BY BRANCH + ORG
  ================================================================ */

  getMachineHourRateByOrgId: async (branch, orgId) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getMachineHourRateByOrgId`,
        {
          params: { branch, orgId },
        },
      );

      return response?.data ?? response;
    } catch (error) {
      console.error(
        "Error fetching machine hour rates:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     GET MACHINE HOUR RATE DOCUMENT NUMBER
  ================================================================ */

  getMachineHourRateDocId: async (financialYear, orgId) => {
    try {
      const response = await apiClient.get(
        `/api/lcinvoice/getMachineHourRateDocId`,
        {
          params: { financialYear, orgId },
        },
      );

      const data = response?.data ?? response;

      // note: this endpoint uses machineHourRateDocId, not invoiceDocId
      return data?.paramObjectsMap?.machineHourRateDocId || "";
    } catch (error) {
      console.error(
        "Error fetching machine hour rate doc id:",
        error?.response?.data || error,
      );

      throw error;
    }
  },

  /* ================================================================
     MACHINES (DROPDOWN)
  ================================================================ */

  getMachineMasterByOrgId: async (branch, orgId) => {
    try {
      const response = await apiClient.get(
        `/api/develop/getMachineMasterByOrgId`,
        {
          params: { branch, orgId },
        },
      );

      const data = response?.data ?? response;

      return data?.paramObjectsMap?.machineMasterResponseVO || [];
    } catch (error) {
      console.error(
        "Error fetching machine master:",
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

export default machineHourRateAPI;
