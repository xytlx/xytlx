using System;
using System.Text;
using System.Collections.Generic;
using System.Globalization;

namespace PagePack {
    // A small, original PDF generated in memory. All drawing units are PDF points.
    public sealed class Sample {
        const string Ink="192542", Purple="6753c6", Orange="f88042", Teal="008c91", Paper="fffaf2", Fog="e8e6f5";
        readonly StringBuilder s=new StringBuilder();
        static readonly CultureInfo Inv=CultureInfo.InvariantCulture;
        void Put(string format, params object[] args) { s.AppendFormat(Inv,format,args).Append('\n'); }
        void Fill(string hex) {
            int c=Convert.ToInt32(hex,16);
            Put("{0:0.###} {1:0.###} {2:0.###} rg",(c>>16)/255d,((c>>8)&255)/255d,(c&255)/255d);
        }
        void Box(double x,double y,double w,double h,string c) { Fill(c); Put("{0:0.#} {1:0.#} {2:0.#} {3:0.#} re f",x,y,w,h); }
        void Text(int x,int y,int size,string label,string c,bool bold=false) {
            Fill(c); Put("BT /{0} {1} Tf {2} {3} Td ({4}) Tj ET",bold?"B":"R",size,x,y,label);
        }
        void Dot(double x,double y,double r,string c) {
            Fill(c);
            for(int i=0;i<48;i++) {
                double a=i*Math.PI/24;
                Put("{0:0.##} {1:0.##} {2}",x+r*Math.Cos(a),y+r*Math.Sin(a),i==0?"m":"l");
            }
            Put("h f");
        }
        void Layer(int y,int amp,double phase,string c) {
            Fill(c);Put("0 0 m");
            for(int x=0;x<=480;x+=4)
                Put("{0} {1:0.0} l",x,y+amp*(Math.Sin(phase+x/79d)+0.35*Math.Sin(phase*3+x/37d)));
            Put("480 0 l h f");
        }
        void Coast() {
            Box(0,0,480,600,"292658");
            Dot(341,309,87,"ff9450");
            for(int j=0;j<7;j++) Layer(268-30*j,32-j*2,1.75*j+1,new[]{"7265bf","9c8ce4","d9c0dc","ffd8af","fb9454","43408d","1b2448"}[j]);
            for(int j=0;j<12;j++) Box(245+j*6,198-5*j,140-9*j,1.5,Paper);
            Fill(Ink);Put("111 165 m 140 165 l 131 280 l 119 280 l h f 105 275 40 8 re f 109 302 m 125 318 l 141 302 l h f 112 283 26 20 re f");
            Box(117,285,16,14,"ffcb76");Box(114,224,21,17,Paper);Box(118,256,14,7,Paper);
            Text(33,554,13,"F I E L D    S T U D I E S      /      0 6","ffb873",true);
            Text(30,463,62,"Estuary Atlas",Paper,true);
            Text(34,423,20,"A guide to coastal patterns",Paper);
            Text(33,33,12,"SYNTHETIC OBSERVATIONS",Paper,true);Text(417,33,14,"01",Paper,true);
        }
        void Grid() {
            for(int j=0;j<6;j++) {
                Box(64,210+44*j,376,1,"d2cde0");
                Text(31,206+44*j,12,(20*j).ToString(),Ink);
            }
            for(int j=0;j<6;j++) Text(64+66*j,188,12,"0"+(j+1),Ink);
        }
        void Plot(int page) {
            Grid();
            if(page%6==2) {
                for(int j=0;j<12;j++) {
                    int x=68+j*31;
                    Box(x,210,19,52+((j*31+page*8)%162),Purple);
                    Box(x,210,19,22+(j*17)%94,Orange);
                }
            } else {
                for(int j=0;j<3;j++) {
                    string c=new[]{Purple,Orange,Teal}[j];
                    int last=0;
                    for(int x=66;x<=438;x+=3) {
                        int y=(int)(350-46*j+36*Math.Sin(x/36.0+page+j*1.3)+(x-200)*.15);
                        if(x>66) {
                            Fill(c); Put("{0} {1} m {2} {3} l {2} {4} l {0} {5} l h f",x-3,last,x,y,y+5,last+5);
                        }
                        if((x-66)%42==0) Dot(x,y+2,6,c);
                        last=y;
                    }
                }
            }
        }
        void Table(int page) {
            Box(32,411,416,43,Ink);
            int[] xs={43,173,263,356};
            string[] headers={"STATION","TIDE","WIND","FLOW"};
            for(int j=0;j<4;j++) Text(xs[j],426,14,headers[j],Paper,true);
            for(int i=0;i<8;i++) {
                int y=374-34*i;
                if(i%2==0) Box(32,y,416,34,Fog);
                if(i==3) Box(32,y,416,34,"ffd5b1");
                Text(43,y+10,16,"Reach 0"+(i+1),Ink,true);
                for(int j=1;j<4;j++) Text(xs[j],y+10,16,((page*12+i*37+j*17)%96+1).ToString()+".0",Ink);
            }
        }
        void Map(int page) {
            Box(32,177,416,277,"dbd1fa");
            Put("q 32 177 416 277 re W n");
            for(int i=0;i<6;i++) Layer(405-i*45,54,i*.17+page,new[]{"9e88ed","6455bf","443d96","2f3672","242b54",Ink}[i]);
            for(int i=0;i<7;i++) {
                int x=64+i*54,y=281+(int)(60*Math.Cos(i*.76+page));
                Dot(x,y,12,Paper);Dot(x,y,8,Orange);
                Text(x-4,y-29,13,(i+1).ToString(),Paper,true);
            }
            Put("Q");
        }
        void Ring() {
            for(int i=0;i<3;i++) {
                Fill(new[]{Purple,Orange,Teal}[i]);
                Put("174 314 m");
                for(int j=new[]{0,192,298}[i];j<=new[]{190,296,358}[i];j++) {
                    double a=j*Math.PI/180;Put("{0:0.#} {1:0.#} l",174+130*Math.Sin(a),314+130*Math.Cos(a));
                }
                Put("h f");
            }
            Dot(174,314,78,Paper); Text(129,300,40,"53%",Ink,true);
            for(int i=0;i<3;i++) {
                Box(332,373-60*i,14,14,new[]{Purple,Orange,Teal}[i]);
                Text(355,372-60*i,16,new[]{"Tidal","River","Shelf"}[i],Ink,true);
            }
        }
        string Draw(int n) {
            if(n==1) { Coast();return s.ToString(); }
            string[] title={"Flux balance","","Tidal range","Flow by reach","Survey stations","Seasonal shifts"};
            int j=n%6;
            Box(0,0,480,600,Paper);
            Box(32,551,19,14,Orange); Text(62,552,13,"ESTUARY ATLAS     /     SERIES  "+(n<=6?"A":"B"),Purple,true);
            Text(30,489,40,j==1?"Daily means":title[j],Ink,true);
            if(j==0) Ring();else if(j==4) Map(n);else if(j==3) Table(n);else Plot(n);
            Box(32,139,416,2,Ink);
            Text(32,109,15,new[]{"Relative share","Daily change","Spring and neap tides","Station readings","Sample locations","Three seasonal cycles"}[j],Ink,true);
            Text(32,84,13,"Illustrative values for comparing selected pages.",Ink);
            Text(32,32,12,"COASTAL FIELD NOTES    /    SAMPLE",Purple,true);Text(420,32,15,n.ToString("D2"),Ink,true);
            return s.ToString();
        }
        public static byte[] Build() {
            var items=new List<string>();
            items.Add("<< /Type /Catalog /Pages 2 0 R >>");
            items.Add("");
            items.Add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
            items.Add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
            string kids="";
            for(int i=1;i<=12;i++) {
                string content=new Sample().Draw(i);
                int id=items.Count+1;
                kids+=id+" 0 R ";
                items.Add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 480 600] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents "+(id+1)+" 0 R >>");
                items.Add("<< /Length "+content.Length+" >>\nstream\n"+content+"endstream");
            }
            items[1]="<< /Type /Pages /Kids ["+kids+"] /Count 12 >>";
            var output=new StringBuilder("%PDF-1.4\n");
            var xref=new StringBuilder("xref\n0 "+(items.Count+1)+"\n0000000000 65535 f \n");
            int num=0;
            foreach(string item in items) {
                xref.Append(output.Length.ToString("D10",Inv)+" 00000 n \n");
                output.Append((++num)+" 0 obj\n"+item+"\nendobj\n");
            }
            int pos=output.Length;
            output.Append(xref).Append("trailer\n<< /Size "+(num+1)+" /Root 1 0 R >>\nstartxref\n"+pos+"\n%%EOF\n");
            return Encoding.ASCII.GetBytes(output.ToString());
        }
    }
}
