import io
import json
import os
import sys
import unittest
from unittest.mock import patch

import collection_build


class FailureReportTest(unittest.TestCase):
    def test_build_failure_reports_attempt_without_content(self):
        attempt = dict(path="invalid", queued=7, started=123)
        changes = [dict(attempt, snapshot="private")]
        with patch.dict(os.environ, CF_PAGES="1", CF_PAGES_BRANCH="main", ADMIN_COLLECTION_HOOK="dummy"), \
                patch.object(sys, "excepthook"), \
                patch.object(collection_build, "urlopen", side_effect=[
                    io.BytesIO(json.dumps(changes).encode()), io.BytesIO()
                ]) as download:
            with self.assertRaises(ValueError) as error:
                collection_build.apply_collections(None)
            sys.excepthook(ValueError, error.exception, None)
            request = download.call_args.args[0]
            self.assertEqual(request.get_method(), "POST")
            report = json.loads(request.data)
            self.assertEqual(report["attempts"], [attempt])
            self.assertIn("tidak valid", report["reason"])
            self.assertNotIn(b"private", request.data)
