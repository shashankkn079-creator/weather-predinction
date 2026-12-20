import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Search,
  UploadCloud,
} from 'lucide-react';
import {
  fetchDatasetRows,
  getSampleCsvUrl,
  getTemplateCsvUrl,
  resetDataset,
  uploadDataset,
} from '../api.js';
import { WeatherBadge } from '../components/WeatherIcon.jsx';
import TransitionMatrix from '../components/TransitionMatrix.jsx';

const STATES = ['Sunny', 'Cloudy', 'Rainy'];

export default function DataUpload({ summary, onDatasetUpdated, onNotify }) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [uploadSuccess, setUploadSuccess] = useState(null);

  // Table pagination state
  const [rowsData, setRowsData] = useState({ rows: [], page: 1, total_pages: 1, total_rows: 0 });
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [loadingRows, setLoadingRows] = useState(false);

  const loadRows = useCallback(async () => {
    setLoadingRows(true);
    try {
      const data = await fetchDatasetRows({ page, perPage: 20, filter, search });
      setRowsData(data);
    } catch (err) {
      onNotify?.(err.message || 'Failed to load dataset rows', 'error');
    } finally {
      setLoadingRows(false);
    }
  }, [page, filter, search, onNotify]);

  useEffect(() => {
    loadRows();
  }, [loadRows, summary?.dataset?.name, summary?.dataset?.total_observations]);

  const handleFile = async (file) => {
    if (!file) return;
    setUploadError(null);
    setUploadSuccess(null);

    if (!file.name.toLowerCase().endsWith('.csv')) {
      setUploadError({
        message: 'Unsupported file type.',
        details: [`Selected file '${file.name}' is not a CSV. Please upload a .csv file.`],
      });
      return;
    }

    setUploading(true);
    try {
      const result = await uploadDataset(file);
      setUploadSuccess(result.message);
      setPage(1);
      onDatasetUpdated?.(result.summary);
      onNotify?.(result.message, 'success');
    } catch (err) {
      setUploadError({
        message: err.message || 'CSV validation failed.',
        details: err.details || [],
      });
      onNotify?.(err.message || 'CSV upload failed', 'error');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  };

  const handleReset = async () => {
    setResetting(true);
    setUploadError(null);
    setUploadSuccess(null);
    try {
      const result = await resetDataset();
      setUploadSuccess(result.message);
      setPage(1);
      setFilter('All');
      setSearch('');
      onDatasetUpdated?.(result.summary);
      onNotify?.(result.message, 'info');
    } catch (err) {
      onNotify?.(err.message || 'Failed to reset dataset', 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="stack-20">
      <div className="page-header">
        <div>
          <h1 className="page-title">Historical Weather Data</h1>
          <p className="page-subtitle">
            Upload your own CSV dataset to validate observations and automatically recompute transition probabilities.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <a href={getTemplateCsvUrl()} className="btn btn-outline btn-sm" download>
            <Download size={14} />
            CSV Template
          </a>
          <a href={getSampleCsvUrl()} className="btn btn-outline btn-sm" download>
            <FileSpreadsheet size={14} />
            Download Sample CSV
          </a>
          {summary && !summary.dataset.is_sample && (
            <button
              type="button"
              className="btn btn-danger-outline btn-sm"
              onClick={handleReset}
              disabled={resetting}
            >
              <RotateCcw size={14} />
              {resetting ? 'Resetting...' : 'Restore Sample Dataset'}
            </button>
          )}
        </div>
      </div>

      <div className="grid-asymmetric">
        {/* Dropzone Upload Card */}
        <section className="card stack-20">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">
                <UploadCloud size={18} className="card-icon" />
                Upload Weather CSV File
              </h2>
              <p className="card-desc">
                Validates headers, allowed states (Sunny, Cloudy, Rainy), dates, and minimum transition rows.
              </p>
            </div>
          </div>

          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => !uploading && fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            aria-label="Upload historical weather CSV file"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              style={{ display: 'none' }}
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <div className="dropzone-icon">
              <UploadCloud size={28} />
            </div>
            <h3 className="dropzone-title">
              {uploading ? 'Validating & Processing CSV...' : 'Drop your CSV file here'}
            </h3>
            <p className="dropzone-sub">
              or click to browse from your computer • Max file size 5 MB
            </p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={uploading}
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
            >
              {uploading ? 'Processing...' : 'Select CSV File'}
            </button>
          </div>

          {uploadSuccess && (
            <div className="alert alert-success">
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <strong>Success:</strong> {uploadSuccess}
              </div>
            </div>
          )}

          {uploadError && (
            <div className="alert alert-danger">
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>{uploadError.message}</strong>
                {uploadError.details?.length > 0 && (
                  <ul>
                    {uploadError.details.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {summary?.warnings?.length > 0 && (
            <div className="alert alert-warning">
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Validation Notices for Active Dataset:</strong>
                <ul>
                  {summary.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>

        {/* CSV Format Guide & Active Dataset Metadata */}
        <section className="card stack-20">
          <div>
            <h2 className="card-title" style={{ marginBottom: 6 }}>
              <FileSpreadsheet size={18} className="card-icon" />
              CSV Format Specification
            </h2>
            <p className="card-desc">
              Required column: <span className="mono">weather</span> (aliases:{' '}
              <span className="mono">condition</span>, <span className="mono">state</span>,{' '}
              <span className="mono">status</span>). Optional columns:{' '}
              <span className="mono">date</span>, <span className="mono">temperature</span>,{' '}
              <span className="mono">humidity</span>, <span className="mono">precipitation</span>.
            </p>
          </div>

          <pre className="code-sample">{`date,weather,temperature,humidity,precipitation
2026-01-01,Sunny,26.5,48,0.0
2026-01-02,Cloudy,23.8,65,0.4
2026-01-03,Rainy,20.2,86,12.5
2026-01-04,Sunny,25.9,52,0.0`}</pre>

          {summary && (
            <div
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-md)',
                padding: 14,
              }}
            >
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 10 }}>
                Currently Loaded Dataset
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: '0.82rem' }}>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>File:</span>{' '}
                  <strong>{summary.dataset.name}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Source:</span>{' '}
                  <strong>{summary.dataset.is_sample ? 'Built-in Sample' : 'Uploaded CSV'}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Rows:</span>{' '}
                  <strong className="mono">{summary.dataset.total_observations}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>Transitions:</span>{' '}
                  <strong className="mono">{summary.dataset.total_transitions}</strong>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Detected columns:</span>{' '}
                  <span className="mono" style={{ fontSize: '0.78rem' }}>
                    {Object.values(summary.dataset.detected_columns || {}).join(', ')}
                  </span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Transition Counts & Probabilities Recalculated */}
      {summary && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Computed Transition Counts &amp; Matrix (T)</h2>
              <p className="card-desc">
                Each cell shows the empirical probability T[i,j] = C[i,j] / ΣC[i,k] and exact observed transition count.
              </p>
            </div>
          </div>
          <TransitionMatrix
            matrix={summary.transition_matrix}
            counts={summary.transition_counts}
            rowTotals={summary.row_totals}
            showCounts={true}
            showPercentages={true}
          />
        </section>
      )}

      {/* Searchable & Paginated Historical Observations Table */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Historical Observations Explorer</h2>
            <p className="card-desc">
              Showing {rowsData.total_rows.toLocaleString()} matching observation(s) and their next-day transition.
            </p>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-faint)',
                }}
              />
              <input
                type="text"
                className="text-input"
                placeholder="Search date or transition..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                style={{ paddingLeft: 32, width: 210 }}
              />
            </div>

            <div className="segmented">
              {['All', ...STATES].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`segmented-btn ${filter === opt ? 'active' : ''}`}
                  onClick={() => {
                    setFilter(opt);
                    setPage(1);
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Date</th>
                <th>Observed Weather</th>
                <th>Next-Day Transition</th>
                <th>Temperature</th>
                <th>Humidity</th>
                <th>Precipitation</th>
              </tr>
            </thead>
            <tbody>
              {loadingRows ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                    Loading historical observations...
                  </td>
                </tr>
              ) : rowsData.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                    No observations match your current filter or search term.
                  </td>
                </tr>
              ) : (
                rowsData.rows.map((row) => (
                  <tr key={row.index}>
                    <td className="mono">{row.index}</td>
                    <td className="mono">{row.date || `Day ${row.index}`}</td>
                    <td>
                      <WeatherBadge condition={row.weather} />
                    </td>
                    <td>
                      {row.next_weather ? (
                        <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                          {row.weather} → <strong>{row.next_weather}</strong>
                        </span>
                      ) : (
                        <span className="badge-soft-blue">Latest Day</span>
                      )}
                    </td>
                    <td className="tabular">
                      {row.temperature !== null && row.temperature !== undefined
                        ? `${row.temperature}°C`
                        : '—'}
                    </td>
                    <td className="tabular">
                      {row.humidity !== null && row.humidity !== undefined ? `${row.humidity}%` : '—'}
                    </td>
                    <td className="tabular">
                      {row.precipitation !== null && row.precipitation !== undefined
                        ? `${row.precipitation} mm`
                        : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination-bar">
          <div>
            Page <strong className="mono">{rowsData.page}</strong> of{' '}
            <strong className="mono">{rowsData.total_pages}</strong> ({rowsData.total_rows.toLocaleString()} rows)
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={rowsData.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} />
              Previous
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={rowsData.page >= rowsData.total_pages}
              onClick={() => setPage((p) => Math.min(rowsData.total_pages, p + 1))}
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
