"""Unit and API tests for Weather Prediction Using Markov Chains."""

from __future__ import annotations

import io
import sys
import unittest
from pathlib import Path

import numpy as np

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

import app as flask_app  # noqa: E402
from markov_model import (  # noqa: E402
    STATES,
    CSVValidationError,
    MarkovWeatherModel,
    parse_weather_csv,
)


class TestMarkovModel(unittest.TestCase):
    def test_exact_transition_matrix_and_powers(self) -> None:
        csv_text = "\n".join(
            [
                "date,weather",
                "2026-01-01,Sunny",
                "2026-01-02,Sunny",
                "2026-01-03,Cloudy",
                "2026-01-04,Rainy",
                "2026-01-05,Cloudy",
                "2026-01-06,Sunny",
                "2026-01-07,Sunny",
            ]
        )
        obs, warnings, cols = parse_weather_csv(csv_text, "mini.csv")
        self.assertEqual(len(obs), 7)
        self.assertEqual(cols["weather"], "weather")
        self.assertEqual(warnings, [])

        model = MarkovWeatherModel(obs, dataset_name="mini.csv", is_sample=False)
        # Transitions:
        # Sunny -> Sunny (2), Sunny -> Cloudy (1) => [2/3, 1/3, 0]
        # Cloudy -> Rainy (1), Cloudy -> Sunny (1) => [0.5, 0, 0.5]
        # Rainy -> Cloudy (1) => [0, 1, 0]
        expected_t = np.array(
            [
                [2 / 3, 1 / 3, 0.0],
                [0.5, 0.0, 0.5],
                [0.0, 1.0, 0.0],
            ]
        )
        np.testing.assert_allclose(model.transition_matrix, expected_t, atol=1e-6)

        pred = model.predict(initial_state="Sunny", days=5, target_day=3)
        self.assertEqual(pred["tomorrow"]["probabilities"]["Sunny"], round(2 / 3, 6))
        self.assertEqual(pred["tomorrow"]["most_probable"], "Sunny")

        # Verify P(3) = P(0) * T^3 exactly
        p0 = np.array([1.0, 0.0, 0.0])
        expected_p3 = p0 @ np.linalg.matrix_power(expected_t, 3)
        actual_p3 = [pred["target_prediction"]["probabilities"][s] for s in STATES]
        np.testing.assert_allclose(actual_p3, expected_p3, atol=1e-5)

        # Stationary distribution satisfies pi * T = pi
        pi = np.array([model.steady_state[s] for s in STATES])
        np.testing.assert_allclose(pi @ model.transition_matrix, pi, atol=1e-5)
        self.assertAlmostEqual(float(pi.sum()), 1.0, places=5)

    def test_custom_initial_vector(self) -> None:
        csv_text = "\n".join(
            [
                "condition",
                "Sunny",
                "Cloudy",
                "Rainy",
                "Sunny",
                "Sunny",
            ]
        )
        obs, _, _ = parse_weather_csv(csv_text, "no_date.csv")
        model = MarkovWeatherModel(obs)
        pred = model.predict(initial_probs=[0.5, 0.3, 0.2], days=4, target_day=2)
        self.assertEqual(pred["mode"], "custom_vector")
        total_p2 = sum(pred["target_prediction"]["probabilities"].values())
        self.assertAlmostEqual(total_p2, 1.0, places=4)

    def test_unsorted_dates_are_sorted_with_warning(self) -> None:
        csv_text = "\n".join(
            [
                "date,weather",
                "2026-01-03,Rainy",
                "2026-01-01,Sunny",
                "2026-01-02,Cloudy",
            ]
        )
        obs, warnings, _ = parse_weather_csv(csv_text, "unsorted.csv")
        self.assertEqual([o.weather for o in obs], ["Sunny", "Cloudy", "Rainy"])
        self.assertTrue(any("sorted" in w.lower() for w in warnings))

    def test_missing_outgoing_state_self_loop_warning(self) -> None:
        csv_text = "\n".join(
            [
                "date,weather",
                "2026-01-01,Sunny",
                "2026-01-02,Cloudy",
                "2026-01-03,Rainy",
            ]
        )
        obs, _, _ = parse_weather_csv(csv_text, "absorbing.csv")
        model = MarkovWeatherModel(obs)
        self.assertAlmostEqual(float(model.transition_matrix[2, 2]), 1.0)
        self.assertTrue(model.chain_properties["has_absorbing_state"])
        self.assertTrue(model.chain_properties["is_stochastic"])

    def test_csv_validation_errors(self) -> None:
        with self.assertRaises(CSVValidationError):
            parse_weather_csv("")
        with self.assertRaises(CSVValidationError):
            parse_weather_csv("date,temp\n2026-01-01,25\n2026-01-02,26")
        with self.assertRaises(CSVValidationError):
            parse_weather_csv("date,weather\n2026-01-01,Snowy\n2026-01-02,Sunny")
        with self.assertRaises(CSVValidationError):
            parse_weather_csv("date,weather\n2026-01-01,Sunny")


class TestFlaskAPI(unittest.TestCase):
    def setUp(self) -> None:
        flask_app.app.config["TESTING"] = True
        self.client = flask_app.app.test_client()
        self.client.post("/api/reset")

    def tearDown(self) -> None:
        self.client.post("/api/reset")

    def test_health_and_summary(self) -> None:
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data["status"], "ok")
        self.assertGreater(data["total_observations"], 100)

        sum_res = self.client.get("/api/summary")
        self.assertEqual(sum_res.status_code, 200)
        summary = sum_res.get_json()
        self.assertEqual(len(summary["transition_matrix"]), 3)
        for row in summary["transition_matrix"]:
            self.assertAlmostEqual(sum(row), 1.0, places=4)

    def test_predict_get_and_post(self) -> None:
        res = self.client.get("/api/predict?state=Rainy&days=10&target_day=4")
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data["initial_state"], "Rainy")
        self.assertEqual(len(data["forecast"]), 10)
        self.assertEqual(data["target_day"], 4)

        post_res = self.client.post(
            "/api/predict",
            json={"initial_probs": [0.2, 0.5, 0.3], "days": 5, "target_day": 2},
        )
        self.assertEqual(post_res.status_code, 200)
        post_data = post_res.get_json()
        self.assertEqual(post_data["mode"], "custom_vector")

        bad = self.client.get("/api/predict?state=Foggy&days=5")
        self.assertEqual(bad.status_code, 400)

    def test_upload_valid_and_invalid_csv(self) -> None:
        # Invalid extension
        bad_ext = self.client.post(
            "/api/upload",
            data={"file": (io.BytesIO(b"hello"), "data.txt")},
            content_type="multipart/form-data",
        )
        self.assertEqual(bad_ext.status_code, 400)

        # Invalid weather values
        bad_csv = b"date,weather\n2026-01-01,Sunny\n2026-01-02,Stormy\n"
        bad_val = self.client.post(
            "/api/upload",
            data={"file": (io.BytesIO(bad_csv), "bad.csv")},
            content_type="multipart/form-data",
        )
        self.assertEqual(bad_val.status_code, 400)
        self.assertIn("details", bad_val.get_json())

        # Valid CSV changes predictions dynamically
        good_csv = (
            "date,weather,temperature,humidity\n"
            "2026-02-01,Rainy,18,90\n"
            "2026-02-02,Rainy,17,92\n"
            "2026-02-03,Rainy,19,88\n"
            "2026-02-04,Rainy,18,91\n"
            "2026-02-05,Cloudy,21,70\n"
            "2026-02-06,Sunny,26,45\n"
            "2026-02-07,Sunny,27,42\n"
        ).encode("utf-8")
        up = self.client.post(
            "/api/upload",
            data={"file": (io.BytesIO(good_csv), "rainy_week.csv")},
            content_type="multipart/form-data",
        )
        self.assertEqual(up.status_code, 200)
        pred = self.client.get("/api/predict?state=Rainy&days=3").get_json()
        # Rainy -> Rainy (3/4 = 0.75), Rainy -> Cloudy (1/4 = 0.25)
        self.assertAlmostEqual(pred["tomorrow"]["probabilities"]["Rainy"], 0.75, places=4)
        self.assertAlmostEqual(pred["tomorrow"]["probabilities"]["Cloudy"], 0.25, places=4)
        self.assertEqual(pred["dataset_name"], "rainy_week.csv")

        # Reset restores sample dataset
        rst = self.client.post("/api/reset")
        self.assertEqual(rst.status_code, 200)
        self.assertTrue(rst.get_json()["summary"]["dataset"]["is_sample"])


if __name__ == "__main__":
    unittest.main()
