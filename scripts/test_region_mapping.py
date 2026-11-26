#!/usr/bin/env python3
"""
test_region_mapping.py — Regression tests for Open Food Facts country_region classification
across scripts/ingest_phase1_expansion.py, scripts/ingest_phase1_full_off.py, and
scripts/ingest_phase2_expansion.py.
"""

import unittest

from scripts import ingest_phase1_expansion as p1_exp
from scripts import ingest_phase1_full_off as p1_full
from scripts import ingest_phase2_expansion as p2_exp

CLASSIFIERS = [
    ("ingest_phase1_expansion", p1_exp.map_region),
    ("ingest_phase1_full_off", p1_full.map_region),
    ("ingest_phase2_expansion", p2_exp.map_region),
]


class TestRegionMappingRegression(unittest.TestCase):
    def test_valid_india_mappings(self):
        cases = [
            ("en:india", "India"),
            ("India", "India"),
            ("INDIA", "India"),
            ("IN", "India"),
            ("in", "India"),
            ("  en:India , en:France  ", "India"),
        ]
        for name, map_fn in CLASSIFIERS:
            for raw, expected in cases:
                with self.subTest(classifier=name, input=raw):
                    self.assertEqual(map_fn(raw), expected)

    def test_rejects_in_substring_false_positives(self):
        cases = [
            # Observed upstream false India triggers
            ("en:united-kingdom", "United Kingdom"),
            ("United Kingdom", "United Kingdom"),
            ("uk", "United Kingdom"),
            ("GB", "United Kingdom"),
            ("en:spain", "Europe"),
            ("Spain", "Europe"),
            ("en:philippines", "Global"),
            ("Philippines", "Global"),
            ("en:dominican-republic", "Global"),
            ("Dominican Republic", "Global"),
            ("en:china", "East Asia"),
            ("China", "East Asia"),
            ("en:argentina", "Latin America"),
            ("Argentina", "Latin America"),
            ("en:singapore", "Southeast Asia"),
            ("Singapore", "Southeast Asia"),
            ("en:indonesia", "Southeast Asia"),
            ("Indonesia", "Southeast Asia"),
            # Sibling substring false positives ("in", "us", "ca", "uk")
            ("en:indiana", "Global"),
            ("Indiana", "Global"),
            ("en:austria", "Global"),
            ("Austria", "Global"),
            ("en:cameroon", "Global"),
            ("en:ukraine", "Global"),
            ("en:pakistan", "Global"),
            ("in-house", "Global"),
        ]
        for name, map_fn in CLASSIFIERS:
            for raw, expected in cases:
                with self.subTest(classifier=name, input=raw):
                    result = map_fn(raw)
                    self.assertNotEqual(result, "India", f"{name} falsely mapped {raw!r} to India")
                    self.assertEqual(result, expected)

    def test_preserves_intended_regional_mappings_and_empty_inputs(self):
        cases = [
            ("en:united-states", "United States"),
            ("United States", "United States"),
            ("US", "United States"),
            ("USA", "United States"),
            ("en:canada", "Canada"),
            ("Canada", "Canada"),
            ("CA", "Canada"),
            ("en:france", "Europe"),
            ("en:belgium", "Europe"),
            ("Netherlands", "Europe"),
            ("en:united-arab-emirates", "Middle East"),
            ("Saudi Arabia", "Middle East"),
            ("en:japan", "East Asia"),
            ("South Korea", "East Asia"),
            ("en:south-africa", "Africa"),
            ("Nigeria", "Africa"),
            ("en:brazil", "Latin America"),
            ("Chile", "Latin America"),
            ("en:new-zealand", "Oceania"),
            ("Australia", "Oceania"),
            ("", "Global"),
            ("   ", "Global"),
            (None, "Global"),
        ]
        for name, map_fn in CLASSIFIERS:
            for raw, expected in cases:
                with self.subTest(classifier=name, input=raw):
                    self.assertEqual(map_fn(raw), expected)

    def test_deterministic_multi_country_and_ambiguous_inputs(self):
        # Multi-country priority follows deterministic REGIONS order independent of tag order
        cases = [
            ("en:france,en:germany,en:netherlands,en:united-kingdom", "United Kingdom"),
            ("en:united-kingdom,en:france,en:germany,en:netherlands", "United Kingdom"),
            ("France, United Kingdom", "United Kingdom"),
            ("en:france,en:india", "India"),
            ("en:india,en:france", "India"),
            ("en:united-states, en:spain", "United States"),
            ("en:spain, en:united-states", "United States"),
            ("Indiana, United States", "United States"),
            ("en:philippines; en:spain | en:china", "Europe"),
            ("en:india|en:united-states", "India"),
        ]
        for name, map_fn in CLASSIFIERS:
            for raw, expected in cases:
                with self.subTest(classifier=name, input=raw):
                    self.assertEqual(map_fn(raw), expected)

    def test_three_classifiers_are_identical_across_inputs(self):
        probe_inputs = [
            "en:india", "India", "IN", "en:united-kingdom", "en:spain",
            "en:philippines", "en:dominican-republic", "en:china", "en:argentina",
            "en:singapore", "en:indonesia", "en:france,en:united-kingdom",
            "Indiana, United States", "en:austria", "", None,
        ]
        self.assertEqual(p1_exp.REGIONS, p1_full.REGIONS)
        self.assertEqual(p1_exp.REGIONS, p2_exp.REGIONS)
        for raw in probe_inputs:
            self.assertEqual(p1_exp.map_region(raw), p2_exp.map_region(raw))
            self.assertEqual(p1_full.map_region(raw), p2_exp.map_region(raw))


if __name__ == "__main__":
    unittest.main()
