"""Flask API server for Weather Prediction Using Markov Chains."""

from __future__ import annotations

import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from flask import Flask, Response, jsonify, request, send_from_directory
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge

from markov_model import (
    STATES,
    CSVValidationError,
    MarkovWeatherModel,
    parse_weather_csv,
)

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
UPLOADS_DIR = DATA_DIR / "uploads"
SAMPLE_CSV_PATH = DATA_DIR / "sample_weather.csv"
ACTIVE_CSV_PATH = UPLOADS_DIR / "active_dataset.csv"
ACTIVE_META_PATH = UPLOADS_DIR / "active_meta.json"
FRONTEND_DIST_DIR = BASE_DIR.parent / "frontend" / "dist"

DATA_DIR.mkdir(parents=True, exist_ok=True)
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024  # 5 MB upload cap
CORS(app, resources={r"/api/*": {"origins": "*"}})

_MODEL_CACHE: MarkovWeatherModel | None = None


def _sanitize_filename(filename: str) -> str:
    base = Path(filename).name.strip()
    cleaned = re.sub(r"[^A-Za-z0-9._ -]", "_", base)
    return cleaned or "uploaded_weather.csv"


def _load_model_from_file(
    path: Path, dataset_name: str, is_sample: bool
) -> MarkovWeatherModel:
    raw_bytes = path.read_bytes()
    content = _decode_csv_bytes(raw_bytes)
    observations, warnings, detected_cols = parse_weather_csv(
        content, dataset_name=dataset_name
    )
    return MarkovWeatherModel(
        observations=observations,
        dataset_name=dataset_name,
        is_sample=is_sample,
        warnings=warnings,
        detected_columns=detected_cols,
    )


def _decode_csv_bytes(raw_bytes: bytes) -> str:
    for encoding in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            return raw_bytes.decode(encoding)
        except UnicodeDecodeError:
            continue
    raise CSVValidationError(
        "Unable to read CSV file encoding.",
        ["Please save your CSV file using UTF-8 encoding and try again."],
    )


def get_active_model() -> MarkovWeatherModel:
    """Return the active in-memory MarkovWeatherModel, loading from disk if needed."""
    global _MODEL_CACHE
    if _MODEL_CACHE is not None:
        return _MODEL_CACHE

    if ACTIVE_CSV_PATH.exists() and ACTIVE_META_PATH.exists():
        try:
            meta = json.loads(ACTIVE_META_PATH.read_text(encoding="utf-8"))
            dataset_name = meta.get("dataset_name", "uploaded_weather.csv")
            _MODEL_CACHE = _load_model_from_file(
                ACTIVE_CSV_PATH, dataset_name=dataset_name, is_sample=False
            )
            return _MODEL_CACHE
        except (OSError, json.JSONDecodeError, CSVValidationError):
            # Fall back to sample dataset cleanly if persisted upload was corrupted
            pass

    if not SAMPLE_CSV_PATH.exists():
        raise FileNotFoundError(f"Sample dataset not found at {SAMPLE_CSV_PATH}")

    _MODEL_CACHE = _load_model_from_file(
        SAMPLE_CSV_PATH, dataset_name="sample_weather.csv", is_sample=True
    )
    return _MODEL_CACHE


@app.errorhandler(RequestEntityTooLarge)
def handle_file_too_large(_err: RequestEntityTooLarge) -> tuple[Response, int]:
    return (
        jsonify(
            {
                "error": "File is too large.",
                "details": ["Maximum supported CSV file size is 5 MB."],
            }
        ),
        413,
    )


@app.route("/api/health", methods=["GET"])
def health() -> Response:
    model = get_active_model()
    return jsonify(
        {
            "status": "ok",
            "states": STATES,
            "active_dataset": model.dataset_name,
            "is_sample": model.is_sample,
            "total_observations": len(model.observations),
        }
    )


@app.route("/api/summary", methods=["GET"])
def summary() -> Response:
    model = get_active_model()
    return jsonify(model.get_summary())


@app.route("/api/predict", methods=["GET", "POST"])
def predict() -> tuple[Response, int] | Response:
    model = get_active_model()

    if request.method == "GET":
        state = request.args.get("state", "Sunny")
        days_raw = request.args.get("days", "7")
        target_raw = request.args.get("target_day", "1")
        try:
            days = int(days_raw)
        except ValueError:
            return jsonify({"error": "'days' query parameter must be an integer."}), 400
        try:
            target_day = int(target_raw)
        except ValueError:
            return jsonify({"error": "'target_day' query parameter must be an integer."}), 400

        try:
            result = model.predict(
                initial_state=state, days=days, target_day=target_day
            )
            return jsonify(result)
        except ValueError as exc:
            return jsonify({"error": str(exc)}), 400

    # POST JSON payload
    payload: dict[str, Any] = request.get_json(silent=True) or {}
    state = payload.get("state")
    initial_probs = payload.get("initial_probs")
    days = payload.get("days", 7)
    target_day = payload.get("target_day", 1)

    if isinstance(days, str) and days.isdigit():
        days = int(days)
    if isinstance(target_day, str) and target_day.isdigit():
        target_day = int(target_day)

    if initial_probs is None and state is None:
        state = "Sunny"

    try:
        result = model.predict(
            initial_state=state,
            days=days,
            initial_probs=initial_probs,
            target_day=target_day if isinstance(target_day, int) else 1,
        )
        return jsonify(result)
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400


@app.route("/api/upload", methods=["POST"])
def upload_csv() -> tuple[Response, int] | Response:
    global _MODEL_CACHE

    if "file" not in request.files:
        return (
            jsonify(
                {
                    "error": "No file uploaded.",
                    "details": ["Send a multipart/form-data request with a 'file' field."],
                }
            ),
            400,
        )

    uploaded = request.files["file"]
    if not uploaded or not uploaded.filename:
        return (
            jsonify(
                {
                    "error": "No file selected.",
                    "details": ["Please choose a .csv file to upload."],
                }
            ),
            400,
        )

    safe_name = _sanitize_filename(uploaded.filename)
    if not safe_name.lower().endswith(".csv"):
        return (
            jsonify(
                {
                    "error": "Unsupported file format.",
                    "details": [
                        f"'{safe_name}' is not a CSV file. Please upload a file ending in .csv."
                    ],
                }
            ),
            400,
        )

    raw_bytes = uploaded.read()
    try:
        content = _decode_csv_bytes(raw_bytes)
        observations, warnings, detected_cols = parse_weather_csv(
            content, dataset_name=safe_name
        )
        new_model = MarkovWeatherModel(
            observations=observations,
            dataset_name=safe_name,
            is_sample=False,
            warnings=warnings,
            detected_columns=detected_cols,
        )
    except CSVValidationError as exc:
        return jsonify({"error": exc.message, "details": exc.details}), 400

    # Persist validated CSV cleanly
    ACTIVE_CSV_PATH.write_bytes(raw_bytes)
    ACTIVE_META_PATH.write_text(
        json.dumps(
            {
                "dataset_name": safe_name,
                "uploaded_at": datetime.now(timezone.utc).isoformat(),
                "total_observations": len(observations),
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    _MODEL_CACHE = new_model

    return jsonify(
        {
            "message": f"Uploaded and processed '{safe_name}' ({len(observations)} observations).",
            "summary": new_model.get_summary(),
        }
    )


@app.route("/api/reset", methods=["POST"])
def reset_dataset() -> Response:
    global _MODEL_CACHE

    if ACTIVE_CSV_PATH.exists():
        ACTIVE_CSV_PATH.unlink(missing_ok=True)
    if ACTIVE_META_PATH.exists():
        ACTIVE_META_PATH.unlink(missing_ok=True)

    _MODEL_CACHE = _load_model_from_file(
        SAMPLE_CSV_PATH, dataset_name="sample_weather.csv", is_sample=True
    )
    return jsonify(
        {
            "message": "Dataset reset to built-in sample_weather.csv.",
            "summary": _MODEL_CACHE.get_summary(),
        }
    )


@app.route("/api/dataset/rows", methods=["GET"])
def dataset_rows() -> Response:
    model = get_active_model()
    try:
        page = int(request.args.get("page", "1"))
    except ValueError:
        page = 1
    try:
        per_page = int(request.args.get("per_page", "25"))
    except ValueError:
        per_page = 25

    weather_filter = request.args.get("filter", "All")
    if weather_filter not in STATES:
        weather_filter = None
    search = request.args.get("search", "")

    return jsonify(
        model.get_paginated_rows(
            page=page,
            per_page=per_page,
            weather_filter=weather_filter,
            search=search,
        )
    )


@app.route("/api/sample-csv", methods=["GET"])
def download_sample_csv() -> Response:
    return send_from_directory(
        DATA_DIR,
        "sample_weather.csv",
        as_attachment=True,
        download_name="sample_weather.csv",
        mimetype="text/csv",
    )


@app.route("/api/template-csv", methods=["GET"])
def download_template_csv() -> Response:
    template = "\n".join(
        [
            "date,weather,temperature,humidity,precipitation",
            "2026-01-01,Sunny,26.5,48,0.0",
            "2026-01-02,Sunny,27.1,46,0.0",
            "2026-01-03,Cloudy,23.8,65,0.4",
            "2026-01-04,Rainy,20.2,86,12.5",
            "2026-01-05,Rainy,19.6,89,18.0",
            "2026-01-06,Cloudy,22.4,70,1.2",
            "2026-01-07,Sunny,25.9,52,0.0",
            "2026-01-08,Sunny,26.8,49,0.0",
            "2026-01-09,Cloudy,24.0,62,0.0",
            "2026-01-10,Sunny,27.0,47,0.0",
            "",
        ]
    )
    return Response(
        template,
        mimetype="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=weather_template.csv"
        },
    )


# Serve built React frontend in production if dist/ exists
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path: str) -> Response | tuple[Response, int]:
    if path.startswith("api/"):
        return jsonify({"error": "API endpoint not found."}), 404

    if FRONTEND_DIST_DIR.exists():
        candidate = FRONTEND_DIST_DIR / path
        if path and candidate.is_file():
            return send_from_directory(FRONTEND_DIST_DIR, path)
        index_file = FRONTEND_DIST_DIR / "index.html"
        if index_file.is_file():
            return send_from_directory(FRONTEND_DIST_DIR, "index.html")

    return jsonify(
        {
            "message": "Weather Prediction Using Markov Chains API is running.",
            "endpoints": [
                "/api/health",
                "/api/summary",
                "/api/predict",
                "/api/upload",
                "/api/reset",
                "/api/dataset/rows",
                "/api/sample-csv",
                "/api/template-csv",
            ],
        }
    )


if __name__ == "__main__":
    # Warm up cache on startup to fail fast if sample data is missing
    get_active_model()
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", "5000"))
    app.run(host=host, port=port, debug=False)
