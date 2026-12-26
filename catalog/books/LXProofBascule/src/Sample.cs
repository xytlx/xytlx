using System;
using System.Collections.Generic;
using System.Text;
using System.Globalization;

namespace Proof
{
    // Tiny, self-contained PDF writer for the built-in exercise. All artwork is generated here.
    public static class Sample
    {
        static string F(string text, params object[] args)
        {
            return String.Format(CultureInfo.InvariantCulture, text, args);
        }

        static string Sun(bool eclipse)
        {
            var b = new StringBuilder();
            for (int y = 0; y < 120; y++) for (int x = 0; x < 120; x++) {
                int d = (x-60)*(x-60) + (y-60)*(y-60);
                int moon = (x-43)*(x-43) + (y-42)*(y-42);
                string color = d > 2704 ? "262356" :
                    eclipse && moon < 2150 ? "534CAD" :
                    eclipse ? "96F0E8" : y > 70 && y % 6 < 2 ? "EE816D" : "FFCD88";
                b.Append(color);
            }
            return b.Append(">").ToString();
        }

        public static byte[] Pdf(bool revision, int count = 0, int width = 600)
        {
            if (count == 0) count = revision ? 7 : 6;
            var objects = new List<string>();
            objects.Add("<< /Type /Catalog /Pages 2 0 R >>");
            var kids = new StringBuilder();
            for (int i = 0; i < count; i++) kids.Append(F("{0} 0 R ", 7 + 2*i));
            objects.Add(F("<< /Type /Pages /Count {0} /Kids [{1}] >>", count, kids));
            objects.Add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
            objects.Add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
            for (int i = 0; i < 2; i++) {
                string pixels = Sun(i == 1);
                objects.Add(F("<< /Type /XObject /Subtype /Image /Width 120 /Height 120 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /ASCIIHexDecode /Length {0} >>\nstream\n{1}\nendstream", pixels.Length, pixels));
            }
            string[] titles = {"First light", "High desert", "Ridgelines", "Solar passage", "Blue valley", "Afterglow", "Field notes"};
            string[] colors = {".44 .68 .76", ".89 .49 .32", ".26 .64 .58", ".46 .39 .87", ".18 .5 .84", ".84 .37 .54", ".84 .7 .38"};
            for (int i = 0; i < count; i++) {
                int n = (revision ? i == 1 ? 6 : i > 1 ? i-1 : 0 : i) % 7;
                objects.Add(F("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {0} 720] /Resources << /Font << /H 3 0 R /R 4 0 R >> /XObject << /Sun {1} 0 R >> >> /Contents {2} 0 R >>",width,revision && n==3 ? 6 : 5,8+2*i));
                var c = new StringBuilder();
                c.Append("0.98 0.97 0.94 rg 0 0 600 720 re f 0.15 0.14 0.34 rg 38 630 524 2 re f\n");
                c.Append(F("BT /H 14 Tf 38 655 Td (O R B I T   /   F I E L D   A T L A S) Tj ET BT /R 14 Tf 480 655 Td (PLATE  0{0}) Tj ET\n", n+1));
                c.Append(F("BT /H 48 Tf 36 563 Td ({0}) Tj ET\n", titles[n]));
                c.Append("0.14902 0.13725 0.33725 rg 38 164 524 359 re f\n");
                int x = 65 + (n * 91 % 340);
                c.Append(F("q 126 0 0 126 {0} 382 cm /Sun Do Q\n",x));
                for (int j = 1; j <= 34; j++) {
                    int sx = 46 + (j * 53 + n * 21) % 495;
                    if (sx < x || sx > x + 126) c.Append(F("1 1 .95 rg {0} {1} 2 2 re f\n", sx, 355 + (j * 83) % 149));
                }
                for (int k = 0; k < 3; k++) {
                    c.Append((k == 0 ? colors[n] : k == 1 ? ".26 .23 .58" : ".12 .12 .27") + " rg 38 164 m ");
                    for (int j = 0; j <= 16; j++) {
                        double h = 323 - k*56 + Math.Sin(j*.58 + n*2 + k)*31 + (j*17+n*9+k*4)%29;
                        c.Append(F("{0:0.0} {1:0.0} l ",38 + 524*j/16.0,h));
                    }
                    c.Append("562 164 l h f\n");
                }
                c.Append("1 .81 .56 rg 64 191 27 3 re f 1 1 1 rg BT /R 11 Tf 103 189 Td (HORIZON STUDY) Tj ET\n");
                c.Append(F("0.15 0.14 0.34 rg BT /H 17 Tf 38 117 Td (Light and terrain) Tj ET BT /R 15 Tf 38 89 Td (A study of changing silhouettes along the western ridge.) Tj ET\n{0} rg 38 43 524 6 re f\n",colors[n]));
                objects.Add(F("<< /Length {0} >>\nstream\n{1}endstream",c.Length,c));
            }
            var doc = new StringBuilder("%PDF-1.4\n");
            var xref = new StringBuilder(F("xref\n0 {0}\n0000000000 65535 f \n",objects.Count+1));
            for (int i=0; i<objects.Count; i++) {
                xref.Append(F("{0:0000000000} 00000 n \n", doc.Length));
                doc.Append(F("{0} 0 obj\n{1}\nendobj\n",i+1,objects[i]));
            }
            int at = doc.Length;
            doc.Append(xref).Append(F("trailer\n<< /Size {0} /Root 1 0 R >>\nstartxref\n{1}\n%%EOF\n",objects.Count+1,at));
            return Encoding.ASCII.GetBytes(doc.ToString());
        }
    }
}
