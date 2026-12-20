<<<<<<< HEAD
# Weather Prediction Using Markov Chains

A modern, responsive full-stack web application that analyzes historical weather observations from CSV datasets and predicts future weather conditions (**Sunny**, **Cloudy**, **Rainy**) using a real first-order discrete-time **Markov Chain** probability model.

---

## Features

1. **Home Dashboard**
   - Clean blue, white, and light-grey interface with animated SVG weather icons.
   - Sunny, Cloudy, and Rainy condition KPI cards (observed share, steady-state probability `π`, longest streak, expected Markov run length, average temperature).
   - Live next-day forecast preview computed from the dataset's latest observation.
   - Quick transition matrix preview, distribution doughnut chart, and recent historical rows.

2. **Weather Prediction Simulator**
   - Choose today's weather (**Sunny**, **Cloudy**, or **Rainy**) or switch to a **Custom P(0) Vector**.
   - Predict tomorrow's weather (`Day +1`) or multi-day forecasts (`1`–`30` days ahead).
   - Implements the exact matrix equation **`P(n) = P(0) × T^n`** via NumPy matrix exponentiation (`numpy.linalg.matrix_power`).
   - Displays probabilities, percentages, most probable condition, interactive daily timeline cards, Chart.js trend line with steady-state reference, step-by-step dot-product calculation breakdown, and the **`T^n`** matrix power.

3. **Historical Weather Data Management**
   - Drag-and-drop or browse to upload custom `.csv` historical weather files (max 5 MB).
   - Strict server-side validation: checks extension, encoding, headers, allowed weather states (`Sunny`, `Cloudy`, `Rainy`), row count (minimum 2), date sorting, duplicate dates, and gaps—returning detailed row-level error messages.
   - Automatically recalculates transition counts, matrix `T`, steady-state `π`, streaks, and monthly stats upon upload.
   - Downloadable built-in `sample_weather.csv` and starter CSV template, plus one-click restore back to the sample dataset.
   - Searchable, filterable, paginated historical observation explorer showing each day's next-day transition.

4. **Graphical Analysis & Matrix Explorer**
   - Interactive **Transition Probability Matrix** heatmap with power selector (`T^1`, `T^2`, `T^3`, `T^7`, `T^14`) and `%` / decimal toggle.
   - Conditional transition probability bar chart (`Chart.js`).
   - Historical weather distribution doughnut chart (`Chart.js`).
   - Empirical observation vs. theoretical steady-state `π` comparison chart (`Chart.js`).
   - Monthly stacked weather composition chart (`Chart.js`).
   - Structural Markov Chain properties (stochasticity, irreducibility, regularity, convergence steps, expected run length, mean recurrence time) and raw transition frequency count table.

5. **About Project**
   - Clear explanation of Markov Chains, the Markov property, and the **`P(n) = P(0) × T^n`** formula.
   - Live transition matrix computed from the active dataset.
   - Four-step methodology pipeline, project objectives, real-world applications, and architecture summary.

---

## Project Structure

```text
weather prediction/
├── backend/
│   ├── app.py                   # Flask REST API & static dist server
│   ├── markov_model.py          # CSV validator + Markov Chain engine (NumPy)
│   ├── requirements.txt         # Python dependencies
│   ├── data/
│   │   ├── sample_weather.csv   # Built-in 365-day historical dataset (2025)
│   │   └── uploads/             # Persisted active user upload (created at runtime)
│   └── tests/
│       └── test_markov.py       # Unit & Flask API test suite
├── frontend/
│   ├── index.html               # HTML entry point
│   ├── package.json             # Node dependencies & scripts
│   ├── vite.config.js           # Vite dev server with /api proxy to Flask (:5000)
│   └── src/
│       ├── main.jsx             # React mount point
│       ├── App.jsx              # Shell, navigation, shared state & toasts
│       ├── api.js               # REST API client helpers
│       ├── index.css            # Modern blue/white/light-grey responsive styles
│       ├── components/
│       │   ├── Navbar.jsx
│       │   ├── WeatherIcon.jsx
│       │   ├── TransitionMatrix.jsx
│       │   ├── Charts.jsx
│       │   └── Toast.jsx
│       └── pages/
│           ├── Dashboard.jsx
│           ├── Predict.jsx
│           ├── DataUpload.jsx
│           ├── Analysis.jsx
│           └── About.jsx
├── start.ps1                    # Convenience Windows PowerShell launcher
└── README.md
```

---

## Prerequisites

- **Python 3.10+** (tested with Python 3.14)
- **Node.js 18+** & **npm** (tested with Node 24)

---

## Installation & Running Locally

### 1. Install Backend Dependencies

```bash
cd backend
python -m pip install -r requirements.txt
```

*(On Windows if `python` is not on your PATH, use `py -m pip install -r requirements.txt`.)*

### 2. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 3. Run Both Servers (Development Mode)

**Terminal 1 — Flask Backend (`http://127.0.0.1:5000`):**
```bash
cd backend
python app.py
```

**Terminal 2 — React Frontend (`http://localhost:5173`):**
```bash
cd frontend
npm run dev
```

Open **`http://localhost:5173`** in your browser. Vite automatically proxies all `/api/*` requests to Flask on port `5000`.

### Single-Command Production Build (Flask Serves Everything)

```bash
cd frontend
npm run build
cd ../backend
python app.py
```

Then open **`http://127.0.0.1:5000`**.

### Quick Launch on Windows PowerShell

```powershell
.\start.ps1
```

---

## CSV Dataset Format

Your CSV must include a header row with a weather column named one of:
`weather`, `condition`, `state`, `weather_condition`, `status`, or `outlook`.

Allowed weather state values (case-insensitive): **`Sunny`**, **`Cloudy`**, **`Rainy`**.

Optional columns (automatically displayed when present):
- `date` (or `day`, `timestamp`, `observation_date`) — rows are automatically sorted chronologically
- `temperature` (or `temp`, `temp_c`, `temperature_c`)
- `humidity` (or `humidity_pct`, `rh`)
- `precipitation` (or `precip`, `rainfall`, `rain_mm`, `precip_mm`)

Example:
```csv
date,weather,temperature,humidity,precipitation
2026-01-01,Sunny,26.5,48,0.0
2026-01-02,Cloudy,23.8,65,0.4
2026-01-03,Rainy,20.2,86,12.5
2026-01-04,Sunny,25.9,52,0.0
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check and active dataset info |
| `GET` | `/api/summary` | Full analysis summary, `T`, `T^n`, `π`, streaks, monthly stats |
| `GET` | `/api/predict?state=Sunny&days=7&target_day=1` | Compute multi-day Markov predictions |
| `POST` | `/api/predict` | Compute predictions from `state` or custom `initial_probs` vector |
| `POST` | `/api/upload` | Validate & upload a CSV file (`multipart/form-data`, field `file`) |
| `POST` | `/api/reset` | Restore the built-in `sample_weather.csv` dataset |
| `GET` | `/api/dataset/rows?page=1&per_page=20&filter=All&search=` | Paginated observation history |
| `GET` | `/api/sample-csv` | Download the 365-day sample dataset |
| `GET` | `/api/template-csv` | Download a starter CSV template |

---

## Running Backend Tests

```bash
python -m unittest discover -s backend/tests -v
```
=======
# weather-predinction
its a second year student and create mathematics project its name name is weather prediction using markov chains
>>>>>>> d055cea375dbb5872cd3f99041e6e575c906ff97
