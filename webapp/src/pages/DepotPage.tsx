import {
	AlertTriangle,
	Circle,
	CornerDownRight,
	Download,
	EyeOff,
	FileText,
	Grid3X3,
	Layers,
	List,
	Loader2,
	Minus,
	Pencil,
	Plus,
	RefreshCw,
	Save,
	Search,
	Square,
	Trash2,
	Type,
	Upload,
	X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import StlViewer from "../components/StlViewer";
import { API_BASE, toolCallBody } from "../lib/api";

type DxfFile = {
	name: string;
	size_kb: number;
	size_bytes: number;
	modified: string;
	meta: {
		created?: string;
		description?: string;
		tags?: string[];
		entity_count?: number;
	};
};

type EntityType = "line" | "rect" | "circle" | "text" | "polyline";

type EntitySpec = {
	type: EntityType;
	// line
	x1?: number;
	y1?: number;
	x2?: number;
	y2?: number;
	// rect
	x?: number;
	y?: number;
	w?: number;
	h?: number;
	// circle
	cx?: number;
	cy?: number;
	r?: number;
	// text
	content?: string;
	height?: number;
	// polyline
	points?: number[][];
	closed?: boolean;
	// all
	layer?: string;
};

const ENTITY_COLORS: Record<EntityType, string> = {
	line: "text-blue-400",
	rect: "text-emerald-400",
	circle: "text-amber-400",
	text: "text-indigo-400",
	polyline: "text-rose-400",
};

const ENTITY_ICONS: Record<EntityType, React.ComponentType<{ size?: number; className?: string }>> = {
	line: Minus,
	rect: Square,
	circle: Circle,
	text: Type,
	polyline: CornerDownRight,
};

const DEFAULT_ENTITIES: Record<EntityType, EntitySpec> = {
	line: { type: "line", x1: 0, y1: 0, x2: 100, y2: 0, layer: "0" },
	rect: { type: "rect", x: 0, y: 0, w: 100, h: 80, layer: "0" },
	circle: { type: "circle", cx: 50, cy: 50, r: 30, layer: "0" },
	text: { type: "text", x: 10, y: 10, content: "Label", height: 5, layer: "0" },
	polyline: {
		type: "polyline",
		points: [
			[0, 0],
			[100, 0],
			[100, 50],
		],
		closed: false,
		layer: "0",
	},
};

function formatDate(iso: string) {
	try {
		return new Date(iso).toLocaleString();
	} catch {
		return iso;
	}
}

function timeAgo(iso: string) {
	try {
		const diff = Date.now() - new Date(iso).getTime();
		const mins = Math.floor(diff / 60000);
		if (mins < 1) return "just now";
		if (mins < 60) return `${mins}m ago`;
		const hrs = Math.floor(mins / 60);
		if (hrs < 24) return `${hrs}h ago`;
		const days = Math.floor(hrs / 24);
		return `${days}d ago`;
	} catch {
		return "";
	}
}

interface PlanInfoResult {
	entity_total: number;
	entity_counts: Record<string, number>;
	layers: Array<{ name: string; color: number; frozen?: boolean }>;
}

export default function DepotPage() {
	const [files, setFiles] = useState<DxfFile[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [search, setSearch] = useState("");
	const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
	const [selectedFile, setSelectedFile] = useState<string | null>(null);
	const [previewUrl, setPreviewUrl] = useState("");
	const [fileInfo, setFileInfo] = useState<PlanInfoResult | null>(null);

	// Dialogs
	const [showCreate, setShowCreate] = useState(false);
	const [renameTarget, setRenameTarget] = useState<string | null>(null);
	const [renameValue, setRenameValue] = useState("");
	const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

	// Create form
	const [createName, setCreateName] = useState("");
	const [createDesc, setCreateDesc] = useState("");
	const [createLayers, setCreateLayers] = useState<string>("0");
	const [createEntities, setCreateEntities] = useState<EntitySpec[]>([
		{ type: "rect", x: 0, y: 0, w: 10000, h: 8000, layer: "walls" },
	]);
	const [creating, setCreating] = useState(false);

	// Upload
	const [uploading, setUploading] = useState(false);

	// SVG preview for non-selected files (generate on hover/click)
	const [generatingPreview, setGeneratingPreview] = useState<string | null>(null);

	const loadFiles = useCallback(async () => {
		setLoading(true);
		try {
			const r = await fetch(API_BASE + "/api/v1/depot");
			const j = await r.json();
			setFiles(j.files || []);
		} catch {
			setError("Failed to load depot");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		loadFiles();
	}, [loadFiles]);

	// Single document-level Escape closes any dialog (replaces per-dialog key handlers).
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") {
				setShowCreate(false);
				setRenameTarget(null);
				setDeleteTarget(null);
			}
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, []);

	const filtered = files.filter(
		(f) =>
			f.name.toLowerCase().includes(search.toLowerCase()) ||
			(f.meta.description || "").toLowerCase().includes(search.toLowerCase()),
	);

	const selectFile = async (name: string) => {
		setSelectedFile(name);
		setPreviewUrl("");
		setFileInfo(null);

		// STL files get the 3D viewer — no SVG/info pipeline (DXF-only tools).
		if (/\.stl$/i.test(name)) {
			return;
		}

		// Generate preview SVG
		setGeneratingPreview(name);
		try {
			const svgR = await fetch(API_BASE + "/api/v1/control/tool", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(
					toolCallBody("plan_to_svg", {
						file_name: name,
						output_name: `_preview_${name}.svg`,
						background: "#0a0a0c",
					}),
				),
			});
			const svgJ = await svgR.json();
			if (svgJ.success) setPreviewUrl(`/api/v1/download/${svgJ.output}?t=${Date.now()}`);
		} catch {}
		setGeneratingPreview(null);

		// Get info
		try {
			const infoR = await fetch(API_BASE + "/api/v1/control/tool", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(toolCallBody("plan_info", { file_name: name })),
			});
			const infoJ = await infoR.json();
			if (infoJ.success) setFileInfo(infoJ.data);
		} catch {}
	};

	const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		setUploading(true);
		setError("");
		try {
			const fd = new FormData();
			fd.append("file", file);
			const r = await fetch(API_BASE + "/api/v1/upload", {
				method: "POST",
				body: fd,
			});
			const j = await r.json();
			if (!j.success) throw new Error(j.detail || "Upload failed");
			await loadFiles();
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : String(err) || "Upload failed");
		} finally {
			setUploading(false);
			e.target.value = "";
		}
	};

	const handleCreate = async () => {
		if (!createName) {
			setError("Filename required");
			return;
		}
		setCreating(true);
		setError("");
		try {
			const uniqueLayers = [...new Set(createEntities.map((e) => e.layer || "0"))];
			const layers = uniqueLayers.map((name, i) => ({
				name,
				color: [7, 5, 3, 2, 6, 1][i % 6],
			}));

			const r = await fetch(API_BASE + "/api/v1/depot/create", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					filename: createName.endsWith(".dxf") ? createName : `${createName}.dxf`,
					entities: createEntities,
					layers,
					description: createDesc,
				}),
			});
			const j = await r.json();
			if (!j.success) throw new Error(j.error || "Creation failed");

			setShowCreate(false);
			setCreateName("");
			setCreateDesc("");
			setCreateEntities([{ type: "rect", x: 0, y: 0, w: 10000, h: 8000, layer: "walls" }]);
			await loadFiles();
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : String(err));
		} finally {
			setCreating(false);
		}
	};

	const handleRename = async () => {
		if (!renameTarget || !renameValue) return;
		try {
			const r = await fetch(API_BASE + `/api/v1/depot/${encodeURIComponent(renameTarget)}`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					name: renameValue.endsWith(".dxf") ? renameValue : `${renameValue}.dxf`,
				}),
			});
			if (!r.ok) {
				const j = await r.json();
				throw new Error(j.detail || "Rename failed");
			}
			setRenameTarget(null);
			if (selectedFile === renameTarget) setSelectedFile(null);
			await loadFiles();
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : String(err));
		}
	};

	const handleDelete = async () => {
		if (!deleteTarget) return;
		try {
			const r = await fetch(API_BASE + `/api/v1/depot/${encodeURIComponent(deleteTarget)}`, { method: "DELETE" });
			if (!r.ok) {
				const j = await r.json();
				throw new Error(j.detail || "Delete failed");
			}
			setDeleteTarget(null);
			if (selectedFile === deleteTarget) setSelectedFile(null);
			await loadFiles();
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : String(err));
		}
	};

	const handleExport = async (format: string) => {
		if (!selectedFile) return;
		try {
			const outName = `${selectedFile.replace(/\.(dxf|dwg)$/i, "")}.${format}`;
			const r = await fetch(API_BASE + "/api/v1/control/tool", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(toolCallBody("plan_export", { file_name: selectedFile, format, output_name: outName })),
			});
			const j = await r.json();
			if (j.success) window.open(`/api/v1/download/${j.output}`, "_blank");
			else setError(j.error || "Export failed");
		} catch (err: unknown) {
			setError(err instanceof Error ? err.message : String(err));
		}
	};

	const addEntity = (type: EntityType) => {
		setCreateEntities([...createEntities, { ...DEFAULT_ENTITIES[type] }]);
	};

	const updateEntity = (idx: number, patch: Partial<EntitySpec>) => {
		setCreateEntities(createEntities.map((e, i) => (i === idx ? { ...e, ...patch } : e)));
	};

	const removeEntity = (idx: number) => {
		setCreateEntities(createEntities.filter((_, i) => i !== idx));
	};

	const fileTypeIcon = (name: string) => {
		const ext = name.split(".").pop()?.toLowerCase();
		if (ext === "dxf") return <FileText size={16} className="text-amber-400" />;
		return <FileText size={16} className="text-slate-300" />;
	};

	return (
		<div className="space-y-4 max-w-7xl mx-auto" data-testid="depot-page">
			{/* Header */}
			<div className="flex items-center justify-between flex-wrap gap-3">
				<h1 className="text-2xl font-bold text-white flex items-center gap-3" data-testid="depot-title">
					<FileText className="text-amber-400" /> CAD Depot
				</h1>
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={loadFiles}
						data-testid="depot-refresh"
						className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-white/10 text-sm text-slate-300 hover:text-white hover:bg-white/10"
					>
						<RefreshCw size={14} /> Refresh
					</button>
					<label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer">
						<Upload size={14} /> {uploading ? "Uploading..." : "Upload to Depot"}
						<input type="file" accept=".dxf,.dwg" className="hidden" onChange={handleUpload} disabled={uploading} />
					</label>
					<button
						type="button"
						onClick={() => setShowCreate(true)}
						className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold"
					>
						<Plus size={14} /> New DXF
					</button>
				</div>
			</div>

			{error && (
				<div className="p-3 rounded-xl bg-red-950/40 border border-red-500/20 text-red-400 text-sm flex items-center gap-2">
					<AlertTriangle size={14} /> {error}
					<button type="button" onClick={() => setError("")} className="ml-auto text-red-400 hover:text-red-300">
						<X size={14} />
					</button>
				</div>
			)}

			{/* Search + view toggle */}
			<div className="flex items-center gap-3">
				<div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/10 bg-[#1e1e26] flex-1 max-w-md">
					<Search size={14} className="text-slate-300 shrink-0" />
					<input
						type="text"
						placeholder="Search files..."
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						className="bg-transparent text-sm text-slate-200 placeholder-slate-600 outline-none w-full"
					/>
				</div>
				<div className="flex gap-1 p-1 bg-white/10 rounded-xl">
					<button
						type="button"
						onClick={() => setViewMode("grid")}
						className={`p-1.5 rounded-lg ${viewMode === "grid" ? "bg-amber-600 text-white" : "text-slate-300 hover:text-slate-300"}`}
					>
						<Grid3X3 size={14} />
					</button>
					<button
						type="button"
						onClick={() => setViewMode("list")}
						className={`p-1.5 rounded-lg ${viewMode === "list" ? "bg-amber-600 text-white" : "text-slate-300 hover:text-slate-300"}`}
					>
						<List size={14} />
					</button>
				</div>
				<span className="text-sm text-slate-300">
					{files.length} file{files.length !== 1 ? "s" : ""}
				</span>
			</div>

			{/* File grid/list */}
			{loading ? (
				<div className="flex items-center justify-center py-20">
					<Loader2 className="animate-spin text-amber-400" size={32} />
				</div>
			) : filtered.length === 0 ? (
				<div className="text-center py-20 text-slate-300 space-y-3">
					<FileText size={48} className="mx-auto opacity-30" />
					<p className="text-lg">{files.length === 0 ? "Depot is empty" : "No files match your search"}</p>
					<p className="text-sm">
						{files.length === 0
							? "Upload a DXF file or create a new one to get started."
							: "Try a different search term."}
					</p>
					{files.length === 0 && (
						<div className="flex gap-3 justify-center mt-4">
							<label className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer">
								<Upload size={14} /> Upload to Depot
								<input type="file" accept=".dxf,.dwg" className="hidden" onChange={handleUpload} />
							</label>
							<button
								type="button"
								onClick={() => setShowCreate(true)}
								className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold"
							>
								<Plus size={14} /> Create New
							</button>
						</div>
					)}
				</div>
			) : viewMode === "grid" ? (
				<div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
					{filtered.map((f) => (
						// biome-ignore lint/a11y/useSemanticElements: card hosts inner buttons, cannot be a <button>
						<div
							key={f.name}
							role="button"
							tabIndex={0}
							onClick={() => selectFile(f.name)}
							onKeyDown={(e) => {
								if (e.key === "Enter" || e.key === " ") {
									e.preventDefault();
									selectFile(f.name);
								}
							}}
							className={`bg-[#1e1e26] border rounded-2xl p-4 cursor-pointer transition-all hover:border-amber-500/30 space-y-2 ${
								selectedFile === f.name ? "border-amber-500/50 bg-amber-500/5" : "border-white/10"
							}`}
						>
							<div className="flex items-start justify-between">
								{fileTypeIcon(f.name)}
								<div className="flex gap-1">
									<button
										type="button"
										onClick={(e) => {
											e.stopPropagation();
											setRenameTarget(f.name);
											setRenameValue(f.name.replace(/\.dxf$/i, ""));
										}}
										className="text-slate-300 hover:text-slate-300 p-0.5"
									>
										<Pencil size={12} />
									</button>
									<button
										type="button"
										onClick={(e) => {
											e.stopPropagation();
											setDeleteTarget(f.name);
										}}
										className="text-slate-300 hover:text-red-400 p-0.5"
									>
										<Trash2 size={12} />
									</button>
								</div>
							</div>
							<p className="text-sm font-medium text-slate-200 truncate">{f.name}</p>
							<div className="flex items-center justify-between text-sm text-slate-300">
								<span>{f.size_kb} KB</span>
								<span>{timeAgo(f.modified)}</span>
							</div>
							{f.meta.entity_count !== undefined && (
								<div className="flex items-center gap-1 text-sm text-slate-300">
									<Layers size={10} /> {f.meta.entity_count} entities
								</div>
							)}
						</div>
					))}
				</div>
			) : (
				<div className="bg-[#1e1e26] border border-white/10 rounded-2xl overflow-hidden">
					<table className="w-full text-sm">
						<thead>
							<tr className="text-left text-slate-300 border-b border-white/10">
								<th className="py-3 px-4 font-medium">Name</th>
								<th className="py-3 px-4 font-medium">Size</th>
								<th className="py-3 px-4 font-medium">Modified</th>
								<th className="py-3 px-4 font-medium">Entities</th>
								<th className="py-3 px-4 font-medium">Actions</th>
							</tr>
						</thead>
						<tbody>
							{filtered.map((f) => (
								// biome-ignore lint/a11y/useSemanticElements: row hosts inner buttons, cannot be a <button>
								<tr
									key={f.name}
									role="button"
									tabIndex={0}
									onClick={() => selectFile(f.name)}
									onKeyDown={(e) => {
										if (e.key === "Enter" || e.key === " ") {
											e.preventDefault();
											selectFile(f.name);
										}
									}}
									className={`border-b border-white/[0.02] cursor-pointer hover:bg-white/[0.02] ${
										selectedFile === f.name ? "bg-amber-500/5" : ""
									}`}
								>
									<td className="py-3 px-4">
										<span className="flex items-center gap-2 text-slate-300">
											{fileTypeIcon(f.name)} {f.name}
										</span>
									</td>
									<td className="py-3 px-4 text-slate-300">{f.size_kb} KB</td>
									<td className="py-3 px-4 text-slate-300">{formatDate(f.modified)}</td>
									<td className="py-3 px-4 text-slate-300">{f.meta.entity_count ?? "—"}</td>
									<td className="py-3 px-4">
										<div className="flex gap-1">
											<button
												type="button"
												onClick={(e) => {
													e.stopPropagation();
													setRenameTarget(f.name);
													setRenameValue(f.name.replace(/\.dxf$/i, ""));
												}}
												className="p-1 text-slate-300 hover:text-slate-300 rounded"
											>
												<Pencil size={13} />
											</button>
											<button
												type="button"
												onClick={(e) => {
													e.stopPropagation();
													setDeleteTarget(f.name);
												}}
												className="p-1 text-slate-300 hover:text-red-400 rounded"
											>
												<Trash2 size={13} />
											</button>
											<a
												href={`${API_BASE}/api/v1/depot/${encodeURIComponent(f.name)}`}
												download
												onClick={(e) => e.stopPropagation()}
												className="p-1 text-slate-300 hover:text-emerald-400 rounded"
											>
												<Download size={13} />
											</a>
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}

			{/* Detail panel */}
			{selectedFile && (
				<div className="bg-[#1e1e26] border border-white/10 rounded-2xl overflow-hidden">
					<div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
						<h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
							<FileText size={16} className="text-amber-400" /> {selectedFile}
						</h3>
						<div className="flex items-center gap-2">
							{/\.stl$/i.test(selectedFile) ? null : (
								<>
									<button
										type="button"
										onClick={async () => {
											await fetch(`${API_BASE}/api/v1/qcad/show`, {
												method: "POST",
												headers: { "Content-Type": "application/json" },
												body: JSON.stringify({ file_name: selectedFile }),
											});
										}}
										className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-bold"
									>
										Open in QCAD Pro
									</button>
									<button
										type="button"
										onClick={() => handleExport("svg")}
										className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/10 text-sm text-slate-300 hover:text-white"
									>
										Export SVG
									</button>
									<button
										type="button"
										onClick={() => handleExport("pdf")}
										className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-white/10 text-sm text-slate-300 hover:text-white"
									>
										Export PDF
									</button>
								</>
							)}
							<a
								href={`/api/v1/depot/${encodeURIComponent(selectedFile)}`}
								download
								className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold"
							>
								<Download size={12} /> Download from Depot
							</a>
							<button
								type="button"
								onClick={() => setSelectedFile(null)}
								className="text-slate-300 hover:text-slate-300 p-1"
							>
								<X size={14} />
							</button>
						</div>
					</div>

					<div className="grid grid-cols-1 lg:grid-cols-3 gap-4 p-4">
						{/* Preview (3D for STL, SVG for DXF/DWG) */}
						<div
							className="lg:col-span-2 bg-[#0a0a0c] border border-white/10 rounded-xl overflow-auto"
							style={{ maxHeight: "50vh" }}
						>
							{/\.stl$/i.test(selectedFile) ? (
								<StlViewer url={`/api/v1/depot/${encodeURIComponent(selectedFile)}`} filename={selectedFile} />
							) : generatingPreview === selectedFile ? (
								<div className="flex items-center justify-center h-64">
									<Loader2 className="animate-spin text-slate-300" size={24} />
								</div>
							) : previewUrl ? (
								<img src={previewUrl} alt="Preview" className="w-full" />
							) : (
								<div className="flex items-center justify-center h-64 text-slate-300 text-sm">
									Preview not available
								</div>
							)}
						</div>

						{/* Metadata */}
						<div className="space-y-3">
							<div className="bg-[#0a0a0c] border border-white/10 rounded-xl p-3 space-y-2">
								<h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Info</h4>
								{(() => {
									const f = files.find((x) => x.name === selectedFile);
									if (!f) return null;
									return (
										<>
											<div className="flex justify-between text-sm">
												<span className="text-slate-300">Size</span>
												<span className="text-slate-300">{f.size_kb} KB</span>
											</div>
											<div className="flex justify-between text-sm">
												<span className="text-slate-300">Created</span>
												<span className="text-slate-300">{f.meta.created ? formatDate(f.meta.created) : "—"}</span>
											</div>
											<div className="flex justify-between text-sm">
												<span className="text-slate-300">Modified</span>
												<span className="text-slate-300">{formatDate(f.modified)}</span>
											</div>
											{f.meta.description && (
												<div className="text-sm text-slate-300 pt-1 border-t border-white/10">{f.meta.description}</div>
											)}
										</>
									);
								})()}
							</div>

							{fileInfo && (
								<div className="bg-[#0a0a0c] border border-white/10 rounded-xl p-3 space-y-2">
									<h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Entities</h4>
									{Object.entries(fileInfo.entity_counts || {}).map(([type, count]) => (
										<div key={type} className="flex justify-between text-sm">
											<span className="text-slate-300">{type}</span>
											<span className="text-slate-300">{String(count)}</span>
										</div>
									))}
									<div className="flex justify-between text-sm font-bold pt-1 border-t border-white/10">
										<span className="text-slate-300">Total</span>
										<span className="text-slate-200">{fileInfo.entity_total}</span>
									</div>
								</div>
							)}

							{fileInfo?.layers && (
								<div className="bg-[#0a0a0c] border border-white/10 rounded-xl p-3 space-y-2">
									<h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Layers</h4>
									{fileInfo.layers.map((l: { name: string; color: number; frozen?: boolean }) => (
										<div key={l.name} className="flex items-center gap-2 text-sm">
											<span
												className="w-3 h-3 rounded-full"
												style={{
													backgroundColor:
														l.color === 7
															? "#ccc"
															: l.color === 1
																? "#f00"
																: l.color === 2
																	? "#ff0"
																	: l.color === 3
																		? "#0f0"
																		: l.color === 4
																			? "#0ff"
																			: l.color === 5
																				? "#00f"
																				: l.color === 6
																					? "#f0f"
																					: "#888",
												}}
											/>
											<span className="text-slate-300">{l.name}</span>
											{l.frozen && <EyeOff size={10} className="text-slate-300" />}
										</div>
									))}
								</div>
							)}

							<div className="flex gap-2">
								<button
									type="button"
									onClick={() => {
										setRenameTarget(selectedFile);
										setRenameValue(selectedFile.replace(/\.dxf$/i, ""));
									}}
									className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-white/10 text-sm text-slate-300 hover:text-white"
								>
									<Pencil size={12} /> Rename
								</button>
								<button
									type="button"
									onClick={() => setDeleteTarget(selectedFile)}
									className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-red-500/20 text-sm text-red-400 hover:bg-red-500/10"
								>
									<Trash2 size={12} /> Delete
								</button>
							</div>
						</div>
					</div>
				</div>
			)}

			{/* Create DXF Dialog */}
			{showCreate && (
				<>
					<button
						type="button"
						aria-label="Close dialog"
						onClick={() => setShowCreate(false)}
						className="fixed inset-0 z-50 bg-black/60"
					/>
					<div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
						<div className="bg-[#1e1e26] border border-white/10 rounded-2xl p-6 max-w-lg w-full mx-4 max-h-[80vh] overflow-y-auto pointer-events-auto">
							<div className="flex items-center justify-between mb-4">
								<h2 className="text-lg font-bold text-white flex items-center gap-2">
									<Plus size={18} className="text-amber-400" /> Create DXF
								</h2>
								<button
									type="button"
									onClick={() => setShowCreate(false)}
									className="text-slate-300 hover:text-slate-300"
								>
									<X size={18} />
								</button>
							</div>

							<div className="space-y-3">
								<label htmlFor="create-filename" className="block text-sm text-slate-300">
									Filename
								</label>
								<input
									id="create-filename"
									value={createName}
									onChange={(e) => setCreateName(e.target.value)}
									placeholder="my_floorplan.dxf"
									className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none focus:border-amber-500/30"
								/>

								<label htmlFor="create-desc" className="block text-sm text-slate-300">
									Description (optional)
								</label>
								<input
									id="create-desc"
									value={createDesc}
									onChange={(e) => setCreateDesc(e.target.value)}
									placeholder="A simple floor plan"
									className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none focus:border-amber-500/30"
								/>

								<label htmlFor="create-layers" className="block text-sm text-slate-300">
									Default Layer(s) (comma-separated)
								</label>
								<input
									id="create-layers"
									value={createLayers}
									onChange={(e) => setCreateLayers(e.target.value)}
									placeholder="walls, doors, labels"
									className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none focus:border-amber-500/30"
								/>

								<div className="flex items-center justify-between">
									<span className="text-sm font-bold text-slate-300 uppercase tracking-wider">Entities</span>
									<div className="flex gap-1">
										{(Object.keys(DEFAULT_ENTITIES) as EntityType[]).map((et) => (
											<button
												type="button"
												key={et}
												onClick={() => addEntity(et)}
												className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 text-sm text-slate-300 hover:text-white"
												title={`Add ${et}`}
											>
												{(() => {
													const Icon = ENTITY_ICONS[et];
													return <Icon size={12} />;
												})()}
												{et}
											</button>
										))}
									</div>
								</div>

								{createEntities.map((ent, idx) => (
									<div
										// biome-ignore lint/suspicious/noArrayIndexKey: volatile create-form entities
										key={idx}
										className="bg-black/30 border border-white/10 rounded-xl p-3 space-y-2"
									>
										<div className="flex items-center justify-between">
											<span className={`text-sm font-bold uppercase ${ENTITY_COLORS[ent.type]}`}>
												{(() => {
													const Icon = ENTITY_ICONS[ent.type];
													return <Icon size={12} className="inline mr-1" />;
												})()} {ent.type}
											</span>
											<button
												type="button"
												onClick={() => removeEntity(idx)}
												className="text-slate-300 hover:text-red-400"
											>
												<X size={12} />
											</button>
										</div>
										<div className="grid grid-cols-2 gap-2 text-sm">
											{ent.type === "line" && (
												<>
													<input
														type="number"
														placeholder="x1"
														value={ent.x1 ?? 0}
														onChange={(e) =>
															updateEntity(idx, {
																x1: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="number"
														placeholder="y1"
														value={ent.y1 ?? 0}
														onChange={(e) =>
															updateEntity(idx, {
																y1: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="number"
														placeholder="x2"
														value={ent.x2 ?? 100}
														onChange={(e) =>
															updateEntity(idx, {
																x2: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="number"
														placeholder="y2"
														value={ent.y2 ?? 0}
														onChange={(e) =>
															updateEntity(idx, {
																y2: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
												</>
											)}
											{ent.type === "rect" && (
												<>
													<input
														type="number"
														placeholder="x"
														value={ent.x ?? 0}
														onChange={(e) =>
															updateEntity(idx, {
																x: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="number"
														placeholder="y"
														value={ent.y ?? 0}
														onChange={(e) =>
															updateEntity(idx, {
																y: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="number"
														placeholder="width"
														value={ent.w ?? 100}
														onChange={(e) =>
															updateEntity(idx, {
																w: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="number"
														placeholder="height"
														value={ent.h ?? 80}
														onChange={(e) =>
															updateEntity(idx, {
																h: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
												</>
											)}
											{ent.type === "circle" && (
												<>
													<input
														type="number"
														placeholder="cx"
														value={ent.cx ?? 50}
														onChange={(e) =>
															updateEntity(idx, {
																cx: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="number"
														placeholder="cy"
														value={ent.cy ?? 50}
														onChange={(e) =>
															updateEntity(idx, {
																cy: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="number"
														placeholder="radius"
														value={ent.r ?? 30}
														onChange={(e) =>
															updateEntity(idx, {
																r: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<div />
												</>
											)}
											{ent.type === "text" && (
												<>
													<input
														type="number"
														placeholder="x"
														value={ent.x ?? 10}
														onChange={(e) =>
															updateEntity(idx, {
																x: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="number"
														placeholder="y"
														value={ent.y ?? 10}
														onChange={(e) =>
															updateEntity(idx, {
																y: Number.parseFloat(e.target.value) || 0,
															})
														}
														className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
													<input
														type="text"
														placeholder="Text content"
														value={ent.content ?? "Label"}
														onChange={(e) => updateEntity(idx, { content: e.target.value })}
														className="col-span-2 bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-slate-200 outline-none"
													/>
												</>
											)}
											{ent.type === "polyline" && (
												<div className="col-span-2 text-sm text-slate-300">
													{ent.points?.length} points
													<button
														type="button"
														onClick={() =>
															updateEntity(idx, {
																points: [...(ent.points || []), [0, 0]],
															})
														}
														className="ml-2 text-amber-400 hover:underline"
													>
														+ Add point
													</button>
												</div>
											)}
										</div>
										<input
											type="text"
											placeholder="layer"
											value={ent.layer || ""}
											onChange={(e) => updateEntity(idx, { layer: e.target.value })}
											className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-sm text-slate-300 outline-none"
										/>
									</div>
								))}
							</div>

							<div className="flex gap-3 mt-4">
								<button
									type="button"
									onClick={() => setShowCreate(false)}
									className="flex-1 py-2.5 rounded-xl border border-white/10 text-sm text-slate-300 hover:text-white"
								>
									Cancel
								</button>
								<button
									type="button"
									onClick={handleCreate}
									disabled={creating || !createName}
									className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-sm font-bold flex items-center justify-center gap-2"
								>
									{creating ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
									{creating ? "Creating..." : "Create DXF"}
								</button>
							</div>
						</div>
					</div>
				</>
			)}

			{/* Rename Dialog */}
			{renameTarget && (
				<>
					<button
						type="button"
						aria-label="Close dialog"
						onClick={() => setRenameTarget(null)}
						className="fixed inset-0 z-50 bg-black/60"
					/>
					<div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
						<div className="bg-[#1e1e26] border border-white/10 rounded-2xl p-6 max-w-sm w-full mx-4 pointer-events-auto">
							<h2 className="text-lg font-bold text-white mb-4">Rename File</h2>
							<input
								value={renameValue}
								onChange={(e) => setRenameValue(e.target.value)}
								placeholder="New filename"
								className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-200 outline-none focus:border-amber-500/30 mb-4"
							/>
							<p className="text-sm text-slate-300 mb-4">.dxf extension will be added automatically if omitted.</p>
							<div className="flex gap-3">
								<button
									type="button"
									onClick={() => setRenameTarget(null)}
									className="flex-1 py-2.5 rounded-xl border border-white/10 text-sm text-slate-300 hover:text-white"
								>
									Cancel
								</button>
								<button
									type="button"
									onClick={handleRename}
									disabled={!renameValue}
									className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-sm font-bold"
								>
									Rename
								</button>
							</div>
						</div>
					</div>
				</>
			)}

			{/* Delete Confirmation */}
			{deleteTarget && (
				<>
					<button
						type="button"
						aria-label="Close dialog"
						onClick={() => setDeleteTarget(null)}
						className="fixed inset-0 z-50 bg-black/60"
					/>
					<div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
						<div className="bg-[#1e1e26] border border-white/10 rounded-2xl p-6 max-w-sm w-full mx-4 pointer-events-auto">
							<div className="flex items-center gap-3 mb-4">
								<div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
									<AlertTriangle size={20} className="text-red-400" />
								</div>
								<div>
									<h2 className="text-lg font-bold text-white">Delete File</h2>
									<p className="text-sm text-slate-300">This action cannot be undone.</p>
								</div>
							</div>
							<p className="text-sm text-slate-300 mb-4">
								Are you sure you want to delete <strong className="text-white">{deleteTarget}</strong>?
							</p>
							<div className="flex gap-3">
								<button
									type="button"
									onClick={() => setDeleteTarget(null)}
									className="flex-1 py-2.5 rounded-xl border border-white/10 text-sm text-slate-300 hover:text-white"
								>
									Cancel
								</button>
								<button
									type="button"
									onClick={handleDelete}
									className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold flex items-center justify-center gap-2"
								>
									<Trash2 size={14} /> Delete
								</button>
							</div>
						</div>
					</div>
				</>
			)}
		</div>
	);
}
