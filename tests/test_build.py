import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import ROOT, build, metadata


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        shutil.copytree(ROOT / "web", self.root / "web")
        shutil.copyfile(ROOT / "tool.json", self.root / "tool.json")
        shutil.copyfile(ROOT / "README.md", self.root / "README.md")

    def edit(self, **changes):
        tool = json.loads((self.root / "tool.json").read_text())
        tool.update(changes)
        (self.root / "tool.json").write_text(json.dumps(tool))

    def test_build_is_scoped_to_web_and_escapes_metadata(self):
        (self.root / "private.txt").write_text("must not publish")
        self.edit(title='<img src=x onerror="bad()">')
        build(self.root)
        page = (self.root / "dist/index.html").read_text()
        self.assertIn('&lt;img', page)
        self.assertNotIn('<img src=x', page)
        self.assertIn('src="./echo.svg"', page)
        self.assertNotIn('{{', page)
        self.assertIn('href="./style.css"', page)
        self.assertFalse((self.root / "dist/private.txt").exists())
        self.assertTrue((self.root / "dist/.nojekyll").exists())

    def test_comparison_and_annual_counts_are_available_without_scripts(self):
        build(self.root)
        site = self.root / "dist"
        self.assertIn("/quakeecho/felt/", (site / "sitemap.xml").read_text())
        compare = (site / "felt/index.html").read_text()
        self.assertIn("?area=Vancouver#shaking", compare)
        rows = {r['city']: r for r in json.loads((site / "data/edition.json").read_text())['areas']}
        self.assertIn(f"CDI {rows['Sechelt']['intensity']:.1f}", compare)
        self.assertIn(f"{rows['Vancouver']['reports']:,} responses", compare)
        community = (site / "community/tofino/index.html").read_text()
        self.assertIn("2016 (", community)
        self.assertIn("How many earthquakes each year?", community)

    def test_sharing_tags_follow_each_page_and_point_to_real_pngs(self):
        from social import Head
        from html import escape
        build(self.root)
        site = self.root / "dist"
        for path in site.rglob("index.html"):
            source = path.read_text()
            head = Head()
            head.feed(source)
            for key, value in [('url', head.url), ('description', head.description), ('title', head.title)]:
                self.assertIn(f'property="og:{key}" content="{escape(value)}"', source)
            self.assertIn('name="twitter:card" content="summary_large_image"', source)
            name = "history.png" if "/community/" in head.url else "shaking.png"
            self.assertIn(f'property="og:image" content="https://coolcode.ca/quakeecho/{name}"', source)
            self.assertEqual((site / name).read_bytes()[16:24], (1200).to_bytes(4, "big") + (630).to_bytes(4, "big"))

    def test_url_matches_tool_id(self):
        self.edit(url="/different/")
        with self.assertRaises(ValueError): metadata(self.root)

    def test_requires_a_source_sentence_and_a_guide_note(self):
        (self.root / "README.md").write_text("# A tool")
        with self.assertRaisesRegex(ValueError, "README note"):
            metadata(self.root)
        self.edit(data_info={"mode": "local", "detail": ""})
        with self.assertRaisesRegex(ValueError, "homepage card"):
            metadata(self.root)

    def test_browser_access_is_explicit(self):
        self.edit(access="install")
        with self.assertRaisesRegex(ValueError, "immediately usable"):
            metadata(self.root)

    def test_failed_build_keeps_existing_output(self):
        build(self.root)
        existing = (self.root / "dist/index.html").read_bytes()
        self.edit(source="javascript:bad()")
        with self.assertRaises(ValueError): build(self.root)
        self.assertEqual((self.root / "dist/index.html").read_bytes(), existing)


if __name__ == "__main__": unittest.main()
