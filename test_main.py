import unittest
from main import analyze


class Tests(unittest.TestCase):
    def test_touch(self):
        self.assertEqual(analyze("10\nday,equity\n2026-01-01,50\n2026-01-01,40")["first_breach"]["line"], 4)

    def test_peak(self):
        self.assertIsNone(analyze("10\nday,equity\n2026-01-01,50\n2026-01-01,80\n2026-01-01,45")["first_breach"])

    def test_bad(self):
        self.assertRaises(ValueError, analyze, "-10")
