// lcPurchaseOrderShortCloseAPI.js
// Labour Charges — LC Purchase Order Short Close
import apiClient from "../apiClient";

const lcPurchaseOrderShortCloseAPI = {
  // Auto-generated Short Close No — Response: paramObjectsMap.docId
  getLCPurchaseOrderShortCDocId: async (financialYear, orgId) => {
    try {
      const res = await apiClient.get(
        "/api/lcinvoice/getLCPurchaseOrderShortCDocId",
        { params: { financialYear, orgId } },
      );
      return res?.paramObjectsMap?.docId || "";
    } catch (error) {
      console.error(
        "Error fetching LC Purchase Order Short Close Doc ID:",
        error,
      );
      throw error;
    }
  },

  // List — Response: paramObjectsMap.lcPurchaseOrderShortCVO[]
  getLCPurchaseOrderShortCByOrgId: async (branch, orgId) => {
    try {
      const res = await apiClient.get(
        "/api/lcinvoice/getLCPurchaseOrderShortCByOrgId",
        { params: { branch, orgId } },
      );
      return res?.paramObjectsMap?.lcPurchaseOrderShortCVO || [];
    } catch (error) {
      console.error(
        "Error fetching LC Purchase Order Short Close records:",
        error,
      );
      throw error;
    }
  },

  // Customer dropdown — Response: paramObjectsMap.customerList[]
  getCustomerByOrgId: async (branch, orgId) => {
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

  // Item dropdown — Response: paramObjectsMap.itemMasterVO[]
  getItemMasterByOrgId: async (branchId, orgId) => {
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

  // Get by ID — Response: paramObjectsMap.lcPurchaseOrderShortCVO
  getLCPurchaseOrderShortCById: async (id) => {
    try {
      const res = await apiClient.get(
        "/api/lcinvoice/getLCPurchaseOrderShortCById",
        { params: { id } },
      );
      return res?.paramObjectsMap?.lcPurchaseOrderShortCVO || null;
    } catch (error) {
      console.error(
        "Error fetching LC Purchase Order Short Close by ID:",
        error,
      );
      throw error;
    }
  },

  // Create / Update LC Purchase Order Short Close
  // Body (lcPurchaseOrderShortCDTO):
  // {
  //   id?, active, branch, cancelRemarks, createdBy, customer, financialYear,
  //   lcPurchaseOrderShortCDetailsDTO: [
  //     { id?, item, orderQty, pendingQty, qtyReqd, shortCloseQty, suppliedQty }
  //   ],
  //   orgId, referenceForShortClose, saNo
  // }
  createUpdateLCPurchaseOrderShortClose: async (payload) => {
    try {
      const res = await apiClient.put(
        "/api/lcinvoice/createUpdateLCPurchaseOrderShortC",
        payload,
      );
      return res;
    } catch (error) {
      console.error("Error saving LC Purchase Order Short Close:", error);
      throw error;
    }
  },
};

export default lcPurchaseOrderShortCloseAPI;
