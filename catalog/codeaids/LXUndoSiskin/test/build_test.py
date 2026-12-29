import pathlib, tempfile, subprocess, sys, unittest, zipfile
from xml.etree import ElementTree

ROOT = pathlib.Path(__file__).resolve().parents[1]


class PackageTest(unittest.TestCase):
    def test_repeatable_and_limited(self):
        with tempfile.TemporaryDirectory() as tmp:
            files = [pathlib.Path(tmp) / (name+'.vsix') for name in 'ab']
            for path in files:
                subprocess.run([sys.executable, '-B', ROOT/'tools/build.py', path], check=True)
            self.assertEqual(files[0].read_bytes(), files[1].read_bytes())
            with zipfile.ZipFile(files[0]) as z:
                self.assertIsNone(z.testzip())
                for xml in ('[Content_Types].xml', 'extension.vsixmanifest'):
                    ElementTree.fromstring(z.read(xml))
                for f in z.namelist():
                    if f.startswith('extension/'):
                        self.assertEqual(z.read(f), (ROOT/f[10:]).read_bytes())
                        self.assertNotIn('test/', f)
                self.assertIn('extension/LICENSE',z.namelist())
                self.assertIn('extension/src/extension.js',z.namelist())


if __name__ == '__main__':
    unittest.main()
