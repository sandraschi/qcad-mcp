import { create } from "zustand";
import { API_BASE } from "../lib/api";

export interface ProviderState {
	id: string;
	name: string;
	endpoint: string;
	status: "probing" | "detected" | "not_found";
	models: string[];
}

export interface LoadedEntry {
	name: string;
	size_vram_mb: number;
	expires_at: string;
}

export interface GpuEntry {
	index: number;
	name: string;
	total_mb: number;
	used_mb: number;
	free_mb: number;
}

const PROVIDER_KEY = "llm_provider";
const MODEL_KEY = "llm_model";

const PROVIDERS = [
	{ id: "ollama", name: "Ollama", endpoint: "http://127.0.0.1:11434" },
	{ id: "lmstudio", name: "LM Studio", endpoint: "http://127.0.0.1:1234" },
	{ id: "vllm", name: "vLLM", endpoint: "http://127.0.0.1:8000" },
];

function storageGet(key: string): string {
	try {
		return localStorage.getItem(key) || "";
	} catch {
		return "";
	}
}

function storageSet(key: string, value: string) {
	try {
		if (value) localStorage.setItem(key, value);
		else localStorage.removeItem(key);
	} catch {
		/* quota */
	}
}

interface Discovered {
	name: string;
	detected: boolean;
	models: string[];
}

/** Ask our backend, not the engines: Ollama answers the installed app's origin (tauri.localhost) with 403. */
async function discover(): Promise<Discovered[] | null> {
	try {
		const r = await fetch(`${API_BASE}/api/llm/discover`, { signal: AbortSignal.timeout(12000) });
		return r.ok ? ((await r.json()).providers as Discovered[]) : null;
	} catch {
		return null;
	}
}

interface LlmStore {
	providers: ProviderState[];
	selectedProvider: string;
	selectedModel: string;
	loaded: LoadedEntry[];
	gpus: GpuEntry[];
	probing: boolean;
	probed: boolean;
	probeAll: () => Promise<void>;
	refreshModels: () => Promise<void>;
	refreshTelemetry: () => Promise<void>;
	selectProvider: (name: string) => void;
	selectModel: (model: string) => void;
}

export const useLlm = create<LlmStore>()((set, get) => ({
	providers: PROVIDERS.map((p) => ({ ...p, status: "probing" as const, models: [] })),
	selectedProvider: storageGet(PROVIDER_KEY),
	selectedModel: storageGet(MODEL_KEY),
	loaded: [],
	gpus: [],
	probing: false,
	probed: false,

	probeAll: async () => {
		if (get().probing) return;
		set({ probing: true });
		const found = await discover();
		const results = PROVIDERS.map((p) => {
			const hit = found?.find((f) => f.name === p.id);
			return {
				...p,
				status: (hit?.detected ? "detected" : "not_found") as ProviderState["status"],
				models: hit?.models ?? [],
			};
		});
		if (!found) {
			// The backend is not up yet: leave `probed` false so the next connect asks again.
			set({ providers: results, probing: false });
			return;
		}
		// Restore persisted selection only if that provider is actually detected.
		const saved = storageGet(PROVIDER_KEY);
		const savedDetected = results.some((p) => p.name === saved && p.status === "detected");
		const selectedProvider = savedDetected ? saved : (results.find((p) => p.status === "detected")?.name ?? "");
		set({ providers: results, selectedProvider, probing: false, probed: true });
		if (selectedProvider) await get().refreshModels();
	},

	refreshModels: async () => {
		const { providers, selectedProvider, selectedModel } = get();
		const p = providers.find((pr) => pr.name === selectedProvider && pr.status === "detected");
		if (!p) return;
		const models = (await discover())?.find((f) => f.name === p.id)?.models;
		if (!models) return;
		set({
			providers: providers.map((pr) => (pr.name === p.name ? { ...pr, models } : pr)),
		});
		// Never auto-pick (fleet BUG-030); drop stale selections the engine no longer has.
		if (selectedModel && !models.includes(selectedModel)) {
			set({ selectedModel: "" });
			storageSet(MODEL_KEY, "");
		}
	},

	refreshTelemetry: async () => {
		const { selectedProvider, providers } = get();
		const endpoint = providers.find((p) => p.name === selectedProvider)?.endpoint ?? "";
		try {
			const r = await fetch(API_BASE + `/api/llm/loaded?provider=ollama&endpoint=${encodeURIComponent(endpoint)}`);
			const j = await r.json();
			if (Array.isArray(j.models)) set({ loaded: j.models });
		} catch {
			/* engine unreachable */
		}
		try {
			const r = await fetch(API_BASE + "/api/llm/gpus");
			const j = await r.json();
			if (Array.isArray(j.gpus)) set({ gpus: j.gpus });
		} catch {
			/* no telemetry */
		}
	},

	selectProvider: (name: string) => {
		set({ selectedProvider: name, selectedModel: "" });
		storageSet(PROVIDER_KEY, name);
		storageSet(MODEL_KEY, "");
		void get().refreshModels();
	},

	selectModel: (model: string) => {
		set({ selectedModel: model });
		storageSet(MODEL_KEY, model);
	},
}));

export function llmAvailable(s: Pick<LlmStore, "providers">): boolean {
	return s.providers.some((p) => p.status === "detected");
}
