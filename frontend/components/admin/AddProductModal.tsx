"use client";

import React, {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import { createPortal } from "react-dom";
import {
    X,
    Plus,
    Image as ImageIcon,
    Package,
    Loader2,
    AlertCircle,
    ChevronDown,
    Check,
    Search,
    Barcode,
    Camera,
} from "lucide-react";
import { adminApi } from "@/lib/admin-api";
import type { AdminBrandRef, AdminCategoryRef } from "@/lib/admin-types";

export type ProductModalInitialData = {
    id?: string;
    name: string;
    category: string;
    brand: string;
    price: number | string;
    salePrice?: number | string;
    stock: number | string;
    lowStockThreshold: number | string;
    sku?: string;
    barcode?: string;
    shortDescription?: string;
    description?: string;
    status: "Published" | "Draft" | "Archived" | "published" | "draft";
    featured?: boolean;
    images?: string[];
    image?: string;
};

type Props = {
    open: boolean;
    onClose: () => void;
    onSave?: (data: any) => Promise<void> | void;
    product?: ProductModalInitialData | null;
};

const MAX_IMAGES = 10;
const MAX_FILE_MB = 5;
const COMPRESS_MAX_DIM = 1600;
const COMPRESS_QUALITY = 0.82;
const WARN_PAYLOAD_MB = 15;
const LIMIT_PAYLOAD_MB = 40;
const MAX_BARCODE_LENGTH = 64;

const EMPTY = {
    name: "",
    category: "",
    brand: "",
    price: "",
    salePrice: "",
    stock: "",
    lowStockThreshold: "10",
    sku: "",
    barcode: "",
    shortDescription: "",
    status: "published" as "published" | "draft",
    featured: false,
    images: [] as string[],
};

function toInitialForm(product?: ProductModalInitialData | null) {
    if (!product) return EMPTY;

    const rawImages =
        Array.isArray(product.images) && product.images.length > 0
            ? product.images
            : product.image && product.image !== "/placeholder.png"
                ? [product.image]
                : [];

    const normalizedStatus =
        String(product.status).toLowerCase() === "draft" ||
        String(product.status).toLowerCase() === "archived"
            ? "draft"
            : "published";

    return {
        name: product.name ?? "",
        category: product.category ?? "",
        brand: product.brand ?? "",
        price:
            product.price !== undefined && product.price !== null
                ? String(product.price)
                : "",
        salePrice:
            product.salePrice !== undefined && product.salePrice !== null
                ? String(product.salePrice)
                : "",
        stock:
            product.stock !== undefined && product.stock !== null
                ? String(product.stock)
                : "",
        lowStockThreshold:
            product.lowStockThreshold !== undefined &&
            product.lowStockThreshold !== null
                ? String(product.lowStockThreshold)
                : "10",
        sku: product.sku ?? "",
        barcode: product.barcode ?? "",
        shortDescription: product.shortDescription || product.description || "",
        status: normalizedStatus as "published" | "draft",
        featured: Boolean(product.featured),
        images: rawImages.filter(
            (u) =>
                typeof u === "string" &&
                u.trim().length > 0 &&
                u !== "/placeholder.png",
        ),
    };
}

function fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
    });
}

function compressImage(
    file: File,
    maxDim = COMPRESS_MAX_DIM,
    quality = COMPRESS_QUALITY,
): Promise<File> {
    return new Promise((resolve) => {
        if (!file.type.startsWith("image/")) {
            resolve(file);
            return;
        }
        if (file.size < 200 * 1024) {
            resolve(file);
            return;
        }

        const img = new Image();
        const url = URL.createObjectURL(file);

        img.onload = () => {
            URL.revokeObjectURL(url);
            const { width, height } = img;
            const scale = Math.min(1, maxDim / Math.max(width, height));
            const w = Math.max(1, Math.round(width * scale));
            const h = Math.max(1, Math.round(height * scale));

            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
                resolve(file);
                return;
            }

            ctx.drawImage(img, 0, 0, w, h);

            canvas.toBlob(
                (blob) => {
                    if (!blob) {
                        resolve(file);
                        return;
                    }
                    const baseName =
                        file.name.replace(/\.[^.]+$/, "") || "image";
                    resolve(
                        new File([blob], `${baseName}.jpg`, {
                            type: "image/jpeg",
                            lastModified: Date.now(),
                        }),
                    );
                },
                "image/jpeg",
                quality,
            );
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            resolve(file);
        };

        img.src = url;
    });
}

function dataUrlBytes(url: string): number {
    if (!url || !url.startsWith("data:")) return 0;
    const comma = url.indexOf(",");
    if (comma < 0) return 0;
    const payload = url.slice(comma + 1);
    return Math.floor((payload.length * 3) / 4);
}

function formatMB(bytes: number): string {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AddProductModal({
    open,
    onClose,
    onSave,
    product = null,
}: Props) {
    const isEdit = Boolean(product);
    const [form, setForm] = useState(EMPTY);
    const [brands, setBrands] = useState<AdminBrandRef[]>([]);
    const [categories, setCategories] = useState<AdminCategoryRef[]>([]);
    const [loadingOptions, setLoadingOptions] = useState(false);
    const [saving, setSaving] = useState(false);
    const [processingImages, setProcessingImages] = useState(false);
    const [error, setError] = useState("");
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [barcodeInput, setBarcodeInput] = useState("");
    const [scanOpen, setScanOpen] = useState(false);
    const [scanError, setScanError] = useState("");
    const scanVideoRef = useRef<HTMLVideoElement | null>(null);
    const scanStreamRef = useRef<MediaStream | null>(null);
    const scanAnimRef = useRef<number | null>(null);
    const scanLockRef = useRef<boolean>(false);

    const stopScan = useCallback(() => {
        if (scanAnimRef.current) {
            cancelAnimationFrame(scanAnimRef.current);
            scanAnimRef.current = null;
        }
        if (scanStreamRef.current) {
            scanStreamRef.current.getTracks().forEach((t) => t.stop());
            scanStreamRef.current = null;
        }
        scanLockRef.current = false;
        setScanOpen(false);
        setScanError("");
    }, []);

    const openScan = useCallback(() => {
        setScanError("");
        scanLockRef.current = false;
        setScanOpen(true);
    }, []);

    useEffect(() => {
        if (!open) return;
        const original = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = original;
        };
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                if (scanOpen) {
                    stopScan();
                } else if (!saving && !processingImages) {
                    onClose();
                }
            }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose, saving, processingImages, scanOpen, stopScan]);

    useEffect(() => {
        if (!open) return;

        setForm(toInitialForm(product));
        setError("");
        setBarcodeInput("");
        stopScan();
        setLoadingOptions(true);

        Promise.all([adminApi.brands.refs(), adminApi.categories.refs()])
            .then(([brandList, categoryList]) => {
                setBrands(brandList);
                setCategories(categoryList);

                setForm((prev) => ({
                    ...prev,
                    brand: prev.brand || brandList[0]?.name || "",
                    category: prev.category || categoryList[0]?.name || "",
                }));
            })
            .catch(() => {
                setError("Could not load brands and categories.");
            })
            .finally(() => {
                setLoadingOptions(false);
            });
    }, [open, product, stopScan]);

    useEffect(() => {
        if (!scanOpen) return;
        let cancelled = false;

        const init = async () => {
            try {
                const BarcodeDetectorApi = (
                    window as unknown as {
                        BarcodeDetector?: new (opts: {
                            formats: string[];
                        }) => {
                            detect: (
                                source: HTMLVideoElement,
                            ) => Promise<Array<{ rawValue: string }>>;
                        };
                    }
                ).BarcodeDetector;

                if (!BarcodeDetectorApi) {
                    setScanError(
                        "Camera barcode scanning is not supported in this browser. Use a hardware scanner or type the code.",
                    );
                    return;
                }
                if (!navigator.mediaDevices?.getUserMedia) {
                    setScanError(
                        "Camera access is not available. Use a hardware scanner or type the code.",
                    );
                    return;
                }

                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: "environment" },
                    audio: false,
                });
                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }

                scanStreamRef.current = stream;
                if (scanVideoRef.current) {
                    scanVideoRef.current.srcObject = stream;
                    await scanVideoRef.current.play();
                }

                const detector = new BarcodeDetectorApi({
                    formats: [
                        "code_128",
                        "ean_13",
                        "ean_8",
                        "qr_code",
                        "code_39",
                        "upc_a",
                        "upc_e",
                        "itf",
                        "codabar",
                        "data_matrix",
                        "pdf417",
                        "aztec",
                    ],
                });

                const tick = async () => {
                    if (
                        cancelled ||
                        !scanVideoRef.current ||
                        !scanStreamRef.current
                    )
                        return;
                    if (scanLockRef.current) return;
                    try {
                        const results = await detector.detect(
                            scanVideoRef.current,
                        );
                        if (
                            results &&
                            results.length > 0 &&
                            results[0].rawValue
                        ) {
                            scanLockRef.current = true;
                            const code = results[0].rawValue.trim();
                            if (code.length > MAX_BARCODE_LENGTH) {
                                if (scanStreamRef.current) {
                                    scanStreamRef.current
                                        .getTracks()
                                        .forEach((t) => t.stop());
                                    scanStreamRef.current = null;
                                }
                                setScanError(
                                    `Scanned barcode exceeds ${MAX_BARCODE_LENGTH} characters.`,
                                );
                                return;
                            }
                            setForm((prev) => ({ ...prev, barcode: code }));
                            setBarcodeInput("");
                            stopScan();
                            return;
                        }
                    } catch { }
                    scanAnimRef.current = requestAnimationFrame(tick);
                };
                scanAnimRef.current = requestAnimationFrame(tick);
            } catch {
                if (!cancelled) {
                    setScanError(
                        "Could not access camera. Check permissions and try again.",
                    );
                }
            }
        };

        void init();

        return () => {
            cancelled = true;
            if (scanStreamRef.current) {
                scanStreamRef.current.getTracks().forEach((t) => t.stop());
                scanStreamRef.current = null;
            }
            if (scanAnimRef.current) {
                cancelAnimationFrame(scanAnimRef.current);
                scanAnimRef.current = null;
            }
        };
    }, [scanOpen, stopScan]);

    if (!open) return null;

    const totalPayloadBytes = form.images.reduce(
        (sum, url) => sum + dataUrlBytes(url),
        0,
    );
    const totalPayloadMB = totalPayloadBytes / (1024 * 1024);
    const overLimit = totalPayloadMB >= LIMIT_PAYLOAD_MB;
    const nearLimit = totalPayloadMB >= WARN_PAYLOAD_MB;

    const handleAddBarcode = () => {
        const v = barcodeInput.trim();
        if (!v) return;
        if (v.length > MAX_BARCODE_LENGTH) {
            setError(`Barcode must be ${MAX_BARCODE_LENGTH} characters or fewer.`);
            return;
        }
        setForm((prev) => ({ ...prev, barcode: v }));
        setBarcodeInput("");
        setError("");
    };

    const clearBarcode = () =>
        setForm((prev) => ({ ...prev, barcode: "" }));

    const addImages = async (files: FileList | null) => {
        if (!files) return;

        const remaining = MAX_IMAGES - form.images.length;
        if (remaining <= 0) {
            setError(`Maximum ${MAX_IMAGES} images.`);
            return;
        }

        const incoming = Array.from(files).slice(0, remaining);
        const accepted: string[] = [];
        const rejected: string[] = [];

        setProcessingImages(true);
        setError("");

        try {
            for (const file of incoming) {
                if (!file.type.startsWith("image/")) {
                    rejected.push(`${file.name}: not an image`);
                    continue;
                }
                if (file.size > MAX_FILE_MB * 1024 * 1024) {
                    rejected.push(`${file.name}: over ${MAX_FILE_MB}MB`);
                    continue;
                }
                try {
                    const compressed = await compressImage(file);
                    const url = await fileToDataUrl(compressed);
                    accepted.push(url);
                } catch {
                    rejected.push(`${file.name}: could not read`);
                }
            }
        } finally {
            setProcessingImages(false);
        }

        if (accepted.length > 0) {
            setForm((prev) => ({
                ...prev,
                images: [...prev.images, ...accepted],
            }));
        }

        if (rejected.length > 0) {
            setError(rejected.join(" · "));
        } else {
            setError("");
        }

        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const removeImage = (idx: number) =>
        setForm((prev) => ({
            ...prev,
            images: prev.images.filter((_, i) => i !== idx),
        }));

    const makePrimary = (idx: number) =>
        setForm((prev) => {
            if (idx <= 0 || idx >= prev.images.length) return prev;
            const next = [...prev.images];
            const [picked] = next.splice(idx, 1);
            return { ...prev, images: [picked, ...next] };
        });

    const canSave =
        form.name.trim().length > 0 &&
        form.price.trim().length > 0 &&
        form.stock.trim().length > 0 &&
        form.brand.length > 0 &&
        form.category.length > 0 &&
        !processingImages &&
        !overLimit;

    const handleSave = async () => {
        if (!canSave || saving) return;

        const finalBarcode = (form.barcode || barcodeInput).trim();
        if (finalBarcode.length > MAX_BARCODE_LENGTH) {
            setError(`Barcode must be ${MAX_BARCODE_LENGTH} characters or fewer.`);
            return;
        }

        setSaving(true);
        setError("");

        try {
            await onSave?.({ ...form, barcode: finalBarcode });
            onClose();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Could not save the product.",
            );
        } finally {
            setSaving(false);
        }
    };

    const brandOptions = brands.map((b) => ({
        value: b.name,
        label: b.name,
    }));
    if (form.brand && !brandOptions.some((o) => o.value === form.brand)) {
        brandOptions.unshift({ value: form.brand, label: form.brand });
    }

    const categoryOptions = categories.map((c) => ({
        value: c.name,
        label: c.name,
    }));
    if (
        form.category &&
        !categoryOptions.some((o) => o.value === form.category)
    ) {
        categoryOptions.unshift({
            value: form.category,
            label: form.category,
        });
    }

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center p-2 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => !saving && !processingImages && onClose()}
        >
            <div
                className="bg-white border border-slate-200 rounded w-full max-w-4xl max-h-[92vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 shrink-0">
                    <div className="flex items-center gap-2">
                        <span className="h-7 w-7 rounded bg-blue-950 text-white flex items-center justify-center">
                            <Package className="h-4 w-4" />
                        </span>
                        <div>
                            <h2 className="text-[13px] font-semibold text-slate-900">
                                {isEdit ? "Edit Product" : "Add New Product"}
                            </h2>
                            <p className="text-[13px] text-slate-500">
                                {isEdit
                                    ? "Update the product details and images below"
                                    : "Fill in the details below to add a product to your catalog"}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => !saving && !processingImages && onClose()}
                        disabled={saving || processingImages}
                        aria-label="Close"
                        className="h-8 w-8 rounded hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-900 transition-colors disabled:opacity-50"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-2">
                    {error && (
                        <div className="mb-3 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded text-[13px] flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    {overLimit && (
                        <div className="mb-3 bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 rounded text-[13px] flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>
                                Image payload is {formatMB(totalPayloadBytes)}.
                                Server limit is ~{LIMIT_PAYLOAD_MB} MB. Remove
                                some images or use smaller ones.
                            </span>
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
                        <div className="lg:col-span-2 space-y-3">
                            <Field
                                label="Product name *"
                                value={form.name}
                                onChange={(v) => setForm({ ...form, name: v })}
                                placeholder="e.g. Apex Ultra X1 Pro 5G"
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <FloatingSelect
                                    label="Category *"
                                    value={form.category}
                                    options={categoryOptions}
                                    loading={loadingOptions}
                                    disabled={saving}
                                    onChange={(v) =>
                                        setForm({ ...form, category: v })
                                    }
                                    placeholder="Select a category"
                                />
                                <FloatingSelect
                                    label="Brand *"
                                    value={form.brand}
                                    options={brandOptions}
                                    loading={loadingOptions}
                                    disabled={saving}
                                    onChange={(v) =>
                                        setForm({ ...form, brand: v })
                                    }
                                    placeholder="Select a brand"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <Field
                                    label="List price (KES) *"
                                    value={form.price}
                                    onChange={(v) =>
                                        setForm({ ...form, price: v })
                                    }
                                    placeholder="89900"
                                    type="number"
                                    hint="What customers see before discount"
                                />
                                <Field
                                    label="Sale price (optional)"
                                    value={form.salePrice}
                                    onChange={(v) =>
                                        setForm({ ...form, salePrice: v })
                                    }
                                    placeholder="79900"
                                    type="number"
                                    hint="The actual price paid if discounted"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <Field
                                    label="Stock quantity *"
                                    value={form.stock}
                                    onChange={(v) =>
                                        setForm({ ...form, stock: v })
                                    }
                                    placeholder="10"
                                    type="number"
                                />
                                <Field
                                    label="Low-stock threshold"
                                    value={form.lowStockThreshold}
                                    onChange={(v) =>
                                        setForm({
                                            ...form,
                                            lowStockThreshold: v,
                                        })
                                    }
                                    placeholder="10"
                                    type="number"
                                    hint="Warn when stock drops below this"
                                />
                            </div>

                            <Field
                                label="SKU (optional)"
                                value={form.sku}
                                onChange={(v) => setForm({ ...form, sku: v })}
                                placeholder="APX-X1-5G"
                                hint="Not yet persisted — SKU support comes later"
                            />

                            <div>
                                <label className="block text-[13px] font-medium text-slate-700 mb-1">
                                    Barcode (optional)
                                </label>

                                {form.barcode ? (
                                    <div className="flex items-center gap-2 bg-blue-50 border border-blue-100 rounded px-3 py-2">
                                        <Barcode className="w-4 h-4 text-blue-950 shrink-0" />
                                        <span className="flex-1 min-w-0 font-mono text-[13px] text-slate-900 truncate">
                                            {form.barcode}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={clearBarcode}
                                            disabled={saving}
                                            className="shrink-0 h-6 w-6 rounded hover:bg-white flex items-center justify-center text-slate-500 hover:text-red-600 transition-colors disabled:opacity-50"
                                            aria-label="Clear barcode"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex items-stretch gap-1">
                                        <div className="flex items-center gap-2 flex-1 min-w-0 bg-white border border-slate-200 rounded px-3 py-2 focus-within:ring-1 focus-within:ring-blue-950">
                                            <Barcode className="w-4 h-4 text-slate-400 shrink-0" />
                                            <input
                                                type="text"
                                                maxLength={MAX_BARCODE_LENGTH}
                                                value={barcodeInput}
                                                onChange={(e) =>
                                                    setBarcodeInput(
                                                        e.target.value,
                                                    )
                                                }
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") {
                                                        e.preventDefault();
                                                        handleAddBarcode();
                                                    }
                                                }}
                                                placeholder="Scan or type barcode"
                                                className="flex-1 min-w-0 bg-transparent border-none outline-none text-[13px] text-slate-900 font-mono placeholder:text-slate-400 placeholder:font-sans"
                                                disabled={
                                                    saving ||
                                                    processingImages
                                                }
                                                autoComplete="off"
                                            />
                                            {barcodeInput.trim() && (
                                                <button
                                                    type="button"
                                                    onClick={handleAddBarcode}
                                                    disabled={saving}
                                                    className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-950 hover:bg-blue-900 text-white text-[11px] font-medium disabled:opacity-50"
                                                >
                                                    <Plus className="w-3 h-3" />
                                                    Add
                                                </button>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={openScan}
                                            disabled={saving || processingImages}
                                            className="shrink-0 inline-flex items-center justify-center w-10 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
                                            aria-label="Scan barcode with camera"
                                            title="Scan barcode"
                                        >
                                            <Camera className="w-4 h-4" />
                                        </button>
                                    </div>
                                )}
                                <p className="text-[11px] text-slate-400 mt-1">
                                    Use a hardware scanner, type the code, or
                                    tap the camera icon to scan with your
                                    phone.
                                </p>
                            </div>

                            <div>
                                <label className="block text-[13px] font-medium text-slate-700 mb-1">
                                    Description
                                </label>
                                <textarea
                                    rows={8}
                                    maxLength={2000}
                                    value={form.shortDescription}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            shortDescription: e.target.value,
                                        })
                                    }
                                    placeholder="A short summary that appears on product cards and the detail page."
                                    className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 placeholder-slate-400 resize-none focus:outline-none focus:ring-1 focus:ring-blue-950"
                                />
                                <p className="text-[11px] text-slate-400 text-right mt-0.5">
                                    {form.shortDescription.length}/2000
                                </p>
                            </div>

                            <div>
                                <div className="flex items-baseline justify-between mb-1">
                                    <label className="text-[13px] font-medium text-slate-700">
                                        Product images
                                    </label>
                                    <span className="text-[13px] text-slate-400">
                                        {form.images.length} of {MAX_IMAGES}
                                        {form.images.length > 0 && (
                                            <>
                                                {" · "}
                                                <span
                                                    className={
                                                        overLimit
                                                            ? "text-red-600 font-medium"
                                                            : nearLimit
                                                                ? "text-amber-600 font-medium"
                                                                : ""
                                                    }
                                                >
                                                    {formatMB(
                                                        totalPayloadBytes,
                                                    )}
                                                </span>
                                            </>
                                        )}
                                    </span>
                                </div>

                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                    {form.images.map((img, idx) => (
                                        <div
                                            key={idx}
                                            className="relative aspect-square rounded overflow-hidden border border-slate-200 bg-white group"
                                        >
                                            <img
                                                src={img}
                                                alt={`Image ${idx + 1}`}
                                                className="w-full h-full object-cover"
                                            />
                                            {idx === 0 ? (
                                                <span className="absolute bottom-1 left-1 text-[11px] font-semibold bg-blue-950 text-white px-2 py-0.5 rounded">
                                                    Primary
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        makePrimary(idx)
                                                    }
                                                    disabled={saving}
                                                    className="absolute bottom-1 left-1 text-[11px] font-medium bg-white/90 border border-slate-200 text-slate-700 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition disabled:opacity-50"
                                                >
                                                    Set primary
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => removeImage(idx)}
                                                disabled={saving}
                                                className="absolute top-1 right-1 h-6 w-6 rounded-full bg-white border border-slate-200 hover:bg-red-50 flex items-center justify-center disabled:opacity-50"
                                                aria-label="Remove image"
                                            >
                                                <X className="h-3 w-3 text-red-600" />
                                            </button>
                                        </div>
                                    ))}

                                    {form.images.length < MAX_IMAGES && (
                                        <label
                                            className={`aspect-square rounded border border-dashed border-slate-300 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition-colors ${processingImages
                                                ? "opacity-60 pointer-events-none"
                                                : ""
                                                }`}
                                        >
                                            <input
                                                ref={fileInputRef}
                                                type="file"
                                                accept="image/*"
                                                multiple
                                                className="hidden"
                                                onChange={(e) =>
                                                    addImages(e.target.files)
                                                }
                                                disabled={
                                                    saving || processingImages
                                                }
                                            />
                                            {processingImages ? (
                                                <>
                                                    <Loader2 className="h-5 w-5 text-slate-400 animate-spin" />
                                                    <span className="text-[13px] text-slate-500 mt-1">
                                                        Processing…
                                                    </span>
                                                </>
                                            ) : (
                                                <>
                                                    <ImageIcon className="h-5 w-5 text-slate-400" />
                                                    <span className="text-[13px] text-slate-500 mt-1">
                                                        {form.images.length === 0
                                                            ? "Add image"
                                                            : "Add"}
                                                    </span>
                                                </>
                                            )}
                                        </label>
                                    )}
                                </div>

                                <p className="text-[11px] text-slate-500 mt-1">
                                    Up to {MAX_IMAGES} images · max{" "}
                                    {MAX_FILE_MB}MB each · auto-compressed to{" "}
                                    {COMPRESS_MAX_DIM}px · first image is the
                                    primary thumbnail · hover an image to
                                    change the primary
                                </p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-[13px] font-medium text-slate-700 mb-1">
                                        Status
                                    </label>
                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setForm({
                                                    ...form,
                                                    status: "published",
                                                })
                                            }
                                            disabled={saving}
                                            className={`px-3 py-2 rounded text-[13px] font-medium border transition-colors ${form.status === "published"
                                                ? "bg-blue-950 text-white border-blue-950"
                                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                                }`}
                                        >
                                            Published
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setForm({
                                                    ...form,
                                                    status: "draft",
                                                })
                                            }
                                            disabled={saving}
                                            className={`px-3 py-2 rounded text-[13px] font-medium border transition-colors ${form.status === "draft"
                                                ? "bg-blue-950 text-white border-blue-950"
                                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                                }`}
                                        >
                                            Draft
                                        </button>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[13px] font-medium text-slate-700 mb-1">
                                        Storefront
                                    </label>
                                    <label className="flex items-center gap-2 px-3 py-2 bg-white border border-slate-200 rounded cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={form.featured}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    featured: e.target.checked,
                                                })
                                            }
                                            disabled={saving}
                                            className="h-4 w-4 rounded border-slate-300 text-blue-950 focus:ring-blue-950"
                                        />
                                        <span className="text-[13px] text-slate-700">
                                            Feature on homepage
                                        </span>
                                    </label>
                                </div>
                            </div>
                        </div>

                        <div className="lg:col-span-1">
                            <p className="text-[13px] font-medium text-slate-700 mb-1">
                                Live preview
                            </p>
                            <div className="bg-white border border-slate-200 rounded overflow-hidden sticky top-0">
                                <div className="aspect-square bg-white border-b border-slate-200 flex items-center justify-center overflow-hidden relative">
                                    {form.images[0] ? (
                                        <img
                                            src={form.images[0]}
                                            alt=""
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <Package className="h-10 w-10 text-slate-300" />
                                    )}
                                </div>

                                {form.images.length > 1 && (
                                    <div className="flex flex-wrap gap-1 p-2 border-b border-slate-100 max-h-20 overflow-y-auto">
                                        {form.images.slice(1).map((img, i) => (
                                            <div
                                                key={i}
                                                className="w-8 h-8 rounded overflow-hidden border border-slate-200 shrink-0"
                                            >
                                                <img
                                                    src={img}
                                                    alt=""
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="p-2 space-y-1">
                                    <p className="text-[11px] uppercase text-slate-500">
                                        {form.brand || "Brand"}
                                    </p>
                                    <p className="text-[13px] font-semibold text-slate-900 line-clamp-2">
                                        {form.name || "Product name"}
                                    </p>
                                    <div className="flex items-baseline gap-1.5 pt-1">
                                        <span className="text-[13px] font-bold text-slate-900">
                                            KES{" "}
                                            {form.salePrice
                                                ? Number(
                                                    form.salePrice,
                                                ).toLocaleString()
                                                : form.price
                                                    ? Number(
                                                        form.price,
                                                    ).toLocaleString()
                                                    : "0"}
                                        </span>
                                        {form.salePrice && form.price && (
                                            <span className="text-[13px] text-slate-400 line-through">
                                                KES{" "}
                                                {Number(
                                                    form.price,
                                                ).toLocaleString()}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-1 flex-wrap pt-1">
                                        <span
                                            className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded ${form.status === "published"
                                                ? "bg-emerald-50 text-emerald-700"
                                                : "bg-amber-50 text-amber-700"
                                                }`}
                                        >
                                            {form.status === "published"
                                                ? "Published"
                                                : "Draft"}
                                        </span>
                                        {(form.barcode || barcodeInput.trim()) && (
                                            <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-blue-50 text-blue-950 max-w-full">
                                                <Barcode className="w-3 h-3 shrink-0" />
                                                <span className="font-mono truncate">
                                                    {form.barcode || barcodeInput.trim()}
                                                </span>
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-between gap-2 px-3 py-2 border-t border-slate-200 shrink-0 bg-white">
                    <p className="text-[13px] text-slate-500 hidden sm:block">
                        Fields marked with * are required
                    </p>
                    <div className="flex items-center gap-2 ml-auto">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving || processingImages}
                            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium px-3 py-2 rounded text-[13px] transition-colors disabled:opacity-60"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={!canSave || saving}
                            className="inline-flex items-center gap-1.5 bg-blue-950 hover:bg-blue-900 text-white font-medium px-4 py-2 rounded text-[13px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {saving ? (
                                <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Saving…
                                </>
                            ) : (
                                <>
                                    {!isEdit && <Plus className="h-3.5 w-3.5" />}
                                    {isEdit ? "Save changes" : "Save product"}
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {scanOpen && (
                <div
                    className="fixed inset-0 z-[120] bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-2"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="bg-white border border-slate-200 rounded max-w-md w-full overflow-hidden">
                        <div className="flex items-center justify-between p-2 border-b border-slate-200">
                            <div className="flex items-center gap-2">
                                <Camera className="w-4 h-4 text-blue-950" />
                                <h3 className="text-[13px] font-semibold text-slate-900">
                                    Scan barcode
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={stopScan}
                                className="w-8 h-8 rounded bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600"
                                aria-label="Close scanner"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-2 space-y-2">
                            {scanError ? (
                                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded text-[13px] flex items-start gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                    <span>{scanError}</span>
                                </div>
                            ) : (
                                <div className="relative bg-black rounded overflow-hidden">
                                    <video
                                        ref={scanVideoRef}
                                        autoPlay
                                        muted
                                        playsInline
                                        className="w-full h-64 object-cover"
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                        <div className="w-56 h-32 border-2 border-white/70 rounded" />
                                    </div>
                                </div>
                            )}
                            <p className="text-[12px] text-slate-500 text-center">
                                Point the camera at a barcode. Scanning starts
                                automatically.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function Field({
    label,
    value,
    onChange,
    type = "text",
    placeholder,
    hint,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    type?: string;
    placeholder?: string;
    hint?: string;
}) {
    return (
        <label className="block">
            <span className="block text-[13px] font-medium text-slate-700 mb-1">
                {label}
            </span>
            <input
                type={type}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="w-full bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-950"
            />
            {hint && (
                <p className="text-[11px] text-slate-400 mt-1">{hint}</p>
            )}
        </label>
    );
}

function FloatingSelect({
    label,
    value,
    options,
    onChange,
    placeholder = "Select…",
    loading = false,
    disabled = false,
    searchable = true,
}: {
    label?: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (value: string) => void;
    placeholder?: string;
    loading?: boolean;
    disabled?: boolean;
    searchable?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [coords, setCoords] = useState<{
        top: number;
        left: number;
        width: number;
        flipAbove: boolean;
    } | null>(null);

    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const dropdownRef = useRef<HTMLDivElement | null>(null);
    const searchRef = useRef<HTMLInputElement | null>(null);

    const selected = options.find((o) => o.value === value);

    useLayoutEffect(() => {
        if (!open || !triggerRef.current) return;

        const rect = triggerRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        const estimatedHeight = 260;
        const flipAbove =
            spaceBelow < estimatedHeight && rect.top > estimatedHeight;

        setCoords({
            top: flipAbove ? rect.top - 4 : rect.bottom + 4,
            left: rect.left,
            width: rect.width,
            flipAbove,
        });
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onResize = () => {
            if (!triggerRef.current) return;
            const rect = triggerRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const estimatedHeight = 260;
            const flipAbove =
                spaceBelow < estimatedHeight && rect.top > estimatedHeight;
            setCoords({
                top: flipAbove ? rect.top - 4 : rect.bottom + 4,
                left: rect.left,
                width: rect.width,
                flipAbove,
            });
        };
        window.addEventListener("resize", onResize);
        return () => window.removeEventListener("resize", onResize);
    }, [open]);

    useEffect(() => {
        if (!open) return;

        const onDoc = (e: MouseEvent) => {
            const t = e.target as Node;
            if (
                triggerRef.current?.contains(t) ||
                dropdownRef.current?.contains(t)
            ) {
                return;
            }
            setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.stopPropagation();
                setOpen(false);
            }
        };

        document.addEventListener("mousedown", onDoc);
        document.addEventListener("keydown", onKey, true);
        return () => {
            document.removeEventListener("mousedown", onDoc);
            document.removeEventListener("keydown", onKey, true);
        };
    }, [open]);

    useEffect(() => {
        if (open) {
            setQuery("");
            requestAnimationFrame(() => searchRef.current?.focus());
        }
    }, [open]);

    const filtered = query
        ? options.filter((o) =>
            o.label.toLowerCase().includes(query.toLowerCase()),
        )
        : options;

    const handleSelect = (v: string) => {
        onChange(v);
        setOpen(false);
    };

    return (
        <div>
            {label && (
                <label className="block text-[13px] font-medium text-slate-700 mb-1">
                    {label}
                </label>
            )}

            <button
                ref={triggerRef}
                type="button"
                onClick={() => !disabled && !loading && setOpen((v) => !v)}
                disabled={disabled || loading}
                className={`w-full flex items-center justify-between gap-1 bg-white border border-slate-200 rounded px-3 py-2 text-[13px] text-left transition-colors focus:outline-none focus:ring-1 focus:ring-blue-950 disabled:opacity-60 ${open ? "border-blue-950 ring-1 ring-blue-950" : ""
                    }`}
            >
                <span
                    className={
                        selected
                            ? "text-slate-900 truncate"
                            : "text-slate-400 truncate"
                    }
                >
                    {loading
                        ? "Loading…"
                        : selected
                            ? selected.label
                            : placeholder}
                </span>
                <ChevronDown
                    className={`h-3.5 w-3.5 text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""
                        }`}
                />
            </button>

            {open &&
                coords &&
                createPortal(
                    <div
                        ref={dropdownRef}
                        style={{
                            position: "fixed",
                            top: coords.flipAbove ? undefined : coords.top,
                            bottom: coords.flipAbove
                                ? window.innerHeight - coords.top
                                : undefined,
                            left: coords.left,
                            width: coords.width,
                            zIndex: 9999,
                        }}
                        className="bg-white border border-slate-200 rounded overflow-hidden flex flex-col"
                    >
                        {searchable && options.length > 6 && (
                            <div className="relative border-b border-slate-100 shrink-0">
                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                    ref={searchRef}
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search…"
                                    className="w-full bg-white pl-9 pr-3 py-2 text-[13px] text-slate-900 placeholder-slate-400 focus:outline-none"
                                />
                            </div>
                        )}

                        <div className="overflow-y-auto max-h-60 py-1">
                            {filtered.length === 0 ? (
                                <p className="px-3 py-2 text-[13px] text-slate-400">
                                    No matches
                                </p>
                            ) : (
                                filtered.map((opt) => {
                                    const isSelected = opt.value === value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            onClick={() =>
                                                handleSelect(opt.value)
                                            }
                                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] text-left transition-colors ${isSelected
                                                ? "bg-blue-50 text-blue-950 font-medium"
                                                : "text-slate-700 hover:bg-slate-50"
                                                }`}
                                        >
                                            <span className="truncate">
                                                {opt.label}
                                            </span>
                                            {isSelected && (
                                                <Check className="w-3.5 h-3.5 shrink-0" />
                                            )}
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>,
                    document.body,
                )}
        </div>
    );
}
