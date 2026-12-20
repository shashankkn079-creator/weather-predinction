"""Markov Chain engine for historical weather analysis and prediction.

Models daily weather transitions over the state space [Sunny, Cloudy, Rainy]
using empirical transition probabilities calculated from CSV observations.
Implements P(n) = P(0) * T^n via exact matrix exponentiation.
"""

from __future__ import annotations

import csv
import io
import math
from dataclasses import dataclass
from datetime import datetime
from typing import Any

import numpy as np

STATES = ["Sunny", "Cloudy", "Rainy"]
STATE_INDEX = {state: idx for idx, state in enumerate(STATES)}
ALLOWED_WEATHER_COLUMNS = (
    "weather",
    "condition",
    "state",
    "weather_condition",
    "status",
    "outlook",
)
ALLOWED_DATE_COLUMNS = ("date", "day", "timestamp", "observation_date")
ALLOWED_TEMP_COLUMNS = ("temperature", "temp", "temp_c", "temperature_c")
ALLOWED_HUMIDITY_COLUMNS = ("humidity", "humidity_pct", "rh")
ALLOWED_PRECIP_COLUMNS = ("precipitation", "precip", "rainfall", "rain_mm", "precip_mm")

MAX_FORECAST_DAYS = 30
MAX_ROWS = 50000


class CSVValidationError(ValueError):
    """Raised when an uploaded CSV dataset fails validation."""

    def __init__(self, message: str, details: list[str] | None = None):
        super().__init__(message)
        self.message = message
        self.details = details or []


@dataclass
class WeatherObservation:
    index: int
    date: str | None
    weather: str
    temperature: float | None = None
    humidity: float | None = None
    precipitation: float | None = None


def _normalize_header(header: str) -> str:
    return header.strip().lstrip("\ufeff").lower().replace(" ", "_").replace("-", "_")


def _find_column(normalized_headers: list[str], candidates: tuple[str, ...]) -> int | None:
    for candidate in candidates:
        if candidate in normalized_headers:
            return normalized_headers.index(candidate)
    return None


def _parse_optional_float(raw: str | None) -> float | None:
    if raw is None:
        return None
    cleaned = raw.strip()
    if cleaned == "":
        return None
    try:
        value = float(cleaned)
        if math.isfinite(value):
            return round(value, 2)
    except ValueError:
        return None
    return None


def _parse_date(raw: str) -> datetime | None:
    cleaned = raw.strip()
    if not cleaned:
        return None
    formats = (
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%m/%d/%Y",
        "%d/%m/%Y",
        "%Y/%m/%d",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%dT%H:%M:%S",
        "%d %b %Y",
        "%b %d, %Y",
    )
    for fmt in formats:
        try:
            return datetime.strptime(cleaned, fmt)
        except ValueError:
            continue
    return None


def _normalize_weather(raw: str) -> str | None:
    cleaned = raw.strip().lower()
    mapping = {
        "sunny": "Sunny",
        "cloudy": "Cloudy",
        "rainy": "Rainy",
    }
    return mapping.get(cleaned)


def parse_weather_csv(
    content: str,
    dataset_name: str = "sample_weather.csv",
) -> tuple[list[WeatherObservation], list[str], dict[str, str]]:
    """Parse and strictly validate a historical weather CSV string.

    Returns (observations, warnings, detected_columns).
    """
    if not content or not content.strip():
        raise CSVValidationError(
            "The CSV file is empty.",
            ["Upload a CSV containing a header row and at least 2 weather observations."],
        )

    # Remove UTF-8 BOM if present
    if content.startswith("\ufeff"):
        content = content.lstrip("\ufeff")

    # Detect delimiter cleanly
    sample = content[:4096]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
        delimiter = dialect.delimiter
    except csv.Error:
        delimiter = ","

    reader = csv.reader(io.StringIO(content), delimiter=delimiter)
    try:
        raw_headers = next(reader)
    except StopIteration as exc:
        raise CSVValidationError(
            "The CSV file does not contain a header row.",
            ["Include a header row with a 'weather' (or 'condition' / 'state') column."],
        ) from exc

    if not raw_headers or all(not h.strip() for h in raw_headers):
        raise CSVValidationError(
            "The CSV header row is blank.",
            ["Expected column headers such as: date,weather,temperature,humidity"],
        )

    normalized_headers = [_normalize_header(h) for h in raw_headers]
    weather_col = _find_column(normalized_headers, ALLOWED_WEATHER_COLUMNS)
    if weather_col is None:
        raise CSVValidationError(
            "Missing required weather condition column.",
            [
                f"Detected columns: {', '.join(h.strip() or '(empty)' for h in raw_headers)}.",
                "Rename your condition column to one of: weather, condition, state, weather_condition, status, outlook.",
            ],
        )

    date_col = _find_column(normalized_headers, ALLOWED_DATE_COLUMNS)
    temp_col = _find_column(normalized_headers, ALLOWED_TEMP_COLUMNS)
    humidity_col = _find_column(normalized_headers, ALLOWED_HUMIDITY_COLUMNS)
    precip_col = _find_column(normalized_headers, ALLOWED_PRECIP_COLUMNS)

    detected_columns = {"weather": raw_headers[weather_col].strip()}
    if date_col is not None:
        detected_columns["date"] = raw_headers[date_col].strip()
    if temp_col is not None:
        detected_columns["temperature"] = raw_headers[temp_col].strip()
    if humidity_col is not None:
        detected_columns["humidity"] = raw_headers[humidity_col].strip()
    if precip_col is not None:
        detected_columns["precipitation"] = raw_headers[precip_col].strip()

    observations: list[WeatherObservation] = []
    errors: list[str] = []
    warnings: list[str] = []
    parsed_dates: list[datetime | None] = []
    invalid_date_rows = 0

    for line_no, row in enumerate(reader, start=2):
        # Skip completely empty trailing lines
        if not row or all(not cell.strip() for cell in row):
            continue

        if len(observations) >= MAX_ROWS:
            raise CSVValidationError(
                f"Dataset exceeds the maximum allowed limit of {MAX_ROWS:,} rows.",
                ["Please upload a smaller historical dataset."],
            )

        if weather_col >= len(row):
            errors.append(
                f"Row {line_no}: Missing value in '{raw_headers[weather_col].strip()}' column."
            )
            continue

        raw_weather = row[weather_col]
        weather = _normalize_weather(raw_weather)
        if weather is None:
            shown = raw_weather.strip() if raw_weather.strip() else "(empty)"
            errors.append(
                f"Row {line_no}: Invalid weather state '{shown}'. Allowed values are Sunny, Cloudy, Rainy."
            )
            continue

        date_str: str | None = None
        parsed_dt: datetime | None = None
        if date_col is not None and date_col < len(row):
            raw_date = row[date_col].strip()
            if raw_date:
                parsed_dt = _parse_date(raw_date)
                if parsed_dt is not None:
                    date_str = parsed_dt.strftime("%Y-%m-%d")
                else:
                    date_str = raw_date
                    invalid_date_rows += 1

        temp = _parse_optional_float(row[temp_col]) if temp_col is not None and temp_col < len(row) else None
        humidity = (
            _parse_optional_float(row[humidity_col])
            if humidity_col is not None and humidity_col < len(row)
            else None
        )
        precip = (
            _parse_optional_float(row[precip_col])
            if precip_col is not None and precip_col < len(row)
            else None
        )

        observations.append(
            WeatherObservation(
                index=len(observations) + 1,
                date=date_str,
                weather=weather,
                temperature=temp,
                humidity=humidity,
                precipitation=precip,
            )
        )
        parsed_dates.append(parsed_dt)

    if errors:
        preview_errors = errors[:10]
        if len(errors) > 10:
            preview_errors.append(f"...and {len(errors) - 10} more row error(s).")
        raise CSVValidationError(
            f"Found {len(errors)} validation error(s) in '{dataset_name}'.",
            preview_errors,
        )

    if len(observations) < 2:
        raise CSVValidationError(
            "At least 2 weather observations are required to calculate transitions.",
            [f"Only {len(observations)} valid row(s) found."],
        )

    # Sort chronologically if all rows have parseable dates
    if date_col is not None:
        if invalid_date_rows > 0:
            warnings.append(
                f"{invalid_date_rows} row(s) had unrecognized date formats; original CSV row order was preserved."
            )
        elif all(dt is not None for dt in parsed_dates):
            pairs = list(zip(parsed_dates, observations))
            is_sorted = all(
                pairs[i][0] <= pairs[i + 1][0] for i in range(len(pairs) - 1)
            )
            if not is_sorted:
                pairs.sort(key=lambda item: item[0])  # type: ignore[arg-type]
                observations = [item[1] for item in pairs]
                for idx, obs in enumerate(observations, start=1):
                    obs.index = idx
                warnings.append(
                    "Rows were not in chronological order; observations were sorted by date before computing transitions."
                )

            # Check for duplicate dates
            date_strs = [obs.date for obs in observations]
            unique_dates = len(set(date_strs))
            if unique_dates < len(date_strs):
                warnings.append(
                    f"Detected {len(date_strs) - unique_dates} duplicate date entry/entries in the dataset."
                )

            # Check for missing day gaps
            sorted_dts = sorted(dt for dt in parsed_dates if dt is not None)
            gap_count = sum(
                1 for i in range(len(sorted_dts) - 1) if (sorted_dts[i + 1] - sorted_dts[i]).days > 1
            )
            if gap_count > 0:
                warnings.append(
                    f"Detected {gap_count} date gap(s) (>1 day) between consecutive records; transitions use adjacent CSV rows."
                )

    return observations, warnings, detected_columns


class MarkovWeatherModel:
    """First-order discrete-time Markov Chain weather model."""

    def __init__(
        self,
        observations: list[WeatherObservation],
        dataset_name: str = "sample_weather.csv",
        is_sample: bool = True,
        warnings: list[str] | None = None,
        detected_columns: dict[str, str] | None = None,
    ):
        if len(observations) < 2:
            raise CSVValidationError("At least 2 observations are required.")

        self.observations = observations
        self.dataset_name = dataset_name
        self.is_sample = is_sample
        self.warnings = list(warnings or [])
        self.detected_columns = dict(detected_columns or {"weather": "weather"})

        self.n_states = len(STATES)
        self.state_counts = self._compute_state_counts()
        self.transition_counts = self._compute_transition_counts()
        self.transition_matrix, matrix_warnings = self._compute_transition_matrix()
        self.warnings.extend(matrix_warnings)

        self.steady_state = self._compute_steady_state()
        self.streaks = self._compute_streaks()
        self.monthly_distribution = self._compute_monthly_distribution()
        self.chain_properties = self._compute_chain_properties()

    def _compute_state_counts(self) -> dict[str, int]:
        counts = {state: 0 for state in STATES}
        for obs in self.observations:
            counts[obs.weather] += 1
        return counts

    def _compute_transition_counts(self) -> np.ndarray:
        counts = np.zeros((self.n_states, self.n_states), dtype=int)
        for i in range(len(self.observations) - 1):
            curr_idx = STATE_INDEX[self.observations[i].weather]
            next_idx = STATE_INDEX[self.observations[i + 1].weather]
            counts[curr_idx, next_idx] += 1
        return counts

    def _compute_transition_matrix(self) -> tuple[np.ndarray, list[str]]:
        matrix = np.zeros((self.n_states, self.n_states), dtype=float)
        local_warnings: list[str] = []

        for i, state in enumerate(STATES):
            row_sum = int(self.transition_counts[i].sum())
            if row_sum > 0:
                matrix[i] = self.transition_counts[i] / row_sum
            else:
                # Fallback self-loop so the transition matrix remains stochastic.
                matrix[i, i] = 1.0
                if self.state_counts[state] == 0:
                    local_warnings.append(
                        f"State '{state}' does not appear in this dataset. Assigned a self-loop probability of 1.0 to keep the matrix stochastic."
                    )
                else:
                    local_warnings.append(
                        f"State '{state}' has no outgoing transitions (it only appears on the final day). Assigned a self-loop probability of 1.0 to keep the matrix stochastic."
                    )

        return matrix, local_warnings

    def _compute_steady_state(self) -> dict[str, float]:
        """Compute stationary distribution π satisfying π = πT and sum(π) = 1."""
        # Use power iteration from empirical initial distribution for stability
        # even when a chain is reducible or has isolated states.
        total = max(len(self.observations), 1)
        empirical = np.array([self.state_counts[s] / total for s in STATES], dtype=float)

        # Solve (T^T - I)π = 0 with constraint sum(π) = 1 when well-conditioned.
        a = self.transition_matrix.T - np.eye(self.n_states)
        a[-1, :] = 1.0
        b = np.zeros(self.n_states)
        b[-1] = 1.0

        pi: np.ndarray | None = None
        try:
            candidate = np.linalg.solve(a, b)
            if (
                np.all(np.isfinite(candidate))
                and np.all(candidate >= -1e-9)
                and abs(float(candidate.sum()) - 1.0) < 1e-6
            ):
                candidate = np.maximum(candidate, 0.0)
                if candidate.sum() > 0:
                    pi = candidate / candidate.sum()
        except np.linalg.LinAlgError:
            pi = None

        if pi is None:
            vec = empirical.copy()
            for _ in range(500):
                next_vec = vec @ self.transition_matrix
                if np.allclose(next_vec, vec, atol=1e-10):
                    vec = next_vec
                    break
                vec = next_vec
            pi = vec / vec.sum() if vec.sum() > 0 else np.full(self.n_states, 1.0 / self.n_states)

        return {state: round(float(pi[i]), 6) for i, state in enumerate(STATES)}

    def _compute_streaks(self) -> dict[str, dict[str, float | int]]:
        longest = {state: 0 for state in STATES}
        runs: dict[str, list[int]] = {state: [] for state in STATES}

        curr_state = self.observations[0].weather
        curr_len = 1
        for obs in self.observations[1:]:
            if obs.weather == curr_state:
                curr_len += 1
            else:
                runs[curr_state].append(curr_len)
                if curr_len > longest[curr_state]:
                    longest[curr_state] = curr_len
                curr_state = obs.weather
                curr_len = 1
        runs[curr_state].append(curr_len)
        if curr_len > longest[curr_state]:
            longest[curr_state] = curr_len

        result: dict[str, dict[str, float | int]] = {}
        for i, state in enumerate(STATES):
            diag = float(self.transition_matrix[i, i])
            expected_run = None if diag >= 0.999999 else round(1.0 / (1.0 - diag), 2)
            observed_avg = round(sum(runs[state]) / len(runs[state]), 2) if runs[state] else 0.0
            result[state] = {
                "longest": longest[state],
                "observed_avg": observed_avg,
                "expected_markov_run": expected_run if expected_run is not None else 0.0,
                "run_count": len(runs[state]),
            }
        return result

    def _compute_monthly_distribution(self) -> list[dict[str, Any]]:
        month_buckets: dict[tuple[int, int], dict[str, int]] = {}
        for obs in self.observations:
            if not obs.date:
                continue
            dt = _parse_date(obs.date)
            if dt is None:
                continue
            key = (dt.year, dt.month)
            if key not in month_buckets:
                month_buckets[key] = {state: 0 for state in STATES}
            month_buckets[key][obs.weather] += 1

        monthly: list[dict[str, Any]] = []
        for (year, month) in sorted(month_buckets.keys()):
            counts = month_buckets[(year, month)]
            total = sum(counts.values())
            label = datetime(year, month, 1).strftime("%b %Y")
            monthly.append(
                {
                    "key": f"{year:04d}-{month:02d}",
                    "label": label,
                    "total": total,
                    "counts": counts,
                    "percentages": {
                        state: round((counts[state] / total) * 100.0, 1) if total else 0.0
                        for state in STATES
                    },
                }
            )
        return monthly

    def _compute_chain_properties(self) -> dict[str, Any]:
        t = self.transition_matrix
        row_sums = [round(float(t[i].sum()), 6) for i in range(self.n_states)]
        is_stochastic = all(abs(s - 1.0) < 1e-5 for s in row_sums)

        # Check irreducibility via reachability matrix of T > 0
        reach = (t > 0).astype(int)
        for _ in range(self.n_states):
            reach = ((reach @ ((t > 0).astype(int))) > 0).astype(int) | reach
        is_irreducible = bool(np.all(reach > 0))

        # Check regularity: T^k strictly positive for small k
        t_pow = t.copy()
        is_regular = False
        for _ in range(1, 10):
            if np.all(t_pow > 0):
                is_regular = True
                break
            t_pow = t_pow @ t

        # Convergence distance to stationary distribution after n steps
        pi_vec = np.array([self.steady_state[s] for s in STATES], dtype=float)
        convergence_steps: int | None = None
        if is_regular:
            curr = t.copy()
            for step in range(1, 101):
                max_diff = float(np.max(np.abs(curr - pi_vec)))
                if max_diff < 1e-4:
                    convergence_steps = step
                    break
                curr = curr @ t

        # Mean recurrence time = 1 / pi_i when irreducible
        mean_recurrence = {
            state: round(1.0 / self.steady_state[state], 2)
            if is_irreducible and self.steady_state[state] > 1e-9
            else None
            for state in STATES
        }

        return {
            "row_sums": row_sums,
            "is_stochastic": is_stochastic,
            "is_irreducible": is_irreducible,
            "is_regular": is_regular,
            "has_absorbing_state": any(
                abs(float(t[i, i]) - 1.0) < 1e-9 for i in range(self.n_states)
            ),
            "absorbing_states": [
                STATES[i] for i in range(self.n_states) if abs(float(t[i, i]) - 1.0) < 1e-9
            ],
            "convergence_steps_1e4": convergence_steps,
            "mean_recurrence_days": mean_recurrence,
        }

    def predict(
        self,
        initial_state: str | None = "Sunny",
        days: int = 7,
        initial_probs: list[float] | None = None,
        target_day: int | None = None,
    ) -> dict[str, Any]:
        """Compute multi-day predictions using P(n) = P(0) * T^n."""
        if not isinstance(days, int) or isinstance(days, bool):
            raise ValueError("'days' must be an integer between 1 and 30.")
        if days < 1 or days > MAX_FORECAST_DAYS:
            raise ValueError(f"'days' must be between 1 and {MAX_FORECAST_DAYS}.")

        if initial_probs is not None:
            if len(initial_probs) != self.n_states:
                raise ValueError("initial_probs must contain exactly 3 values: [Sunny, Cloudy, Rainy].")
            try:
                p0 = np.array([float(x) for x in initial_probs], dtype=float)
            except (TypeError, ValueError) as exc:
                raise ValueError("initial_probs values must be numeric.") from exc
            if np.any(~np.isfinite(p0)) or np.any(p0 < 0):
                raise ValueError("initial_probs values must be non-negative numbers.")
            prob_sum = float(p0.sum())
            if prob_sum <= 0:
                raise ValueError("initial_probs must sum to a positive value.")
            p0 = p0 / prob_sum
            mode = "custom_vector"
            selected_state = STATES[int(np.argmax(p0))]
        else:
            normalized = _normalize_weather(initial_state or "")
            if normalized is None:
                raise ValueError("Invalid state. Choose one of: Sunny, Cloudy, Rainy.")
            p0 = np.zeros(self.n_states, dtype=float)
            p0[STATE_INDEX[normalized]] = 1.0
            mode = "single_state"
            selected_state = normalized

        selected_day = target_day if target_day is not None else 1
        if selected_day < 1 or selected_day > days:
            selected_day = 1

        forecast: list[dict[str, Any]] = []
        matrix_powers: dict[str, list[list[float]]] = {}

        for day in range(1, days + 1):
            t_n = np.linalg.matrix_power(self.transition_matrix, day)
            p_n = p0 @ t_n
            # Guard against tiny floating-point rounding drift
            p_n = np.maximum(p_n, 0.0)
            p_n = p_n / p_n.sum() if p_n.sum() > 0 else p_n

            best_idx = int(np.argmax(p_n))
            probs_dict = {
                STATES[i]: round(float(p_n[i]), 6) for i in range(self.n_states)
            }
            pct_dict = {
                STATES[i]: round(float(p_n[i]) * 100.0, 2) for i in range(self.n_states)
            }

            forecast.append(
                {
                    "day": day,
                    "label": "Tomorrow" if day == 1 else f"Day +{day}",
                    "probabilities": probs_dict,
                    "percentages": pct_dict,
                    "most_probable": STATES[best_idx],
                    "confidence": round(float(p_n[best_idx]) * 100.0, 2),
                }
            )
            if day in (1, 2, 3, 5, 7, 10, 14, 21, 30, days, selected_day):
                matrix_powers[str(day)] = [
                    [round(float(val), 6) for val in row] for row in t_n
                ]

        t_selected = np.linalg.matrix_power(self.transition_matrix, selected_day)
        p_selected = p0 @ t_selected

        # Build step-by-step dot product breakdown for P(selected_day) = P(0) * T^selected_day
        breakdown = []
        for j, target_state in enumerate(STATES):
            terms = []
            for i, src_state in enumerate(STATES):
                p0_val = float(p0[i])
                t_val = float(t_selected[i, j])
                terms.append(
                    {
                        "from_state": src_state,
                        "p0": round(p0_val, 4),
                        "t_entry": round(t_val, 4),
                        "product": round(p0_val * t_val, 6),
                    }
                )
            breakdown.append(
                {
                    "state": target_state,
                    "terms": terms,
                    "result": round(float(p_selected[j]), 6),
                    "percentage": round(float(p_selected[j]) * 100.0, 2),
                }
            )

        return {
            "mode": mode,
            "initial_state": selected_state,
            "initial_vector": {STATES[i]: round(float(p0[i]), 6) for i in range(self.n_states)},
            "days": days,
            "target_day": selected_day,
            "formula": f"P({selected_day}) = P(0) × T^{selected_day}",
            "tomorrow": forecast[0],
            "target_prediction": forecast[selected_day - 1],
            "forecast": forecast,
            "transition_matrix": self._matrix_to_list(self.transition_matrix),
            "target_matrix_power": self._matrix_to_list(t_selected),
            "matrix_powers": matrix_powers,
            "calculation_breakdown": breakdown,
            "steady_state": self.steady_state,
            "dataset_name": self.dataset_name,
        }

    def get_paginated_rows(
        self,
        page: int = 1,
        per_page: int = 25,
        weather_filter: str | None = None,
        search: str | None = None,
    ) -> dict[str, Any]:
        per_page = max(5, min(100, per_page))
        page = max(1, page)

        enriched: list[dict[str, Any]] = []
        total_obs = len(self.observations)
        for i, obs in enumerate(self.observations):
            next_state = self.observations[i + 1].weather if i + 1 < total_obs else None
            enriched.append(
                {
                    "index": obs.index,
                    "date": obs.date,
                    "weather": obs.weather,
                    "next_weather": next_state,
                    "transition": f"{obs.weather} → {next_state}" if next_state else "Latest observation",
                    "temperature": obs.temperature,
                    "humidity": obs.humidity,
                    "precipitation": obs.precipitation,
                }
            )

        if weather_filter and weather_filter in STATES:
            enriched = [r for r in enriched if r["weather"] == weather_filter]

        if search and search.strip():
            term = search.strip().lower()
            enriched = [
                r
                for r in enriched
                if term in (r["date"] or "").lower()
                or term in r["weather"].lower()
                or term in r["transition"].lower()
                or term in str(r["index"])
            ]

        total_filtered = len(enriched)
        total_pages = max(1, math.ceil(total_filtered / per_page))
        if page > total_pages:
            page = total_pages

        start = (page - 1) * per_page
        end = start + per_page

        return {
            "rows": enriched[start:end],
            "page": page,
            "per_page": per_page,
            "total_rows": total_filtered,
            "total_pages": total_pages,
            "dataset_total_rows": total_obs,
        }

    def _matrix_to_list(self, matrix: np.ndarray) -> list[list[float]]:
        return [[round(float(val), 6) for val in row] for row in matrix]

    def get_summary(self) -> dict[str, Any]:
        total = len(self.observations)
        total_transitions = total - 1
        row_totals = [int(self.transition_counts[i].sum()) for i in range(self.n_states)]

        distribution = {
            state: {
                "count": self.state_counts[state],
                "percentage": round((self.state_counts[state] / total) * 100.0, 2) if total else 0.0,
            }
            for state in STATES
        }

        dates = [obs.date for obs in self.observations if obs.date]
        date_range = {
            "start": dates[0] if dates else None,
            "end": dates[-1] if dates else None,
        }

        # Average temperature/humidity/precipitation per state when available
        weather_stats: dict[str, dict[str, float | None]] = {}
        for state in STATES:
            subset = [obs for obs in self.observations if obs.weather == state]
            temps = [o.temperature for o in subset if o.temperature is not None]
            hums = [o.humidity for o in subset if o.humidity is not None]
            precs = [o.precipitation for o in subset if o.precipitation is not None]
            weather_stats[state] = {
                "avg_temperature": round(sum(temps) / len(temps), 1) if temps else None,
                "avg_humidity": round(sum(hums) / len(hums), 1) if hums else None,
                "avg_precipitation": round(sum(precs) / len(precs), 1) if precs else None,
            }

        # Matrix power snapshots T^1, T^2, T^3, T^7, T^14 for Graphical Analysis
        matrix_powers = {
            str(n): self._matrix_to_list(np.linalg.matrix_power(self.transition_matrix, n))
            for n in (1, 2, 3, 7, 14)
        }

        # Recent 12 observations for dashboard preview
        recent_slice = self.observations[-12:]
        recent_obs = [
            {
                "index": obs.index,
                "date": obs.date,
                "weather": obs.weather,
                "temperature": obs.temperature,
                "humidity": obs.humidity,
                "precipitation": obs.precipitation,
            }
            for obs in reversed(recent_slice)
        ]

        return {
            "states": STATES,
            "dataset": {
                "name": self.dataset_name,
                "is_sample": self.is_sample,
                "total_observations": total,
                "total_transitions": total_transitions,
                "date_range": date_range,
                "detected_columns": self.detected_columns,
                "latest_observation": {
                    "index": self.observations[-1].index,
                    "date": self.observations[-1].date,
                    "weather": self.observations[-1].weather,
                    "temperature": self.observations[-1].temperature,
                    "humidity": self.observations[-1].humidity,
                },
            },
            "distribution": distribution,
            "transition_counts": self.transition_counts.tolist(),
            "row_totals": row_totals,
            "transition_matrix": self._matrix_to_list(self.transition_matrix),
            "matrix_powers": matrix_powers,
            "steady_state": self.steady_state,
            "steady_state_percentages": {
                state: round(self.steady_state[state] * 100.0, 2) for state in STATES
            },
            "streaks": self.streaks,
            "weather_stats": weather_stats,
            "monthly_distribution": self.monthly_distribution,
            "chain_properties": self.chain_properties,
            "recent_observations": recent_obs,
            "warnings": self.warnings,
        }
