import runpy
import unittest
from pathlib import Path

compare = runpy.run_path(str(Path(__file__).with_name("replay-browser.py")))["compare"]


class Comparison(unittest.TestCase):
    def test_rounding(self):
        fields = {}
        a = {"physio": {"sleep": [0.3]}}
        b = {"physio": {"sleep": [0.1 + 0.2]}}
        compare(a, b, 1, fields, False)
        self.assertLess(fields["physio.sleep[]"], 1e-9)
        with self.assertRaisesRegex(AssertionError, r"physio.sleep\[0\]"):
            compare(a, b, 1, {}, True)

    def test_cabin_air_rounding(self):
        node = {"cabinAir": {"co": 0.9937496883318955}}
        browser = {"cabinAir": {"co": 0.9937496883318953}}
        fields = {}
        compare(node, browser, 1943, fields, False)
        self.assertLess(fields["cabinAir.co"], 1e-9)
        with self.assertRaisesRegex(AssertionError, r"cabinAir\.co"):
            compare(node, browser, 1943, {}, True)
        with self.assertRaisesRegex(AssertionError, r"cabinAir\.co"):
            compare(node, {"cabinAir": {"co": 0.99374969}}, 1943, {}, False)

    def test_gameplay_is_exact(self):
        for a, b in (
            ({"t": 100}, {"t": 101}),
            ({"l": {"cash": 100}}, {"l": {"cash": 99}}),
            ({"wage": 0.3}, {"wage": 0.1 + 0.2}),
            ({"loaded": True}, {"loaded": 1}),
            ({"thirst": 0}, {"thirst": 0.00000000001}),
            ({"thirst": 0.1}, {"thirst": 0.100000002}),
            ({"chill": 0.1}, {"chill": 0.1, "unknown": 0}),
            ({"items": ["a"]}, {"items": ["a", "b"]}),
        ):
            with self.subTest(a=a, b=b), self.assertRaises(AssertionError):
                compare(a, b, 150, {}, False)


if __name__ == "__main__":
    unittest.main()
