using System;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using Box=System.Drawing.Rectangle;
using Shape=System.Windows.Shapes.Rectangle;
using Keys=System.Windows.Input.Key;

namespace LX {
    public sealed partial class Editor {
        readonly Dictionary<int,BitmapSource> thumbs=new Dictionary<int,BitmapSource>();
        readonly Shape leftShade=new Shape(),rightShade=new Shape(),range=new Shape(),head=new Shape();
        readonly Border marker=new Border {CornerRadius=new CornerRadius(2),Background=Brushes.White,Width=10,Height=9};
        Box draft;
        bool masking;
        Point anchor;
        double Scale {get {return Math.Min(overlay.ActualWidth/clip.Width,overlay.ActualHeight/clip.Height);}}
        double OffsetX {get {return (overlay.ActualWidth-clip.Width*Scale)/2;}}
        double OffsetY {get {return (overlay.ActualHeight-clip.Height*Scale)/2;}}

        BitmapSource Thumb(int index) {
            BitmapSource found;
            if(thumbs.TryGetValue(index,out found))return found;
            const int w=160,h=92;
            var bytes=new byte[w*h*4];
            var src=clip.Frames[index].Pixels;
            double scale=Math.Min((double)w/clip.Width,(double)h/clip.Height);
            for(int y=0;y<h;y++)for(int x=0;x<w;x++) {
                int i=(int)Math.Floor((x-w/2)/scale+clip.Width/2.0);
                int j=(int)Math.Floor((y-h/2)/scale+clip.Height/2.0);
                if(i<0||j<0||i>=clip.Width||j>=clip.Height)continue;
                bool hidden=false;
                foreach(var r in masks)if(r.Contains(i,j)){hidden=true;break;}
                if(!hidden)Buffer.BlockCopy(src,(j*clip.Width+i)*4,bytes,(y*w+x)*4,4);
            }
            found=BitmapSource.Create(w,h,96,96,PixelFormats.Bgr32,null,bytes,4*w);
            thumbs[index]=found;return found;
        }
        void Film() {
            strip.Children.Clear();
            if(clip==null || strip.ActualWidth<=1 || strip.ActualHeight<=10)return;
            int count=Math.Min(clip.Frames.Count,Math.Max(1,(int)(strip.ActualWidth/90)));
            double w=strip.ActualWidth/count;
            for(int i=0;i<count;i++) {
                int index=count==1?0:(int)Math.Round(i*(clip.Frames.Count-1.0)/(count-1));
                var tile=new Image{Source=Thumb(index),Width=w-2,Height=strip.ActualHeight-14,Stretch=Stretch.UniformToFill};
                RenderOptions.SetBitmapScalingMode(tile,BitmapScalingMode.HighQuality);
                Canvas.SetLeft(tile,i*w+1);Canvas.SetTop(tile,7);strip.Children.Add(tile);
            }
            leftShade.Fill=rightShade.Fill=Paint("#CB07101F");
            range.Stroke=Paint("#62EDD0");range.StrokeThickness=2;range.RadiusX=range.RadiusY=3;
            head.Fill=Brushes.White;head.Width=2;
            foreach(var node in new FrameworkElement[]{leftShade,rightShade,range,head,marker})strip.Children.Add(node);
            MarkTimeline();
        }
        void MarkTimeline() {
            double w=strip.ActualWidth/clip.Frames.Count,h=strip.ActualHeight;
            if(w<=0 || h<14)return;
            leftShade.Height=rightShade.Height=h;leftShade.Width=First*w;
            rightShade.Width=(clip.Frames.Count-1-Last)*w;
            Canvas.SetLeft(rightShade,(Last+1)*w);
            Canvas.SetLeft(range,w*First);Canvas.SetTop(range,5);
            range.Width=Math.Max(2,w*(Last-First+1));range.Height=h-10;
            head.Height=h;
            double x=w*(Current+.5);Canvas.SetLeft(head,x-1);Canvas.SetLeft(marker,x-5);
        }
        void SetupMask() {
            Bind("Mask",()=>{Stop();SetMaskMode(!masking);});
            Bind("Undo",UndoMask);
            overlay.SizeChanged+=(s,e)=>DrawDraft();
            overlay.MouseLeftButtonDown+=(s,e)=>{
                if(!masking)return;
                var p=e.GetPosition(overlay);
                if(p.X<OffsetX || p.Y<OffsetY || p.X>=OffsetX+clip.Width*Scale || p.Y>=OffsetY+clip.Height*Scale)return;
                anchor=p;overlay.CaptureMouse();MoveMask(p);
            };
            overlay.MouseMove+=(s,e)=>{if(overlay.IsMouseCaptured)MoveMask(e.GetPosition(overlay));};
            overlay.MouseLeftButtonUp+=(s,e)=>{
                if(!overlay.IsMouseCaptured)return;
                MoveMask(e.GetPosition(overlay));overlay.ReleaseMouseCapture();ApplyMask(draft);
            };
        }
        void MoveMask(Point p) {
            draft=Geometry.Pixels(anchor.X-OffsetX,anchor.Y-OffsetY,p.X-OffsetX,p.Y-OffsetY,1/Scale,0,0);
            draft.Intersect(new Box(0,0,clip.Width,clip.Height));DrawDraft();
        }
        void DrawDraft() {
            if(!masking || clip==null)return;
            var node=Ui<Shape>("Draft");
            Canvas.SetLeft(node,OffsetX+draft.X*Scale);Canvas.SetTop(node,OffsetY+draft.Y*Scale);
            node.Width=draft.Width*Scale;node.Height=draft.Height*Scale;
        }
        void CancelDraft(){if(masking)SetMaskMode(false);}
        void SetMaskMode(bool active) {
            masking=active;Button("Export").IsEnabled=!active;
            if(overlay.IsMouseCaptured)overlay.ReleaseMouseCapture();
            overlay.Cursor=active?Cursors.Cross:Cursors.Arrow;
            Button("Mask").Content=Text[active?"masking":"mask"];
            Show("Draft",active);
            if(active) {
                draft=new Box(clip.Width/4,clip.Height/3,clip.Width/3,clip.Height/5);
                Notify("draw");DrawDraft();
            } else if(message=="draw")Notify("");
        }
        bool MaskKey(Keys key) {
            if(key==Keys.Escape){CancelDraft();return true;}
            if(key==Keys.Enter){ApplyMask(draft);return true;}
            int step=(Keyboard.Modifiers&ModifierKeys.Control)!=0?10:1;
            int dx=key==Keys.Left?-step:key==Keys.Right?step:0;
            int dy=key==Keys.Up?-step:key==Keys.Down?step:0;
            if(dx==0 && dy==0)return false;
            if((Keyboard.Modifiers&ModifierKeys.Shift)!=0) {
                draft.Width=Math.Min(clip.Width-draft.X,Math.Max(1,draft.Width+dx));
                draft.Height=Math.Min(clip.Height-draft.Y,Math.Max(1,draft.Height+dy));
            } else {
                draft.X=Math.Max(0,Math.Min(clip.Width-draft.Width,draft.X+dx));
                draft.Y=Math.Max(0,Math.Min(clip.Height-draft.Height,draft.Y+dy));
            }
            DrawDraft();return true;
        }
        public void ApplyMask(Box r) {
            r.Intersect(new Box(0,0,clip.Width,clip.Height));
            if(r.Width<1 || r.Height<1)return;
            masks.Add(r);MaskChanged();
        }
        void UndoMask() {
            if(masks.Count==0)return;
            masks.RemoveAt(masks.Count-1);MaskChanged();
        }
        void MaskChanged() {
            Stop();CancelDraft();dirty=true;thumbs.Clear();Film();Refresh();
        }
    }
}
