using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Linq;

partial class Check {
    static DateTime Stamp(int i){
        if(i<8)return new DateTime(2024,2,28,23,58,0).AddMinutes((i==3?2:i)*4);
        int k=i/8;
        return new DateTime(2024,3,1,6,12,0).AddDays((k-1)*3+k/5)
            .AddHours((k*5)%13).AddMinutes(4*(i%8));
    }
    static void Entry(BinaryWriter w,int tag,int type,int count,int value){
        w.Write((ushort)tag); w.Write((ushort)type); w.Write(count); w.Write(value);
    }
    static byte[] Tagged(byte[] jpeg,int i){
        using(var s=new MemoryStream())using(var w=new BinaryWriter(s)){
            w.Write(new byte[]{255,216,255,225,0,0,69,120,105,102,0,0,73,73,42,0});
            w.Write(8);w.Write((ushort)2);
            Entry(w,274,3,1,i==5?6:1);
            Entry(w,34665,4,1,38);
            w.Write(0);w.Write((ushort)2);
            Entry(w,36867,2,20,68);
            Entry(w,36881,2,7,88);
            w.Write(0);
            w.Write(Encoding.ASCII.GetBytes(Stamp(i).ToString("yyyy:MM:dd HH:mm:ss",System.Globalization.CultureInfo.InvariantCulture)+"\0"));
            w.Write(Encoding.ASCII.GetBytes((i==0?"+05:30":i==1?"-07:00":"      ")+"\0"));
            int length=(int)s.Position-4;
            w.Write(jpeg,2,jpeg.Length-2);
            var b=s.ToArray();b[4]=(byte)(length>>8);b[5]=(byte)length;return b;
        }
    }
    static void Fixtures(string root){
        var scenes=Enumerable.Range(0,48).Select(Scene).ToArray();
        Directory.CreateDirectory(Path.Combine(root,"湾区"));
        for(int i=0;i<1024;i++){
            var name="DSC_"+((i*463+37)%1024).ToString("0000")+".jpg";
            File.WriteAllBytes(Path.Combine(root,i>500?"湾区":"",name),Tagged(scenes[i%48==5 && i!=5?6:i%48],i));
        }
        File.WriteAllBytes(Path.Combine(root,"unknown.jpg"),scenes[12]);
        using(var b=new Bitmap(50,30))b.Save(Path.Combine(root,"+blank.png"),ImageFormat.Png);
        File.WriteAllBytes(Path.Combine(root,"broken.jpg"),new byte[]{255,216,1,2,3});
    }
    static Color C(string h){return ColorTranslator.FromHtml("#"+h);}
    static void Poly(Graphics g,Color c,params int[] xy){
        using(var b=new SolidBrush(c))g.FillPolygon(b,Enumerable.Range(0,xy.Length/2).Select(i=>new Point(xy[i*2],xy[i*2+1])).ToArray());
    }
    // Original layered coastal landscapes. No external assets or fonts.
    static byte[] Scene(int n){
        string[] skies={"225F95 C4ECED 326F8F","635381 F5B493 665D90","127D9A FCF1CA 207B86",
            "143260 E77667 243B68","39467E FAC99E 795B76","186FAB E7F4ED 188FAF","152345 767AC7 243F6D","337079 FDE5BE 23727F"};
        var p=skies[(n+n/8*3)%8].Split(' ');
        var rand=new Random(126+n*27);
        using(var bmp=new Bitmap(720,460))using(var g=Graphics.FromImage(bmp))using(var s=new MemoryStream()){
            g.SmoothingMode=SmoothingMode.AntiAlias;
            using(var sky=new LinearGradientBrush(new Rectangle(0,0,720,310),C(p[0]),C(p[1]),90f))g.FillRectangle(sky,0,0,720,305);
            int sun=110+rand.Next(470),y=45+rand.Next(105);
            for(int j=10;j>0;j--)using(var haze=new SolidBrush(Color.FromArgb(8,255,237,187)))g.FillEllipse(haze,sun-18-7*j,y-18-7*j,36+14*j,36+14*j);
            g.FillEllipse(Brushes.Cornsilk,sun-27,y-27,54,54);
            for(int j=0;j<12;j++){
                int x=rand.Next(720),h=rand.Next(15,165);
                using(var mist=new SolidBrush(Color.FromArgb(rand.Next(15,70),255,247,235)))
                    for(int t=0;t<5;t++)g.FillEllipse(mist,x+rand.Next(90),h+rand.Next(18),rand.Next(45,120),rand.Next(2,13));
            }
            for(int j=0;j<3;j++){
                int x=-150;
                while(x<720){
                    int cx=x+rand.Next(80,200),cy=rand.Next(63,169)+52*j;
                    var ink=Color.FromArgb(136+j*46,19,44+16*j,79);
                    Poly(g,ink,x-105,305,cx-44,cy+55,cx,cy,cx+50,cy+40,cx+215,305);
                    Poly(g,Color.FromArgb(90,211,223,237),cx,cy,cx+50,cy+40,cx+215,305,cx+61,cy+108,cx+37,cy+60);
                    if(j==0)Poly(g,Color.FromArgb(213,255,251,242),cx-44,cy+55,cx,cy,cx+50,cy+40,cx+12,cy+28,cx,cy+44,cx-7,cy+24);
                    x=cx+43;
                }
            }
            using(var water=new LinearGradientBrush(new Rectangle(0,292,720,168),C(p[1]),C(p[2]),90f))g.FillRectangle(water,0,292,720,168);
            for(int j=0;j<1000;j++){
                int x=rand.Next(720),h=rand.Next(293,460);
                using(var pen=new Pen(Math.Abs(x-sun)<rand.Next(6,55)?Color.FromArgb(169,255,251,202):Color.FromArgb(rand.Next(20,100),C(p[2])),rand.Next(1,4)))
                    g.DrawLine(pen,x,h,x+rand.Next(4,54),h);
            }
            int side=n%2==0?1:-1;
            if(side<0){g.TranslateTransform(720,0);g.ScaleTransform(-1,1);}
            Poly(g,C("1A3749"),0,234,116,262,170,255,257,284,342,311,0,314);
            for(int j=0;j<17;j++){
                int x=rand.Next(205),h=rand.Next(243,277)+x/6;
                g.FillRectangle(j%2==0?Brushes.Bisque:Brushes.AntiqueWhite,x,h,26,18);
                Poly(g,C("924444"),x-4,h,x+14,h-10,x+30,h);
                g.FillRectangle(Brushes.DarkSlateBlue,x+4,h+4,6,10);
                g.FillRectangle(Brushes.SteelBlue,x+16,h+4,5,5);
            }
            if(n%3!=1){
                int x=130+rand.Next(90);
                Poly(g,C("FFF5DE"),x-20,288,x-10,136,x+11,136,x+21,288);
                Poly(g,C("D65036"),x-16,233,x-14,202,x+15,202,x+17,233);
                Poly(g,Color.FromArgb(84,14,31,50),x,136,x+11,136,x+21,288,x,288);
                g.FillRectangle(Brushes.MidnightBlue,x-17,106,34,36);
                g.FillRectangle(Brushes.PaleGoldenrod,x-11,111,22,20);
                Poly(g,C("C54438"),x-24,106,x,86,x+24,106);
                g.FillRectangle(Brushes.MidnightBlue,x-25,137,50,6);
            }
            for(int j=0;j<3;j++){
                int x=rand.Next(360,675),h=rand.Next(310,416),z=rand.Next(19,64);
                Poly(g,C("233651"),x-z/2,h,x+z/2,h,x+z/3,h+8,x-z/3,h+8);
                Poly(g,C("FFF6DF"),x-z/2,h-4,x,h-z*3/2,x,h-4);
                Poly(g,j==0?C("EE7948"):C("F8D6AF"),x+3,h-4,x+3,h-z,x+z/2,h-4);
            }
            for(int j=0;j<14;j++){
                int x=rand.Next(-28,140),h=rand.Next(140,320);
                for(int u=0;u<7;u++){
                    int b=460-h+u*h/10;
                    Poly(g,C("102E3C"),x,b,x-15-u*4,b+h/3,x+15+u*4,b+h/3);
                }
            }
            if(n%4==2 || n%5==4){
                int x=440+rand.Next(135),h=rand.Next(34,87);
                using(var basket=new SolidBrush(C("64362B"))){
                    g.DrawLine(Pens.Black,x-18,h+83,x-9,h+115);
                    g.DrawLine(Pens.Black,x+18,h+83,x+9,h+115);
                    g.FillRectangle(basket,x-10,h+110,20,14);
                    g.FillEllipse(Brushes.Firebrick,x-48,h,96,96);
                    g.FillEllipse(Brushes.Gold,x-34,h,68,96);
                    g.FillEllipse(Brushes.OrangeRed,x-20,h,40,96);
                    g.FillEllipse(Brushes.PapayaWhip,x-7,h,14,96);
                    Poly(g,C("8E302F"),x-22,h+89,x+22,h+89,x+11,h+100,x-11,h+100);
                }
            }
            for(int j=0;j<6;j++){
                int x=rand.Next(334,653),h=rand.Next(39,119);
                g.DrawBezier(Pens.MidnightBlue,x-10,h-3,x,h,x,h+6,x+9,h-4);
            }
            if(n==5){
                using(var vertical=bmp.Clone(new Rectangle(96,0,312,460),PixelFormat.Format24bppRgb)){
                    vertical.RotateFlip(RotateFlipType.Rotate270FlipNone);
                    vertical.Save(s,ImageFormat.Jpeg);
                }
            }else bmp.Save(s,ImageFormat.Jpeg);
            return s.ToArray();
        }
    }
}
