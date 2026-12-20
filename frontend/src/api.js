const API_BASE = import.meta.env.VITE_API_BASE || '';

async function handleResponse(res) {
  let data;
  try {
    data = await res.json();
  } catch {
    data = { error: `Unexpected server response (${res.status}).` };
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status}).`);
    err.details = Array.isArray(data.details) ? data.details : [];
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/api/health`);
  return handleResponse(res);
}

export async function fetchSummary() {
  const res = await fetch(`${API_BASE}/api/summary`);
  return handleResponse(res);
}

export async function fetchPrediction({ state, initialProbs, days = 7, targetDay = 1 }) {
  const res = await fetch(`${API_BASE}/api/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(
      initialProbs
        ? { initial_probs: initialProbs, days, target_day: targetDay }
        : { state, days, target_day: targetDay }
    ),
  });
  return handleResponse(res);
}

export async function uploadDataset(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/api/upload`, {
    method: 'POST',
    body: formData,
  });
  return handleResponse(res);
}

export async function resetDataset() {
  const res = await fetch(`${API_BASE}/api/reset`, {
    method: 'POST',
  });
  return handleResponse(res);
}

export async function fetchDatasetRows({ page = 1, perPage = 25, filter = 'All', search = '' }) {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
    filter,
    search,
  });
  const res = await fetch(`${API_BASE}/api/dataset/rows?${params.toString()}`);
  return handleResponse(res);
}

export function getSampleCsvUrl() {
  return `${API_BASE}/api/sample-csv`;
}

export function getTemplateCsvUrl() {
  return `${API_BASE}/api/template-csv`;
}
