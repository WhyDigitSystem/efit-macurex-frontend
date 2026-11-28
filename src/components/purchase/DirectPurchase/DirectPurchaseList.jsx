import React, { useEffect, useState, useCallback } from "react";
import CommonListViewTable from "../../../utils/CommonListViewTable";
import directPurchaseAPI from "../../../api/Purchase/directPurchaseAPI"; // adjust path
import { useToast } from "../../Toast/ToastContext";
import PDFPreviewModal from "../../../utils/PDFPreviewModal";
import generateDirectPurchasePdf from "./DirectPurchasePdf";

const DirectPurchaseList = ({ onAddNew, onEdit, onBack }) => {
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [pdfPreview, setPdfPreview] = useState(null);
    const { addToast } = useToast();

    const [orgId] = useState(localStorage.getItem("orgId"));
    const [branchId] = useState(localStorage.getItem("branchId"));

    const formatDate = (value) => {
        if (!value) return "-";
        try {
            const d = new Date(value);
            if (isNaN(d.getTime())) return value;
            const dd = String(d.getDate()).padStart(2, "0");
            const mm = String(d.getMonth() + 1).padStart(2, "0");
            const yyyy = d.getFullYear();
            return `${dd}/${mm}/${yyyy}`;
        } catch {
            return value;
        }
    };

    const loadData = useCallback(async () => {
        if (!orgId) {
            setData([]);
            return;
        }

        setLoading(true);
        try {
            const response = await directPurchaseAPI.getDirectPurchaseByOrgId(
                orgId,
                branchId || undefined
            );

            const list =
                response?.paramObjectsMap?.directPurchaseVO ||
                response?.data?.paramObjectsMap?.directPurchaseVO ||
                (Array.isArray(response) ? response : []);

            const mapped = (list || []).map((item) => ({
                id: item.id,
                dpNo: item.docId || "-",
                docDate: formatDate(item.docDate),
                supplierName: item.supplierName || "-",
                supplierCode: item.supplierCode || "-",
                belongsTo: item.belongsTo || "-",
                suppType: item.suppType || "-",
                dealerType: item.dealerType || "-",
                invNo: item.invNo || "-",
                invDate: formatDate(item.invDate),
                gstnNo: item.gstnNo || "-",
                gstState: item.gstState?.gstState || "-",
                isIgstApplicable: item.isIgstApplicable || "-",
                isReverseCharge: item.isReverseCharge || "-",
                basicAmount: Number(item.basicAmount || 0).toFixed(2),
                discount: `${Number(item.discount || 0).toFixed(2)}%`,
                totalAmount: Number(item.totalAmount || 0).toFixed(2),
                preparedBy: item.preparedBy?.employeeName || "-",
                createdBy: item.createdBy || "-",
                financialYear: item.financialYear || "",
                active: item.active === "Active" || item.active === true,
                status: item.active === "Active" ? "Active" : "Inactive",
                _raw: item,
            }));

            mapped.sort((a, b) => Number(b.id) - Number(a.id));
            setData(mapped);
        } catch (err) {
            console.error("Failed to load Direct Purchases:", err);
            addToast("Failed to load Direct Purchases", "error");
            setData([]);
        } finally {
            setLoading(false);
        }
    }, [orgId, branchId, addToast]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleEdit = (row) => {
        onEdit?.(row._raw || row);
    };

    const handleDownload = async (row) => {
        try {
            const raw = row?._raw || row;
            if (!raw) {
                addToast("Invalid direct purchase data", "error");
                return;
            }

            const result = generateDirectPurchasePdf(raw);

            if (result?.blobUrl) {
                setPdfPreview(result);
            } else {
                addToast("Failed to generate PDF preview", "error");
            }
        } catch (error) {
            console.error("Error generating direct purchase PDF:", error);
            addToast(
                `Failed to generate PDF: ${error?.message || "Unknown error"}`,
                "error"
            );
        }
    };

    const closePdfPreview = () => {
        if (pdfPreview?.blobUrl) URL.revokeObjectURL(pdfPreview.blobUrl);
        setPdfPreview(null);
    };

    const columns = [
        { key: "dpNo", label: "DP No", accessor: "dpNo", type: "text", noWrap: true },
        { key: "docDate", label: "Date", accessor: "docDate", type: "text", noWrap: true },
        { key: "supplierName", label: "Supplier Name", accessor: "supplierName", type: "text" },
        { key: "supplierCode", label: "Supplier Code", accessor: "supplierCode", type: "text", noWrap: true },
        { key: "belongsTo", label: "Belongs To", accessor: "belongsTo", type: "text" },
        { key: "suppType", label: "Supplier Type", accessor: "suppType", type: "text" },
        { key: "invNo", label: "Invoice No", accessor: "invNo", type: "text", noWrap: true },
        { key: "basicAmount", label: "Basic Amount", accessor: "basicAmount", type: "text", align: "right" },
        { key: "discount", label: "Discount", accessor: "discount", type: "text", align: "right" },
        { key: "totalAmount", label: "Total Amount", accessor: "totalAmount", type: "text", align: "right" },
        { key: "isIgstApplicable", label: "IGST", accessor: "isIgstApplicable", type: "text" },
        { key: "createdBy", label: "Created By", accessor: "createdBy", type: "text", noWrap: true },
        {
            key: "status",
            label: "Status",
            accessor: "status",
            type: "status",
            statusVariants: {
                Active: {
                    label: "Active",
                    className:
                        "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
                },
                Inactive: {
                    label: "Inactive",
                    className:
                        "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
                },
            },
        },
        { key: "actions", label: "Actions", type: "actions", align: "center", width: "90px" },
    ];

    const searchFields = [
        "dpNo",
        "supplierName",
        "supplierCode",
        "belongsTo",
        "invNo",
        "gstnNo",
        "createdBy",
        "financialYear",
    ];

    const filterOptions = [
        { value: "all", label: "All", field: null },
        {
            value: "active",
            label: "Active",
            field: "active",
            filterValue: true,
            activeValue: true,
        },
        {
            value: "inactive",
            label: "Inactive",
            field: "active",
            filterValue: false,
            activeValue: false,
        },
        {
            value: "local",
            label: "Local",
            field: "suppType",
            filterValue: "Local",
            activeValue: "Local",
        },
        {
            value: "import",
            label: "Import",
            field: "suppType",
            filterValue: "Import",
            activeValue: "Import",
        },
    ];

    return (
        <>
            <CommonListViewTable
                title="Direct Purchase"
                data={data}
                loading={loading}
                columns={columns}
                searchFields={searchFields}
                filterOptions={filterOptions}
                defaultFilter="all"
                onBack={onBack}
                onAddNew={onAddNew}
                onEdit={handleEdit}
                onDownload={handleDownload}
                onView={false}
                showSerialNumber={true}
                itemsPerPageOptions={[5, 10, 20, 50, 100]}
                defaultItemsPerPage={10}
                emptyMessage="No Direct Purchase records found"
                loadingMessage="Loading Direct Purchase records..."
                enableRefresh={true}
                onRefresh={loadData}
                enableExport={true}
                exportFileName="Direct_Purchase"
            />

            {pdfPreview && (
                <PDFPreviewModal
                    blobUrl={pdfPreview.blobUrl}
                    fileName={pdfPreview.fileName}
                    onClose={closePdfPreview}
                />
            )}
        </>
    );
};

export default DirectPurchaseList;