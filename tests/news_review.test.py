#!/usr/bin/env python3
"""Offline tests for the optional model adapter."""
import importlib.util
from pathlib import Path
import unittest
from unittest.mock import patch

SPEC = importlib.util.spec_from_file_location("news_review", Path(__file__).resolve().parents[1] / "tools/news_review.py")
review = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(review)


class ReviewTests(unittest.TestCase):
    def setUp(self):
        self.source = {"version": 1, "items": [{"id": "12", "title": "A public library opens", "url": "https://example.org"}]}
        self.item = {"id": "12", "group": "library", "hide": False, "topics": ["Culture"]}

    def test_prompt_contains_only_expected_fields(self):
        prompt = review.prompt(self.source, "No hiding.")
        self.assertIn("A public library opens", prompt)
        self.assertNotIn("example.org", prompt)
        self.assertNotIn('"url"', prompt)

    def test_result_requires_exact_ids(self):
        expected = review.ids_from(self.source)
        self.assertEqual(review.validate({"version": 1, "items": [self.item]}, expected)["items"][0], self.item)
        for items in ([], [self.item, self.item], [dict(self.item, id="13")], [dict(self.item, hide="false")]):
            with self.assertRaises(ValueError):
                review.validate({"version": 1, "items": items}, expected)

    def test_ollama_loopback_only(self):
        with patch.object(review, "post", return_value={"message": {"content": "{}"}}) as post:
            self.assertEqual(review.run("ollama", "fixture", "synthetic"), "{}")
        self.assertEqual(post.call_args.args[0], "http://localhost:11434/api/chat")
        self.assertTrue(post.call_args.kwargs["local"])

    def test_openai_opt_out_of_api_response_storage(self):
        with patch.object(review, "api_key", return_value="fixture"), patch.object(review, "post", return_value={
            "output": [{"content": [{"type": "output_text", "text": "{}"}]}],
        }) as post:
            self.assertEqual(review.run("openai", "fixture", "synthetic"), "{}")
        self.assertFalse(post.call_args.args[2]["store"])


if __name__ == "__main__":
    unittest.main()
