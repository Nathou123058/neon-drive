// Neon Arsenal â€” une caisse holographique sur le bureau qui range / ressort les icÃ´nes.
// Double-clic : les icÃ´nes sortent de la caisse (animation) puis redeviennent les vraies icÃ´nes.
// Au bout de 5 minutes : elles se rangent (sans animation).
// Clic droit : menu (ranger maintenant / quitter et rÃ©afficher les icÃ´nes).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;
using System.Windows.Threading;

namespace NeonArsenal
{
    // ------------------------------------------------------------------ Win32
    static class Native
    {
        public delegate bool EnumProc(IntPtr h, IntPtr l);
        [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string cls, string name);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string cls, string name);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
        [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
        [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder sb, int max);
        [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
        [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int idx);
        [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr h, int idx, int val);
        [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr h, ref POINT pt);
        [DllImport("user32.dll")] public static extern bool DestroyIcon(IntPtr h);
        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        public static extern IntPtr SHGetFileInfo(IntPtr pidl, uint attr, ref SHFILEINFO psfi, uint cb, uint flags);
        [DllImport("shell32.dll", EntryPoint = "#727")]
        public static extern int SHGetImageList(int iImageList, ref Guid riid, out IImageList ppv);

        public const int GWL_EXSTYLE = -20, WS_EX_TOOLWINDOW = 0x80, WS_EX_TRANSPARENT = 0x20, WS_EX_NOACTIVATE = 0x08000000;
        public const uint SWP_NOMOVE = 2, SWP_NOSIZE = 1, SWP_NOACTIVATE = 0x10;

        public static string ClassOf(IntPtr h)
        {
            var sb = new System.Text.StringBuilder(64);
            GetClassName(h, sb, 64);
            return sb.ToString();
        }
    }

    [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct SHFILEINFO
    {
        public IntPtr hIcon; public int iIcon; public uint dwAttributes;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szDisplayName;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 80)] public string szTypeName;
    }

    // ------------------------------------------------------------------ COM (Shell)
    [ComImport, Guid("9BA05972-F6A8-11CF-A442-00A0C90A8F39")] class ShellWindowsCo { }

    [ComImport, Guid("85CB6900-4D95-11CF-960C-0080C7F4EE85"), InterfaceType(ComInterfaceType.InterfaceIsDual)]
    interface IShellWindows
    {
        int Count { get; }
        [return: MarshalAs(UnmanagedType.IDispatch)] object Item([In, MarshalAs(UnmanagedType.Struct)] object index);
        [return: MarshalAs(UnmanagedType.IUnknown)] object _NewEnum();
        int Register([In, MarshalAs(UnmanagedType.IDispatch)] object pid, [In] int hwnd, [In] int swClass);
        int RegisterPending([In] int threadId, [In, MarshalAs(UnmanagedType.Struct)] ref object loc, [In, MarshalAs(UnmanagedType.Struct)] ref object root, [In] int swClass);
        void Revoke([In] int cookie);
        void OnNavigate([In] int cookie, [In, MarshalAs(UnmanagedType.Struct)] ref object loc);
        void OnActivated([In] int cookie, [In] bool active);
        [return: MarshalAs(UnmanagedType.IDispatch)]
        object FindWindowSW([In, MarshalAs(UnmanagedType.Struct)] ref object loc, [In, MarshalAs(UnmanagedType.Struct)] ref object root,
                            [In] int swClass, out int hwnd, [In] int options);
    }

    [ComImport, Guid("6D5140C1-7436-11CE-8034-00AA006009FA"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IServiceProviderCom { [PreserveSig] int QueryService(ref Guid sid, ref Guid iid, out IntPtr ppv); }

    [ComImport, Guid("000214E2-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellBrowser
    {
        [PreserveSig] int GetWindow(out IntPtr h);
        [PreserveSig] int ContextSensitiveHelp(int enter);
        [PreserveSig] int InsertMenusSB(IntPtr a, IntPtr b);
        [PreserveSig] int SetMenuSB(IntPtr a, IntPtr b, IntPtr c);
        [PreserveSig] int RemoveMenusSB(IntPtr a);
        [PreserveSig] int SetStatusTextSB(IntPtr a);
        [PreserveSig] int EnableModelessSB(int e);
        [PreserveSig] int TranslateAcceleratorSB(IntPtr a, short b);
        [PreserveSig] int BrowseObject(IntPtr a, uint b);
        [PreserveSig] int GetViewStateStream(uint a, out IntPtr b);
        [PreserveSig] int GetControlWindow(uint a, out IntPtr b);
        [PreserveSig] int SendControlMsg(uint a, uint b, IntPtr c, IntPtr d, out IntPtr e);
        [PreserveSig] int QueryActiveShellView(out IntPtr view);
    }

    [ComImport, Guid("cde725b0-ccc9-4519-917e-325d72fab4ce"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IFolderView
    {
        [PreserveSig] int GetCurrentViewMode(out uint mode);
        [PreserveSig] int SetCurrentViewMode(uint mode);
        [PreserveSig] int GetFolder(ref Guid riid, out IntPtr ppv);
        [PreserveSig] int Item(int index, out IntPtr pidl);
        [PreserveSig] int ItemCount(uint flags, out int count);
        [PreserveSig] int Items(uint flags, ref Guid riid, out IntPtr ppv);
        [PreserveSig] int GetSelectionMarkedItem(out int i);
        [PreserveSig] int GetFocusedItem(out int i);
        [PreserveSig] int GetItemPosition(IntPtr pidl, out POINT pt);
        [PreserveSig] int GetSpacing(ref POINT pt);
        [PreserveSig] int GetDefaultSpacing(out POINT pt);
        [PreserveSig] int GetAutoArrange();
    }

    [ComImport, Guid("46EB5926-582E-4017-9FDF-E8998DAA0950"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IImageList
    {
        [PreserveSig] int Add(IntPtr a, IntPtr b, ref int c);
        [PreserveSig] int ReplaceIcon(int a, IntPtr b, ref int c);
        [PreserveSig] int SetOverlayImage(int a, int b);
        [PreserveSig] int Replace(int a, IntPtr b, IntPtr c);
        [PreserveSig] int AddMasked(IntPtr a, int b, ref int c);
        [PreserveSig] int Draw(IntPtr a);
        [PreserveSig] int Remove(int a);
        [PreserveSig] int GetIcon(int i, int flags, ref IntPtr hicon);
    }

    // ------------------------------------------------------------------ Bureau
    class DesktopIcon { public ImageSource Image; public double X, Y; public string Name; }   // X,Y = coin haut-gauche de l'icÃ´ne, en pixels Ã©cran

    static class Desktop
    {
        public static int IconSize = 48;

        public static IntPtr DefView()
        {
            IntPtr dv = Native.FindWindowEx(Native.FindWindow("Progman", null), IntPtr.Zero, "SHELLDLL_DefView", null);
            if (dv != IntPtr.Zero) return dv;
            IntPtr found = IntPtr.Zero;
            Native.EnumWindows((h, l) =>
            {
                IntPtr d = Native.FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null);
                if (d != IntPtr.Zero) { found = d; return false; }
                return true;
            }, IntPtr.Zero);
            return found;
        }

        public static IntPtr ListView()
        {
            IntPtr dv = DefView();
            return dv == IntPtr.Zero ? IntPtr.Zero : Native.FindWindowEx(dv, IntPtr.Zero, "SysListView32", null);
        }

        public static bool IconsVisible()
        {
            IntPtr lv = ListView();
            return lv != IntPtr.Zero && Native.IsWindowVisible(lv);
        }

        // affiche / cache directement la vue des icÃ´nes (instantanÃ©, les positions ne bougent pas)
        public static void SetIcons(bool show)
        {
            IntPtr lv = ListView();
            if (lv == IntPtr.Zero) return;
            if (Native.IsWindowVisible(lv) != show) Native.ShowWindow(lv, show ? 8 /*SW_SHOWNA*/ : 0 /*SW_HIDE*/);
        }

        // le rÃ©glage d'Explorer reste sur "icÃ´nes affichÃ©es" : c'est Neon Arsenal qui les range
        public static void NormalizeShellSetting()
        {
            try
            {
                using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced", true))
                    if (k != null && Convert.ToInt32(k.GetValue("HideIcons", 0)) != 0) k.SetValue("HideIcons", 0, Microsoft.Win32.RegistryValueKind.DWord);
            }
            catch { }
        }

        static IFolderView GetFolderView()
        {
            var sw = (IShellWindows)new ShellWindowsCo();
            object loc = 0;            // CSIDL_DESKTOP
            object root = null;
            int hwnd;
            object disp = sw.FindWindowSW(ref loc, ref root, 8 /*SWC_DESKTOP*/, out hwnd, 1 /*SWFO_NEEDDISPATCH*/);
            var sp = (IServiceProviderCom)disp;
            Guid sid = new Guid("4C96BE40-915C-11CF-99D3-00AA004AE837"), iid = typeof(IShellBrowser).GUID;
            IntPtr pBrowser;
            Marshal.ThrowExceptionForHR(sp.QueryService(ref sid, ref iid, out pBrowser));
            var browser = (IShellBrowser)Marshal.GetObjectForIUnknown(pBrowser);
            Marshal.Release(pBrowser);
            IntPtr pView;
            Marshal.ThrowExceptionForHR(browser.QueryActiveShellView(out pView));
            var fv = (IFolderView)Marshal.GetObjectForIUnknown(pView);
            Marshal.Release(pView);
            return fv;
        }

        public static POINT LastSpacing;

        public static List<DesktopIcon> GetIcons()
        {
            var list = new List<DesktopIcon>();
            var fv = GetFolderView();
            int count;
            Marshal.ThrowExceptionForHR(fv.ItemCount(2 /*SVGIO_ALLVIEW*/, out count));
            POINT sp = new POINT();
            fv.GetSpacing(ref sp);
            LastSpacing = sp;
            IntPtr lv = ListView();

            IImageList il = null;
            try { Guid g = typeof(IImageList).GUID; Native.SHGetImageList(IconSize > 32 ? 2 : 0, ref g, out il); } catch { }

            for (int i = 0; i < count; i++)
            {
                IntPtr pidl;
                if (fv.Item(i, out pidl) != 0 || pidl == IntPtr.Zero) continue;
                try
                {
                    POINT pt;
                    if (fv.GetItemPosition(pidl, out pt) != 0) continue;
                    Native.ClientToScreen(lv, ref pt);
                    var info = new SHFILEINFO();
                    Native.SHGetFileInfo(pidl, 0, ref info, (uint)Marshal.SizeOf(info), 0x8 /*PIDL*/ | 0x4000 /*SYSICONINDEX*/ | 0x200 /*DISPLAYNAME*/ | 0x40 /*OVERLAYINDEX*/);
                    ImageSource img = null;
                    IntPtr hicon = IntPtr.Zero;
                    int index = info.iIcon & 0xFFFFFF, overlay = (info.iIcon >> 24) & 0xFF;   // flÃ¨che de raccourci comme sur le vrai bureau
                    if (il != null) il.GetIcon(index, 1 /*ILD_TRANSPARENT*/ | (overlay << 8), ref hicon);
                    if (hicon == IntPtr.Zero)
                    {
                        var info2 = new SHFILEINFO();
                        Native.SHGetFileInfo(pidl, 0, ref info2, (uint)Marshal.SizeOf(info2), 0x8 | 0x100 /*ICON*/);
                        hicon = info2.hIcon;
                    }
                    if (hicon != IntPtr.Zero)
                    {
                        var bs = Imaging.CreateBitmapSourceFromHIcon(hicon, Int32Rect.Empty, BitmapSizeOptions.FromEmptyOptions());
                        bs.Freeze(); img = bs;
                        Native.DestroyIcon(hicon);
                    }
                    // GetItemPosition donne dÃ©jÃ  le coin haut-gauche de l'icÃ´ne
                    list.Add(new DesktopIcon { Image = img, X = pt.X + Calib.DX, Y = pt.Y + Calib.DY, Name = info.szDisplayName });
                }
                finally { Marshal.FreeCoTaskMem(pidl); }
            }
            return list;
        }
    }

    static class Calib { public static double DX = 0, DY = 2; }

    // ------------------------------------------------------------------ Couleurs
    static class C
    {
        public static Color Cyan = Color.FromRgb(0x00, 0xE5, 0xFF);
        public static Color Violet = Color.FromRgb(0xB0, 0x26, 0xFF);
        public static Color Pink = Color.FromRgb(0xFF, 0x2B, 0xD6);
        public static Color A(Color c, byte a) { return Color.FromArgb(a, c.R, c.G, c.B); }
        public static SolidColorBrush B(Color c, byte a = 255) { var b = new SolidColorBrush(A(c, a)); b.Freeze(); return b; }
    }

    // ------------------------------------------------------------------ Caisse
    class BoxWindow : Window
    {
        const double W0 = 220, H0 = 250, CX = 110, CY = 112, S = 44;
        static readonly double K = S * 0.866;
        static readonly TimeSpan OpenTime = TimeSpan.FromMinutes(5);

        readonly string settingsFile = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "NeonArsenal", "position.txt");
        bool isOpen; DateTime openUntil; FlyOverlay overlay;
        Canvas lid, crate; Rectangle beam; Polygon inner; System.Windows.Shapes.Path countdown;
        RotateTransform lidRot; TranslateTransform lidMove;
        readonly bool noHide;
        public static bool Quitting;          // seul le menu Â« Quitter Â» peut fermer la caisse (pas Alt+F4)

        public BoxWindow(bool noHide)
        {
            this.noHide = noHide;
            Closing += (s, e) => { if (!Quitting) e.Cancel = true; };
            WindowStyle = WindowStyle.None; AllowsTransparency = true; Background = Brushes.Transparent;
            ShowInTaskbar = false; ResizeMode = ResizeMode.NoResize; Topmost = false; ShowActivated = false;
            Width = W0; Height = H0; Title = "Neon Arsenal";
            LoadPosition();
            Content = Build();
            SourceInitialized += (s, e) =>
            {
                var h = new WindowInteropHelper(this).Handle;
                Native.SetWindowLong(h, Native.GWL_EXSTYLE, Native.GetWindowLong(h, Native.GWL_EXSTYLE) | Native.WS_EX_TOOLWINDOW);
            };
            Loaded += (s, e) =>
            {
                Desktop.NormalizeShellSetting();
                lastLv = Desktop.ListView();
                if (!noHide) Desktop.SetIcons(false);
                RefreshCache();
                var tick = new DispatcherTimer { Interval = TimeSpan.FromSeconds(1) };
                tick.Tick += (a, b) => Tick();
                tick.Start();
                var z = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(350) };
                z.Tick += (a, b) => { GameCheck(); if (!gameHidden) KeepAboveDesktop(); };
                z.Start();
            };
            LocationChanged += (s, e) => SavePosition();
        }

        // ---------- dessin
        static Point Lerp(Point a, Point b, double t) { return new Point(a.X + (b.X - a.X) * t, a.Y + (b.Y - a.Y) * t); }
        static Polygon Poly(Brush fill, Brush stroke, double th, params Point[] pts)
        {
            return new Polygon { Points = new PointCollection(pts), Fill = fill, Stroke = stroke, StrokeThickness = th, StrokeLineJoin = PenLineJoin.Round };
        }
        static Polyline Line(Brush stroke, double th, params Point[] pts)
        {
            return new Polyline { Points = new PointCollection(pts), Stroke = stroke, StrokeThickness = th, StrokeLineJoin = PenLineJoin.Round, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round };
        }
        static Brush Grad(Color a, Color b, double angle = 90)
        {
            var g = new LinearGradientBrush(a, b, angle); g.Freeze(); return g;
        }

        UIElement Build()
        {
            var root = new Canvas { Width = W0, Height = H0 };
            // zone cliquable (presque invisible)
            root.Children.Add(Place(new Ellipse { Width = 150, Height = 190, Fill = C.B(Colors.Black, 2) }, 35, 30));

            // socle holographique
            var glow = new Ellipse { Width = 176, Height = 38, Fill = new RadialGradientBrush(C.A(C.Cyan, 120), C.A(C.Cyan, 0)) };
            root.Children.Add(Place(glow, CX - 88, 186));
            var ring = new Ellipse { Width = 150, Height = 28, Stroke = C.B(C.Cyan, 170), StrokeThickness = 1.3, StrokeDashArray = new DoubleCollection { 7, 4, 1.5, 4 } };
            root.Children.Add(Place(ring, CX - 75, 191));
            var ring2 = new Ellipse { Width = 118, Height = 21, Stroke = C.B(C.Violet, 150), StrokeThickness = 1 };
            root.Children.Add(Place(ring2, CX - 59, 194.5));
            countdown = new System.Windows.Shapes.Path { Stroke = C.B(C.Pink, 230), StrokeThickness = 2.2, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, Visibility = Visibility.Hidden };
            root.Children.Add(countdown);
            var spin = new DoubleAnimation(0, -46, TimeSpan.FromSeconds(3)) { RepeatBehavior = RepeatBehavior.Forever };
            Timeline.SetDesiredFrameRate(spin, 20);
            ring.BeginAnimation(Shape.StrokeDashOffsetProperty, spin);

            // faisceau de lumiÃ¨re (Ã  l'ouverture)
            beam = new Rectangle { Width = K * 1.7, Height = 170, Opacity = 0, IsHitTestVisible = false,
                Fill = Grad(C.A(C.Cyan, 0), C.A(C.Cyan, 150)) };
            root.Children.Add(Place(beam, CX - K * 0.85, CY - S * 0.5 - 170));

            // la caisse (flotte doucement)
            crate = new Canvas { Width = W0, Height = H0, RenderTransform = new TranslateTransform() };
            crate.Effect = new DropShadowEffect { Color = C.Cyan, BlurRadius = 16, ShadowDepth = 0, Opacity = .65 };
            Point A = new Point(CX, CY - S), Bp = new Point(CX + K, CY - S / 2), Cp = new Point(CX, CY), D = new Point(CX - K, CY - S / 2);
            Point Cb = new Point(CX, CY + S), Db = new Point(CX - K, CY + S / 2), Bb = new Point(CX + K, CY + S / 2);
            var edge = C.B(C.Cyan, 235);
            crate.Children.Add(Poly(Grad(Color.FromRgb(0x2c, 0x0f, 0x5a), Color.FromRgb(0x0c, 0x02, 0x20)), edge, 1.6, D, Cp, Cb, Db));
            crate.Children.Add(Poly(Grad(Color.FromRgb(0x1d, 0x08, 0x44), Color.FromRgb(0x07, 0x01, 0x18)), edge, 1.6, Cp, Bp, Bb, Cb));
            // bandes nÃ©on sur les faces
            Func<double, double, Point> L = (u, v) => new Point(D.X + u * (Cp.X - D.X) + v * (Db.X - D.X), D.Y + u * (Cp.Y - D.Y) + v * (Db.Y - D.Y));
            Func<double, double, Point> R = (u, v) => new Point(Cp.X + u * (Bp.X - Cp.X) + v * (Cb.X - Cp.X), Cp.Y + u * (Bp.Y - Cp.Y) + v * (Cb.Y - Cp.Y));
            crate.Children.Add(Line(C.B(C.Violet, 220), 1.4, L(.12, .7), L(.88, .7)));
            crate.Children.Add(Line(C.B(C.Violet, 150), 1.0, L(.25, .82), L(.75, .82)));
            crate.Children.Add(Line(C.B(C.Pink, 240), 1.8, R(.28, .62), R(.5, .4), R(.72, .62)));
            crate.Children.Add(Line(C.B(C.Pink, 160), 1.4, R(.28, .8), R(.5, .58), R(.72, .8)));
            // lumiÃ¨re intÃ©rieure (visible quand le couvercle s'ouvre)
            inner = Poly(new RadialGradientBrush(Color.FromArgb(255, 220, 255, 255), C.A(C.Cyan, 60)), null, 0, A, Bp, Cp, D);
            inner.Opacity = 0;
            crate.Children.Add(inner);
            // couvercle
            lid = new Canvas { Width = W0, Height = H0 };
            lidRot = new RotateTransform(0, A.X, A.Y); lidMove = new TranslateTransform();
            var tg = new TransformGroup(); tg.Children.Add(lidRot); tg.Children.Add(lidMove);
            lid.RenderTransform = tg;
            lid.Children.Add(Poly(Grad(Color.FromRgb(0x55, 0x19, 0xa0), Color.FromRgb(0x24, 0x07, 0x4e), 60), edge, 1.6, A, Bp, Cp, D));
            Point M = new Point(CX, CY - S / 2);
            lid.Children.Add(Poly(null, C.B(C.Cyan, 190), 1.1, Lerp(M, A, .5), Lerp(M, Bp, .5), Lerp(M, Cp, .5), Lerp(M, D, .5)));
            lid.Children.Add(Poly(C.B(C.Pink, 200), null, 0, Lerp(M, A, .15), Lerp(M, Bp, .15), Lerp(M, Cp, .15), Lerp(M, D, .15)));
            crate.Children.Add(lid);
            root.Children.Add(crate);
            var bob = new DoubleAnimation(0, -6, TimeSpan.FromSeconds(2.6)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever, EasingFunction = new SineEase() };
            Timeline.SetDesiredFrameRate(bob, 20);
            crate.RenderTransform.BeginAnimation(TranslateTransform.YProperty, bob);

            // Ã©tiquette
            var label = new TextBlock { Text = "A R S E N A L", FontFamily = new FontFamily("Bahnschrift SemiBold, Bahnschrift, Segoe UI"), FontSize = 12,
                Foreground = C.B(C.Cyan), Width = W0, TextAlignment = TextAlignment.Center,
                Effect = new DropShadowEffect { Color = C.Cyan, BlurRadius = 8, ShadowDepth = 0, Opacity = .9 } };
            root.Children.Add(Place(label, 0, 226));

            root.ToolTip = "Double-clic : sortir les icÃ´nes\nGlisse une appli ou un fichier ici : il est ajoutÃ© au bureau";

            // dÃ©poser une appli / un fichier sur la caisse = l'ajouter au bureau
            root.AllowDrop = true;
            root.DragEnter += (s, e) =>
            {
                e.Effects = e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Link : DragDropEffects.None;
                if (e.Effects != DragDropEffects.None)
                {
                    inner.BeginAnimation(OpacityProperty, new DoubleAnimation(.8, TimeSpan.FromMilliseconds(150)));
                    beam.BeginAnimation(OpacityProperty, new DoubleAnimation(.6, TimeSpan.FromMilliseconds(150)));
                }
                e.Handled = true;
            };
            root.DragOver += (s, e) => { e.Effects = e.Data.GetDataPresent(DataFormats.FileDrop) ? DragDropEffects.Link : DragDropEffects.None; e.Handled = true; };
            root.DragLeave += (s, e) => { if (!isOpen) AnimateLid(false); };
            root.Drop += (s, e) =>
            {
                var paths = e.Data.GetData(DataFormats.FileDrop) as string[];
                if (paths == null || paths.Length == 0) return;
                int n = AddToDesktop(paths);
                Log("ajoutÃ© au bureau : " + n);
                AnimateLid(true);
                pendingOpen = true;          // dÃ¨s que la caisse a relu le bureau, elle s'ouvre avec la nouvelle icÃ´ne
                RefreshCache();
            };
            // double-clic = ouvrir ; maintenir + bouger = dÃ©placer la caisse
            bool pressed = false; Point downAt = new Point();
            root.MouseLeftButtonDown += (s, e) =>
            {
                if (e.ClickCount >= 2) { pressed = false; Toggle(); Updater.CheckNow(true); e.Handled = true; return; }
                pressed = true; downAt = e.GetPosition(this);
            };
            root.MouseLeftButtonUp += (s, e) => pressed = false;
            root.MouseMove += (s, e) =>
            {
                if (!pressed || e.LeftButton != MouseButtonState.Pressed) return;
                var p = e.GetPosition(this);
                if (Math.Abs(p.X - downAt.X) + Math.Abs(p.Y - downAt.Y) > 6) { pressed = false; try { DragMove(); } catch { } }
            };
            var menu = new ContextMenu();
            var m1 = new MenuItem { Header = "Sortir / ranger les icÃ´nes" }; m1.Click += (s, e) => Toggle();
            var mSet = new MenuItem { Header = "RÃ©glages des fonds d'Ã©cranâ€¦" }; mSet.Click += (s, e) => SettingsWindow.Open();
            var mDisc = new MenuItem { Header = "Mode discret (fond calme, sans interactions)", IsCheckable = true };
            mDisc.Click += (s, e) => { Settings.Discreet = mDisc.IsChecked; Settings.Save(); };
            var mPause = new MenuItem { Header = "Mettre le fond d'Ã©cran en pause", IsCheckable = true };
            mPause.Click += (s, e) => { Settings.Paused = mPause.IsChecked; Settings.Save(); };
            menu.Opened += (s, e) => { mDisc.IsChecked = Settings.Discreet; mPause.IsChecked = Settings.Paused; };
            var m2 = new MenuItem { Header = "Quitter Neon Arsenal (rÃ©afficher les icÃ´nes)" };
            m2.Click += (s, e) => { Desktop.SetIcons(true); Quitting = true; BeepMute.Restore(); Application.Current.Shutdown(); };
            var mUpd = new MenuItem { Header = "VÃ©rifier les mises Ã  jourâ€¦" }; mUpd.Click += (s, e) => Updater.CheckNow(false);
            menu.Items.Add(m1); menu.Items.Add(new Separator()); menu.Items.Add(mSet); menu.Items.Add(mDisc); menu.Items.Add(mPause);
            menu.Items.Add(new Separator()); menu.Items.Add(mUpd); menu.Items.Add(m2);
            root.ContextMenu = menu;
            return root;
        }

        static UIElement Place(UIElement e, double x, double y) { Canvas.SetLeft(e, x); Canvas.SetTop(e, y); return e; }

        // ---------- logique
        void Toggle()
        {
            if (isOpen) { CloseBox(); return; }
            OpenBox();
        }

        void OpenBox()
        {
            isOpen = true; openUntil = DateTime.Now + OpenTime;
            AnimateLid(true);
            var icons = cache;          // lu Ã  l'avance en arriÃ¨re-plan : l'animation dÃ©marre tout de suite
            if (icons == null || icons.Count == 0) { Desktop.SetIcons(true); RefreshCache(); return; }
            var src = PresentationSource.FromVisual(this);
            double sx = src != null ? src.CompositionTarget.TransformToDevice.M11 : 1, sy = src != null ? src.CompositionTarget.TransformToDevice.M22 : 1;
            var launch = new Point((Left + CX) * sx, (Top + CY - S * 0.5) * sy);
            if (overlay != null) overlay.Close();
            overlay = new FlyOverlay(icons, launch, sx, sy, () => Desktop.SetIcons(true));
            overlay.Show();
        }

        // rangement : les icÃ´nes rentrent dans la caisse (animation), puis le couvercle se referme
        void CloseBox()
        {
            isOpen = false;
            if (overlay != null) { overlay.Close(); overlay = null; }
            countdown.Visibility = Visibility.Hidden;
            var icons = cache;
            if (icons == null || icons.Count == 0 || !Desktop.IconsVisible())
            {
                Desktop.SetIcons(false); AnimateLid(false); RefreshCache(); return;
            }
            AnimateLid(true);
            var src = PresentationSource.FromVisual(this);
            double sx = src != null ? src.CompositionTarget.TransformToDevice.M11 : 1, sy = src != null ? src.CompositionTarget.TransformToDevice.M22 : 1;
            var target = new Point((Left + CX) * sx, (Top + CY - S * 0.5) * sy);
            overlay = new FlyOverlay(icons, target, sx, sy, () => { SlamLid(); RefreshCache(); }, true, () => Desktop.SetIcons(false));
            overlay.Show();
        }

        // le couvercle se referme d'un coup avec un petit rebond
        void SlamLid()
        {
            var d = TimeSpan.FromMilliseconds(200);
            var ease = new QuadraticEase { EasingMode = EasingMode.EaseIn };
            lidRot.BeginAnimation(RotateTransform.AngleProperty, new DoubleAnimation(0, d) { EasingFunction = ease });
            lidMove.BeginAnimation(TranslateTransform.YProperty, new DoubleAnimation(0, d) { EasingFunction = ease });
            inner.BeginAnimation(OpacityProperty, new DoubleAnimation(0, d));
            beam.BeginAnimation(OpacityProperty, new DoubleAnimation(0, TimeSpan.FromMilliseconds(250)));
            var shake = new DoubleAnimationUsingKeyFrames { BeginTime = d };
            double[] xs = { 0, -4, 4, -2, 2, 0 };
            for (int i = 0; i < xs.Length; i++) shake.KeyFrames.Add(new LinearDoubleKeyFrame(xs[i], KeyTime.FromTimeSpan(TimeSpan.FromMilliseconds(i * 45))));
            var tt = crate.RenderTransform as TranslateTransform;
            if (tt != null) tt.BeginAnimation(TranslateTransform.XProperty, shake);
        }

        // ---------- ajout au bureau (glisser-dÃ©poser sur la caisse)
        static int AddToDesktop(string[] paths)
        {
            string desk = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            int n = 0;
            foreach (var p in paths)
            {
                try
                {
                    string parent = System.IO.Path.GetDirectoryName(p.TrimEnd('\\'));
                    if (string.Equals(parent, desk, StringComparison.OrdinalIgnoreCase)) continue;   // dÃ©jÃ  sur le bureau
                    string ext = System.IO.Path.GetExtension(p).ToLowerInvariant();
                    if (ext == ".lnk" || ext == ".url")
                        File.Copy(p, Unique(desk, System.IO.Path.GetFileNameWithoutExtension(p), ext));
                    else
                    {
                        string name = Directory.Exists(p) ? System.IO.Path.GetFileName(p.TrimEnd('\\')) : System.IO.Path.GetFileNameWithoutExtension(p);
                        CreateShortcut(Unique(desk, name, ".lnk"), p);
                    }
                    n++;
                }
                catch (Exception ex) { Log("ajout " + p + " : " + ex.Message); }
            }
            return n;
        }

        static string Unique(string dir, string name, string ext)
        {
            string f = System.IO.Path.Combine(dir, name + ext);
            for (int i = 2; File.Exists(f); i++) f = System.IO.Path.Combine(dir, name + " (" + i + ")" + ext);
            return f;
        }

        static void CreateShortcut(string lnk, string target)
        {
            var t = Type.GetTypeFromProgID("WScript.Shell");
            object sh = Activator.CreateInstance(t);
            object sc = t.InvokeMember("CreateShortcut", System.Reflection.BindingFlags.InvokeMethod, null, sh, new object[] { lnk });
            var st = sc.GetType();
            st.InvokeMember("TargetPath", System.Reflection.BindingFlags.SetProperty, null, sc, new object[] { target });
            string wd = Directory.Exists(target) ? target : System.IO.Path.GetDirectoryName(target);
            st.InvokeMember("WorkingDirectory", System.Reflection.BindingFlags.SetProperty, null, sc, new object[] { wd });
            st.InvokeMember("Save", System.Reflection.BindingFlags.InvokeMethod, null, sc, null);
        }

        // ---------- cache des icÃ´nes (lecture lente ~4 s, faite hors du fil de l'interface)
        List<DesktopIcon> cache; bool refreshing, refreshAgain, pendingOpen; DateTime lastRefresh;
        void RefreshCache()
        {
            if (refreshing) { refreshAgain = true; return; }
            refreshing = true; lastRefresh = DateTime.Now;
            var th = new Thread(() =>
            {
                List<DesktopIcon> l = null; var sw = Stopwatch.StartNew();
                try { l = Desktop.GetIcons(); } catch (Exception ex) { Log("cache: " + ex.Message); }
                long ms = sw.ElapsedMilliseconds;
                Dispatcher.BeginInvoke(new Action(() =>
                {
                    if (l != null && l.Count > 0) cache = l;
                    refreshing = false;
                    Log("cache: " + (l == null ? 0 : l.Count) + " icÃ´nes en " + ms + " ms");
                    if (refreshAgain) { refreshAgain = false; RefreshCache(); return; }
                    if (pendingOpen) { pendingOpen = false; if (!isOpen) OpenBox(); }
                }));
            });
            th.SetApartmentState(ApartmentState.STA); th.IsBackground = true; th.Start();
        }

        void AnimateLid(bool open)
        {
            var d = TimeSpan.FromMilliseconds(open ? 220 : 0);
            var ease = new BackEase { Amplitude = .4, EasingMode = EasingMode.EaseOut };
            lidRot.BeginAnimation(RotateTransform.AngleProperty, new DoubleAnimation(open ? -24 : 0, d) { EasingFunction = ease });
            lidMove.BeginAnimation(TranslateTransform.YProperty, new DoubleAnimation(open ? -20 : 0, d) { EasingFunction = ease });
            inner.BeginAnimation(OpacityProperty, new DoubleAnimation(open ? .95 : 0, d));
            if (open)
            {
                var k = new DoubleAnimationUsingKeyFrames();
                k.KeyFrames.Add(new LinearDoubleKeyFrame(0, KeyTime.FromTimeSpan(TimeSpan.Zero)));
                k.KeyFrames.Add(new EasingDoubleKeyFrame(1, KeyTime.FromTimeSpan(TimeSpan.FromMilliseconds(180))));
                k.KeyFrames.Add(new EasingDoubleKeyFrame(.25, KeyTime.FromTimeSpan(TimeSpan.FromMilliseconds(1300))));
                beam.BeginAnimation(OpacityProperty, k);
            }
            else beam.BeginAnimation(OpacityProperty, new DoubleAnimation(0, TimeSpan.Zero));
        }

        // pendant le jeu 3D du fond d'Ã©cran : pas de caisse ni d'icÃ´nes (on ne lance pas d'appli en conduisant)
        bool gameHidden;
        void GameCheck()
        {
            bool game = StateServer.GameActive;
            if (game && !gameHidden)
            {
                gameHidden = true;
                if (overlay != null) { try { overlay.Close(); } catch { } overlay = null; }
                if (isOpen) { isOpen = false; countdown.Visibility = Visibility.Hidden; AnimateLid(false); }
                Desktop.SetIcons(false);
                BeepMute.Mute();
                Hide();
            }
            else if (!game && gameHidden)
            {   // X : on sort de la voiture, la caisse rÃ©apparaÃ®t (fermÃ©e)
                gameHidden = false; BeepMute.Restore(); Show(); KeepAboveDesktop(); RefreshCache();
            }
        }

        IntPtr lastLv;
        void Tick()
        {
            if (gameHidden) return;
            var lv = Desktop.ListView();
            if (lv != lastLv)
            {   // Explorer a redÃ©marrÃ© : on range les nouvelles icÃ´nes tout de suite
                lastLv = lv;
                if (!isOpen && lv != IntPtr.Zero) { Desktop.SetIcons(false); RefreshCache(); }
            }
            bool vis = Desktop.IconsVisible();
            if (isOpen && DateTime.Now >= openUntil) { CloseBox(); return; }
            if (isOpen && !vis && overlay == null)
            {   // icÃ´nes cachÃ©es autrement (menu Windows) : la caisse se referme aussi
                isOpen = false; AnimateLid(false); countdown.Visibility = Visibility.Hidden; return;
            }
            if (!isOpen && vis && overlay == null)
            {   // icÃ´nes rÃ©affichÃ©es autrement (menu Windows) : on dÃ©marre quand mÃªme le minuteur
                isOpen = true; openUntil = DateTime.Now + OpenTime; AnimateLid(true);
            }
            if (isOpen)
            {
                DrawCountdown((openUntil - DateTime.Now).TotalSeconds / OpenTime.TotalSeconds);
                if ((DateTime.Now - lastRefresh).TotalSeconds >= 20) RefreshCache();   // positions fraÃ®ches pour l'animation de rangement
            }
            else if ((DateTime.Now - lastRefresh).TotalMinutes >= 2) RefreshCache();   // nouveaux fichiers sur le bureau
            if (overlay != null && !overlay.IsVisible) overlay = null;
        }

        void DrawCountdown(double frac)
        {
            frac = Math.Max(0, Math.Min(1, frac));
            var geo = new StreamGeometry();
            using (var g = geo.Open())
            {
                int n = Math.Max(2, (int)(64 * frac));
                double rx = 75, ry = 14, cx = CX, cy = 205;
                for (int i = 0; i <= n; i++)
                {
                    double a = Math.PI / 2 + (i / 64.0) * Math.PI * 2;
                    var p = new Point(cx + Math.Cos(a) * rx, cy + Math.Sin(a) * ry);
                    if (i == 0) g.BeginFigure(p, false, false); else g.LineTo(p, true, true);
                }
            }
            geo.Freeze();
            countdown.Data = geo;
            countdown.Visibility = Visibility.Visible;
        }

        void KeepAboveDesktop()
        {
            var fg = Native.GetForegroundWindow();
            string cls = Native.ClassOf(fg);
            if (cls == "Progman" || cls == "WorkerW")
            {
                var h = new WindowInteropHelper(this).Handle;
                Native.SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
            }
        }

        void LoadPosition()
        {
            WindowStartupLocation = WindowStartupLocation.Manual;
            var wa = SystemParameters.WorkArea;
            Left = Math.Max(wa.Left, wa.Right - 480); Top = wa.Bottom - H0 - 30;
            try
            {
                if (File.Exists(settingsFile))
                {
                    var p = File.ReadAllText(settingsFile).Split(';');
                    double x = double.Parse(p[0], System.Globalization.CultureInfo.InvariantCulture), y = double.Parse(p[1], System.Globalization.CultureInfo.InvariantCulture);
                    if (x > SystemParameters.VirtualScreenLeft - 50 && x < SystemParameters.VirtualScreenLeft + SystemParameters.VirtualScreenWidth - 50) { Left = x; Top = y; }
                }
            }
            catch { }
        }

        void SavePosition()
        {
            try
            {
                Directory.CreateDirectory(System.IO.Path.GetDirectoryName(settingsFile));
                File.WriteAllText(settingsFile, Left.ToString(System.Globalization.CultureInfo.InvariantCulture) + ";" + Top.ToString(System.Globalization.CultureInfo.InvariantCulture));
            }
            catch { }
        }

        public static void Log(string s)
        {
            try
            {
                var f = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "NeonArsenal", "log.txt");
                Directory.CreateDirectory(System.IO.Path.GetDirectoryName(f));
                File.AppendAllText(f, DateTime.Now.ToString("s") + " " + s + Environment.NewLine);
            }
            catch { }
        }
    }

    // ------------------------------------------------------------------ Animation de sortie
    class FlyOverlay : Window
    {
        class Fly { public Image Img; public Line Trail; public Point P0, P1, P2; public double Start, Spin; }
        readonly List<Fly> flies = new List<Fly>();
        readonly Stopwatch clock = Stopwatch.StartNew();
        readonly Action onLanded, onStart;
        readonly double ox, oy, sx, sy, icon;
        readonly bool rev;                     // true = rangement : les icÃ´nes rentrent dans la caisse
        Ellipse shock;
        bool landed, started; double landedAt;
        double T0 = .20, STAGGER = .42, FLIGHT = .55;

        public FlyOverlay(List<DesktopIcon> icons, Point launchPx, double sx, double sy, Action onLanded, bool reverse = false, Action onStart = null)
        {
            this.onLanded = onLanded; this.onStart = onStart; this.rev = reverse; this.sx = sx; this.sy = sy;
            if (rev) { T0 = .04; STAGGER = .38; FLIGHT = .5; }
            WindowStyle = WindowStyle.None; AllowsTransparency = true; Background = Brushes.Transparent;
            ShowInTaskbar = false; Topmost = true; ShowActivated = false; IsHitTestVisible = false;
            icon = Desktop.IconSize;

            // zone couverte = toutes les icÃ´nes + la caisse
            double minX = launchPx.X, minY = launchPx.Y - 260, maxX = launchPx.X, maxY = launchPx.Y;
            foreach (var i in icons) { minX = Math.Min(minX, i.X); minY = Math.Min(minY, i.Y); maxX = Math.Max(maxX, i.X + icon); maxY = Math.Max(maxY, i.Y + icon); }
            minX -= 40; minY -= 40; maxX += 40; maxY += 40;
            ox = minX; oy = minY;
            Left = minX / sx; Top = minY / sy; Width = (maxX - minX) / sx; Height = (maxY - minY) / sy;

            var cv = new Canvas();
            Content = cv;
            shock = new Ellipse { Width = 10, Height = 10, Stroke = C.B(C.Cyan), StrokeThickness = 3, Opacity = 0,
                Effect = new DropShadowEffect { Color = C.Cyan, BlurRadius = 14, ShadowDepth = 0 } };
            cv.Children.Add(shock);
            var lp = new Point(launchPx.X - ox, launchPx.Y - oy);
            Canvas.SetLeft(shock, lp.X / sx - 5); Canvas.SetTop(shock, lp.Y / sy - 5);

            var rnd = new Random();
            var ordered = icons.OrderBy(i => Math.Pow(i.X - launchPx.X, 2) + Math.Pow(i.Y - launchPx.Y, 2)).ToList();
            for (int k = 0; k < ordered.Count; k++)
            {
                var ic = ordered[k];
                var p2 = new Point(ic.X - ox, ic.Y - oy);
                var p0 = new Point(lp.X - icon / 2, lp.Y - icon / 2);
                var p1 = new Point((p0.X + p2.X) / 2 + (rnd.NextDouble() - .5) * 120, Math.Min(p0.Y, p2.Y) - 120 - rnd.NextDouble() * 140);
                var img = new Image { Source = ic.Image, Width = icon / sx, Height = icon / sy, Opacity = rev ? 1 : 0, RenderTransformOrigin = new Point(.5, .5) };
                var tg = new TransformGroup(); tg.Children.Add(new ScaleTransform()); tg.Children.Add(new RotateTransform());
                img.RenderTransform = tg;
                if (rev) { Canvas.SetLeft(img, p2.X / sx); Canvas.SetTop(img, p2.Y / sy); }   // les copies recouvrent exactement les vraies icÃ´nes
                var trail = new Line { Stroke = C.B(C.Cyan, 200), StrokeThickness = 2, StrokeStartLineCap = PenLineCap.Round, StrokeEndLineCap = PenLineCap.Round, Opacity = 0 };
                cv.Children.Add(trail); cv.Children.Add(img);
                int order = rev ? ordered.Count - 1 - k : k;          // au rangement : les plus loin partent en premier
                flies.Add(new Fly { Img = img, Trail = trail, P0 = p0, P1 = p1, P2 = p2,
                    Start = T0 + STAGGER * order / Math.Max(1, ordered.Count), Spin = (rnd.NextDouble() - .5) * 60 });
            }

            SourceInitialized += (s, e) =>
            {
                var h = new WindowInteropHelper(this).Handle;
                Native.SetWindowLong(h, Native.GWL_EXSTYLE, Native.GetWindowLong(h, Native.GWL_EXSTYLE) | Native.WS_EX_TOOLWINDOW | Native.WS_EX_TRANSPARENT | Native.WS_EX_NOACTIVATE);
            };
            CompositionTarget.Rendering += OnFrame;
            Closed += (s, e) => CompositionTarget.Rendering -= OnFrame;
        }

        void OnFrame(object sender, EventArgs e)
        {
            double t = clock.Elapsed.TotalSeconds;
            if (rev) { OnFrameReverse(t); return; }
            // onde de choc Ã  l'ouverture
            double st = (t - .08) / .45;
            if (st > 0 && st < 1)
            {
                double r = 10 + st * 160;
                shock.Opacity = 1 - st; shock.Width = r; shock.Height = r * .35;
                var lp = new Point(flies.Count > 0 ? flies[0].P0.X + icon / 2 : 0, flies.Count > 0 ? flies[0].P0.Y + icon / 2 : 0);
                Canvas.SetLeft(shock, lp.X / sx - r / 2); Canvas.SetTop(shock, lp.Y / sy - r * .175 + 30);
            }
            else shock.Opacity = 0;

            foreach (var f in flies)
            {
                double k = Math.Max(0, Math.Min(1, (t - f.Start) / FLIGHT));
                if (k <= 0) continue;
                double e1 = 1 - Math.Pow(1 - k, 3);
                double u = 1 - e1;
                double x = u * u * f.P0.X + 2 * u * e1 * f.P1.X + e1 * e1 * f.P2.X;
                double y = u * u * f.P0.Y + 2 * u * e1 * f.P1.Y + e1 * e1 * f.P2.Y;
                Canvas.SetLeft(f.Img, x / sx); Canvas.SetTop(f.Img, y / sy);
                f.Img.Opacity = Math.Min(1, k * 6);
                var tg = (TransformGroup)f.Img.RenderTransform;
                var sc = (ScaleTransform)tg.Children[0]; sc.ScaleX = sc.ScaleY = .3 + .7 * e1;
                ((RotateTransform)tg.Children[1]).Angle = f.Spin * (1 - e1);
                // traÃ®nÃ©e lumineuse
                double cxp = (x + icon / 2) / sx, cyp = (y + icon / 2) / sy;
                if (k < 1)
                {
                    f.Trail.X2 = cxp; f.Trail.Y2 = cyp;
                    if (double.IsNaN(f.Trail.X1) || f.Trail.X1 == 0) { f.Trail.X1 = cxp; f.Trail.Y1 = cyp; }
                    f.Trail.X1 += (cxp - f.Trail.X1) * .35; f.Trail.Y1 += (cyp - f.Trail.Y1) * .35;
                    f.Trail.Opacity = .7 * (1 - k);
                }
                else f.Trail.Opacity = 0;
            }

            double end = T0 + STAGGER + FLIGHT;
            if (!landed && t >= end)
            {
                landed = true; landedAt = t;
                try { onLanded(); } catch { }
            }
            if (landed)
            {   // les vraies icÃ´nes sont dÃ©jÃ  affichÃ©es dessous : on garde les copies un instant puis fondu doux
                double f2 = (t - landedAt - .25) / .30;
                if (f2 > 0) Opacity = Math.Max(0, 1 - f2);
                if (f2 >= 1) Close();
            }
        }

        // rangement : chaque icÃ´ne est aspirÃ©e vers la caisse (accÃ©lÃ¨re, rÃ©trÃ©cit, disparaÃ®t dedans)
        void OnFrameReverse(double t)
        {
            if (!started) { started = true; try { if (onStart != null) onStart(); } catch { } }   // les copies sont affichÃ©es : on cache les vraies
            foreach (var f in flies)
            {
                double k = Math.Max(0, Math.Min(1, (t - f.Start) / FLIGHT));
                if (k <= 0) continue;
                double e1 = k * k * k, u = 1 - e1;
                double x = u * u * f.P2.X + 2 * u * e1 * f.P1.X + e1 * e1 * f.P0.X;
                double y = u * u * f.P2.Y + 2 * u * e1 * f.P1.Y + e1 * e1 * f.P0.Y;
                Canvas.SetLeft(f.Img, x / sx); Canvas.SetTop(f.Img, y / sy);
                f.Img.Opacity = k < .82 ? 1 : Math.Max(0, (1 - k) / .18);
                var tg = (TransformGroup)f.Img.RenderTransform;
                var sc = (ScaleTransform)tg.Children[0]; sc.ScaleX = sc.ScaleY = 1 - .75 * e1;
                ((RotateTransform)tg.Children[1]).Angle = f.Spin * e1;
                double cxp = (x + icon / 2) / sx, cyp = (y + icon / 2) / sy;
                if (k > 0 && k < 1)
                {
                    f.Trail.X2 = cxp; f.Trail.Y2 = cyp;
                    if (f.Trail.X1 == 0) { f.Trail.X1 = cxp; f.Trail.Y1 = cyp; }
                    f.Trail.X1 += (cxp - f.Trail.X1) * .35; f.Trail.Y1 += (cyp - f.Trail.Y1) * .35;
                    f.Trail.Opacity = .7 * k;
                }
                else f.Trail.Opacity = 0;
            }
            double end = T0 + STAGGER + FLIGHT;
            // Ã©clair dans la caisse quand les derniÃ¨res icÃ´nes rentrent
            double st = (t - end + .15) / .4;
            if (st > 0 && st < 1)
            {
                double r = 160 - st * 150;
                shock.Opacity = st < .2 ? st * 5 : 1 - st; shock.Width = r; shock.Height = r * .35;
                var lp = flies.Count > 0 ? flies[0].P0 : new Point();
                Canvas.SetLeft(shock, (lp.X + icon / 2) / sx - r / 2); Canvas.SetTop(shock, (lp.Y + icon / 2) / sy - r * .175 + 30);
            }
            else shock.Opacity = 0;
            if (!landed && t >= end) { landed = true; try { onLanded(); } catch { } }
            if (t >= end + .3) Close();
        }
    }

    // ------------------------------------------------------------------ Calibrage (debug)
    class CalibWindow : Window
    {
        public CalibWindow()
        {
            WindowStyle = WindowStyle.None; AllowsTransparency = true; Background = Brushes.Transparent; Topmost = true; ShowInTaskbar = false;
            Left = SystemParameters.VirtualScreenLeft; Top = SystemParameters.VirtualScreenTop;
            Width = SystemParameters.VirtualScreenWidth; Height = SystemParameters.VirtualScreenHeight;
            var cv = new Canvas(); Content = cv;
            Desktop.SetIcons(true);
            var icons = Desktop.GetIcons();
            var lines = new List<string> { "spacing=" + Desktop.LastSpacing.X + "x" + Desktop.LastSpacing.Y + " count=" + icons.Count };
            foreach (var i in icons)
            {
                var r = new Rectangle { Width = Desktop.IconSize, Height = Desktop.IconSize, Stroke = Brushes.Red, StrokeThickness = 1 };
                Canvas.SetLeft(r, i.X - Left); Canvas.SetTop(r, i.Y - Top); cv.Children.Add(r);
                lines.Add(i.Name + " @ " + i.X + "," + i.Y);
            }
            File.WriteAllLines(System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "NeonArsenal", "calib.txt"), lines);
            var t = new DispatcherTimer { Interval = TimeSpan.FromSeconds(12) };
            t.Tick += (s, e) => Application.Current.Shutdown();
            t.Start();
        }
    }

    // ------------------------------------------------------------------ RÃ©glages partagÃ©s avec les fonds d'Ã©cran
    static class Settings
    {
        public static int Volume = 40;            // 0..100
        public static double Speed = 1;           // 0.3..2
        public static bool Discreet, Paused;
        static string File_ { get { return System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "NeonArsenal", "settings.txt"); } }
        static readonly System.Globalization.CultureInfo Inv = System.Globalization.CultureInfo.InvariantCulture;

        public static void Load()
        {
            try
            {
                if (!File.Exists(File_)) return;
                foreach (var line in File.ReadAllLines(File_))
                {
                    var kv = line.Split('='); if (kv.Length != 2) continue;
                    switch (kv[0])
                    {
                        case "volume": Volume = Math.Max(0, Math.Min(100, int.Parse(kv[1], Inv))); break;
                        case "speed": Speed = Math.Max(.3, Math.Min(2, double.Parse(kv[1], Inv))); break;
                        case "discreet": Discreet = kv[1] == "1"; break;
                        case "paused": Paused = kv[1] == "1"; break;
                    }
                }
            }
            catch { }
        }

        public static void Save()
        {
            try
            {
                File.WriteAllLines(File_, new[] { "volume=" + Volume.ToString(Inv), "speed=" + Speed.ToString(Inv),
                    "discreet=" + (Discreet ? "1" : "0"), "paused=" + (Paused ? "1" : "0") });
            }
            catch { }
        }

        public static string Json(string windows)
        {
            return "{\"windows\":[" + windows + "],\"volume\":" + Volume.ToString(Inv) + ",\"speed\":" + Speed.ToString(Inv) +
                   ",\"discreet\":" + (Discreet ? "true" : "false") + ",\"paused\":" + (Paused ? "true" : "false") + Updater.JsonPart() + "}";
        }
    }

    // ------------------------------------------------------------------ FenÃªtre de rÃ©glages (style nÃ©on)
    class SettingsWindow : Window
    {
        static SettingsWindow current;
        public static void Open()
        {
            if (current != null) { current.Activate(); return; }
            current = new SettingsWindow(); current.Closed += (s, e) => current = null; current.Show(); current.Activate();
        }

        SettingsWindow()
        {
            Title = "Neon Arsenal â€” RÃ©glages"; Width = 420; Height = 360; ResizeMode = ResizeMode.NoResize;
            WindowStartupLocation = WindowStartupLocation.CenterScreen; Topmost = true;
            Background = new LinearGradientBrush(Color.FromRgb(0x0b, 0x02, 0x20), Color.FromRgb(0x1d, 0x06, 0x3d), 90);
            FontFamily = new FontFamily("Bahnschrift, Segoe UI"); Foreground = Brushes.White;
            var root = new StackPanel { Margin = new Thickness(26, 20, 26, 16) };
            root.Children.Add(new TextBlock { Text = "RÃ‰GLAGES", FontSize = 26, FontWeight = FontWeights.SemiBold, Foreground = new LinearGradientBrush(C.Violet, C.Cyan, 0) });
            root.Children.Add(new TextBlock { Text = "Pour Neon Drive et Quatre Saisons", FontSize = 12, Foreground = C.B(Color.FromRgb(0xb8, 0xa8, 0xe0)), Margin = new Thickness(0, 0, 0, 14) });

            root.Children.Add(Label("Volume des sons"));
            var vol = new Slider { Minimum = 0, Maximum = 100, Value = Settings.Volume, Margin = new Thickness(0, 2, 0, 12) };
            vol.ValueChanged += (s, e) => { Settings.Volume = (int)vol.Value; Settings.Save(); };
            root.Children.Add(vol);

            root.Children.Add(Label("Vitesse des animations"));
            var spd = new Slider { Minimum = .3, Maximum = 2, Value = Settings.Speed, Margin = new Thickness(0, 2, 0, 12) };
            spd.ValueChanged += (s, e) => { Settings.Speed = Math.Round(spd.Value, 2); Settings.Save(); };
            root.Children.Add(spd);

            var disc = new CheckBox { Content = "Mode discret : fond calme, sans interactions ni sons", IsChecked = Settings.Discreet, Foreground = Brushes.White, Margin = new Thickness(0, 4, 0, 8) };
            disc.Click += (s, e) => { Settings.Discreet = disc.IsChecked == true; Settings.Save(); };
            root.Children.Add(disc);
            var pause = new CheckBox { Content = "Mettre le fond d'Ã©cran en pause", IsChecked = Settings.Paused, Foreground = Brushes.White, Margin = new Thickness(0, 0, 0, 8) };
            pause.Click += (s, e) => { Settings.Paused = pause.IsChecked == true; Settings.Save(); };
            root.Children.Add(pause);
            root.Children.Add(new TextBlock { Text = "Le fond se met aussi en pause tout seul quand un jeu est en plein Ã©cran.", FontSize = 11, TextWrapping = TextWrapping.Wrap,
                Foreground = C.B(Color.FromRgb(0xa9, 0x98, 0xd8)), Margin = new Thickness(0, 4, 0, 12) });
            var ok = new Button { Content = "OK", Width = 110, Height = 32, HorizontalAlignment = HorizontalAlignment.Right, Foreground = Brushes.White,
                Background = new LinearGradientBrush(C.Violet, Color.FromRgb(0x5a, 0x10, 0xc0), 90), BorderBrush = C.B(C.Cyan) };
            ok.Click += (s, e) => Close();
            root.Children.Add(ok);
            Content = root;
        }

        static TextBlock Label(string s) { return new TextBlock { Text = s, FontSize = 14, Foreground = Brushes.White }; }
    }

    // ------------------------------------------------------------------ Petit serveur local pour les fonds d'Ã©cran
    // http://127.0.0.1:47321/state â†’ fenÃªtres ouvertes (pour que les personnages s'Ã©cartent) + rÃ©glages
    // Pendant le jeu 3D seulement : le son Â« Bip par dÃ©faut Â» de Windows est coupÃ© (le bureau bipe quand on tape
    // ZQSD dessus), puis remis exactement comme avant Ã  la sortie du jeu. Sauvegarde sur disque pour le remettre
    // mÃªme si la caisse a Ã©tÃ© fermÃ©e brutalement.
    static class BeepMute
    {
        const string Key = @"AppEvents\Schemes\Apps\.Default\.Default\.Current";
        static readonly string Backup = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "NeonArsenal", "bip-sauvegarde.txt");
        static bool muted;
        public static void Mute()
        {
            if (muted) return;
            try
            {
                using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Key))
                {
                    if (!File.Exists(Backup))
                    {
                        var kind = k.GetValue("") == null ? Microsoft.Win32.RegistryValueKind.String : k.GetValueKind("");
                        File.WriteAllText(Backup, (kind == Microsoft.Win32.RegistryValueKind.ExpandString ? "E|" : "S|") + ((k.GetValue("", "", Microsoft.Win32.RegistryValueOptions.DoNotExpandEnvironmentNames) as string) ?? ""));
                    }
                    k.SetValue("", "", Microsoft.Win32.RegistryValueKind.String);
                }
                muted = true;
            }
            catch (Exception ex) { BoxWindow.Log("bip: " + ex.Message); }
        }
        public static void Restore()
        {
            try
            {
                if (!File.Exists(Backup)) { muted = false; return; }
                string v = File.ReadAllText(Backup);
                var kind = v.StartsWith("E|") ? Microsoft.Win32.RegistryValueKind.ExpandString : Microsoft.Win32.RegistryValueKind.String;
                if (v.Length > 1 && v[1] == '|') v = v.Substring(2);
                using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(Key)) k.SetValue("", v, kind);
                File.Delete(Backup); muted = false;
            }
            catch (Exception ex) { BoxWindow.Log("bip: " + ex.Message); }
        }
    }

    static class StateServer
    {
        public const int Port = 47321;
        static long GameUntil;
        public static bool GameActive { get { return DateTime.UtcNow.Ticks < System.Threading.Interlocked.Read(ref GameUntil); } }
        delegate bool EnumProc(IntPtr h, IntPtr l);
        [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
        [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
        [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
        [DllImport("user32.dll")] static extern int GetWindowThreadProcessId(IntPtr h, out int pid);
        [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
        [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out RECT r, int size);
        [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int attr, out int v, int size);
        [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }

        public static void Start()
        {
            var th = new Thread(Loop) { IsBackground = true };
            th.Start();
            new Thread(DeskLoop) { IsBackground = true }.Start();
        }

        static void Loop()
        {
            System.Net.Sockets.TcpListener l;
            try { l = new System.Net.Sockets.TcpListener(System.Net.IPAddress.Loopback, Port); l.Start(); }
            catch (Exception ex) { BoxWindow.Log("serveur: " + ex.Message); return; }
            while (true)
            {
                try
                {
                    using (var cl = l.AcceptTcpClient())
                    {
                        cl.ReceiveTimeout = 1500;
                        var ns = cl.GetStream();
                        var ms = new MemoryStream(); var buf = new byte[4096]; int hdrEnd = -1, contentLen = 0;
                        while (true)
                        {
                            int n = ns.Read(buf, 0, buf.Length); if (n <= 0) break; ms.Write(buf, 0, n);
                            var cur = ms.GetBuffer(); int curLen = (int)ms.Length;
                            if (hdrEnd < 0) { for (int i = 3; i < curLen; i++) if (cur[i] == 10 && cur[i - 1] == 13 && cur[i - 2] == 10 && cur[i - 3] == 13) { hdrEnd = i + 1; break; }
                                if (hdrEnd >= 0) { string h0 = System.Text.Encoding.ASCII.GetString(cur, 0, hdrEnd); var cm = System.Text.RegularExpressions.Regex.Match(h0, "Content-Length:\\s*(\\d+)", System.Text.RegularExpressions.RegexOptions.IgnoreCase); contentLen = cm.Success ? int.Parse(cm.Groups[1].Value) : 0; } }
                            if (hdrEnd >= 0 && ms.Length >= hdrEnd + contentLen) break;
                            if (ms.Length > 2000000) break;
                        }
                        var all = ms.ToArray();
                        string req = System.Text.Encoding.UTF8.GetString(all);
                        string reqBody = ""; int be = req.IndexOf("\r\n\r\n"); if (be >= 0) reqBody = req.Substring(be + 4);
                        string head = "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Private-Network: true\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: *\r\nCache-Control: no-store\r\nConnection: close\r\n";
                        string resp;
                        if (req.StartsWith("OPTIONS")) resp = "HTTP/1.1 204 No Content\r\n" + head + "Content-Length: 0\r\n\r\n";
                        else if (req.StartsWith("GET /update"))
                        {   // la fenÃªtre de mise Ã  jour du fond d'Ã©cran : Â« Installer Â» ou Â« Plus tard Â»
                            string r2 = req.Contains("go=1") ? Updater.Install() : req.Contains("later=1") ? Updater.Later() : "{}";
                            resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n" + head + "Content-Length: " + System.Text.Encoding.UTF8.GetByteCount(r2) + "\r\n\r\n" + r2;
                        }
                        else if (req.StartsWith("GET /save"))
                        {   // le fond d'Ã©cran rÃ©cupÃ¨re la sauvegarde durable (survit aux redÃ©marrages et mises Ã  jour)
                            string data = SaveStore.Read(); var sb = System.Text.Encoding.UTF8.GetBytes(data);
                            resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n" + head + "Content-Length: " + sb.Length + "\r\n\r\n";
                            var sh = System.Text.Encoding.ASCII.GetBytes(resp); ns.Write(sh, 0, sh.Length); ns.Write(sb, 0, sb.Length); continue;
                        }
                        else if (req.StartsWith("POST /save"))
                        {   // le fond d'Ã©cran envoie la sauvegarde â†’ on l'Ã©crit dans un vrai fichier
                            SaveStore.Write(reqBody);
                            resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n" + head + "Content-Length: 2\r\n\r\n{}";
                        }
                        else if (req.StartsWith("GET /screens"))
                        {   // mode "ecrans choisis" : ou sont les ecrans, lesquels sont animes / fixes
                            string sj = Ecrans.Json(); var sb2 = System.Text.Encoding.UTF8.GetBytes(sj);
                            resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n" + head + "Content-Length: " + sb2.Length + "\r\n\r\n";
                            var sh2 = System.Text.Encoding.ASCII.GetBytes(resp); ns.Write(sh2, 0, sh2.Length); ns.Write(sb2, 0, sb2.Length); continue;
                        }
                        else if (req.StartsWith("GET /game"))
                        {   // le jeu 3D du fond d'Ã©cran est lancÃ© (signal toutes les secondes) : la caisse se cache
                            System.Threading.Interlocked.Exchange(ref GameUntil, req.Contains("on=1") ? DateTime.UtcNow.AddSeconds(4).Ticks : 0);
                            resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n" + head + "Content-Length: 2\r\n\r\n{}";
                        }
                        else
                        {
                            string json = req.Contains("keys=1") ? "{\"keys\":\"" + Keys() + "\"}" : Settings.Json(Windows());   // touches : rÃ©ponse immÃ©diate
                            var body = System.Text.Encoding.UTF8.GetBytes(json);
                            resp = "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\n" + head + "Content-Length: " + body.Length + "\r\n\r\n";
                            var hb = System.Text.Encoding.ASCII.GetBytes(resp);
                            ns.Write(hb, 0, hb.Length); ns.Write(body, 0, body.Length); continue;
                        }
                        var rb = System.Text.Encoding.ASCII.GetBytes(resp); ns.Write(rb, 0, rb.Length);
                    }
                }
                catch { }
            }
        }

        // touches enfoncÃ©es, seulement quand le bureau est au premier plan (pour ne gÃªner aucune autre appli)
        [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
        // le bureau (ou Lively) est-il au premier plan ? vÃ©rifiÃ© 6 fois par seconde, en arriÃ¨re-plan
        public static volatile bool DeskFg;
        static bool CheckDesk()
        {
            var fg = Native.GetForegroundWindow();
            string cls = Native.ClassOf(fg);
            bool desk = cls == "Progman" || cls == "WorkerW" || cls == "SHELLDLL_DefView" || cls == "SysListView32";
            if (!desk) { int pid; GetWindowThreadProcessId(fg, out pid); try { desk = Process.GetProcessById(pid).ProcessName.StartsWith("Lively"); } catch { } }
            return desk;
        }
        static void DeskLoop()
        {
            while (true)
            {
                try { DeskFg = CheckDesk(); } catch { }
                Thread.Sleep(150);
            }
        }
        static string Keys()
        {
            if (!DeskFg) return "";
            var sb = new System.Text.StringBuilder();
            Func<int, bool> down = vk => (GetAsyncKeyState(vk) & 0x8000) != 0;   // Ã©tat physique du clavier : une touche ne peut pas rester bloquÃ©e
            if (down(0x25) || down(0x51) || down(0x41)) sb.Append('L');          // â† ou Q
            if (down(0x27) || down(0x44)) sb.Append('R');          // â†’ ou D
            if (down(0x26) || down(0x5A) || down(0x57)) sb.Append('U');          // â†‘ ou Z
            if (down(0x28) || down(0x53)) sb.Append('D');          // â†“ ou S
            if (down(0x20)) sb.Append('B');                        // Espace = monter
            if (down(0x10)) sb.Append('T');                        // Maj = turbo
            if (down(0x43)) sb.Append('C');                        // C = changer de vue
            if (down(0x45) || down(0x46)) sb.Append('E');          // E ou F = interagir (monter, entrer, parlerâ€¦)
            if (down(0x4D)) sb.Append('M');                        // M = carte
            if (down(0x52)) sb.Append('O');                        // R = radio
            if (down(0x48)) sb.Append('H');                        // H = klaxon
            if (down(0x47)) sb.Append('G');                        // G = regarder derriÃ¨re
            if (down(0x50)) sb.Append('P');                        // P = tÃ©lÃ©phone
            if (down(0x11)) sb.Append('K');                        // Ctrl = tirer
            for (int d = 0; d < 7; d++) if (down(0x31 + d)) sb.Append((char)('1' + d));   // 1 Ã  7 = choix de l'arme (7 = grenades)
            if (down(0x1B)) sb.Append('Q');                        // Ã‰chap = menu pause
            if (down(0x58)) sb.Append('X');                        // X = sortir
            return sb.ToString();
        }

        // fenÃªtres visibles (coordonnÃ©es relatives au coin haut-gauche de l'Ã©cran virtuel, comme le fond d'Ã©cran)
        static string Windows()
        {
            var sb = new System.Text.StringBuilder();
            int vx = GetSystemMetrics(76), vy = GetSystemMetrics(77), me = Process.GetCurrentProcess().Id;
            EnumWindows((h, p) =>
            {
                if (!IsWindowVisible(h) || IsIconic(h) || GetWindowTextLength(h) == 0) return true;
                if ((GetWindowLong(h, -20) & 0x80) != 0) return true;                       // fenÃªtres outils
                int cloaked; if (DwmGetWindowAttribute(h, 14, out cloaked, 4) == 0 && cloaked != 0) return true;
                string cls = Native.ClassOf(h);
                if (cls == "Progman" || cls == "WorkerW" || cls == "Shell_TrayWnd" || cls == "Shell_SecondaryTrayWnd") return true;
                int pid; GetWindowThreadProcessId(h, out pid); if (pid == me) return true;
                RECT r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) return true;
                if (r.R - r.L < 80 || r.B - r.T < 60) return true;
                if (sb.Length > 0) sb.Append(',');
                sb.Append('[').Append(r.L - vx).Append(',').Append(r.T - vy).Append(',').Append(r.R - r.L).Append(',').Append(r.B - r.T).Append(']');
                return sb.Length < 6000;
            }, IntPtr.Zero);
            return sb.ToString();
        }
    }

    // ------------------------------------------------------------------ Sauvegarde durable du jeu
    // Le navigateur de Lively range son localStorage dans un dossier TEMPORAIRE effacÃ© au redÃ©marrage :
    // la progression serait perdue. On la garde donc ici, dans un vrai fichier, via la caisse.
    static class SaveStore
    {
        static readonly string File_ = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "NeonArsenal", "sauvegarde-jeu.json");
        static readonly object Lock = new object();
        public static string Read() { try { lock (Lock) return File.Exists(File_) ? File.ReadAllText(File_, System.Text.Encoding.UTF8) : "{}"; } catch { return "{}"; } }
        public static void Write(string json) { try { if (string.IsNullOrEmpty(json) || json.Length < 2 || json[0] != '{') return; lock (Lock) { Directory.CreateDirectory(System.IO.Path.GetDirectoryName(File_)); try { if (File.Exists(File_)) File.Copy(File_, File_ + ".bak", true); } catch { } File.WriteAllText(File_, json, new System.Text.UTF8Encoding(false)); } } catch { } }
    }

    // ------------------------------------------------------------------ Mises Ã  jour
    // Toutes les 6 heures, la caisse regarde la derniÃ¨re version publiÃ©e sur GitHub. Si elle est plus rÃ©cente,
    // le fond d'Ã©cran affiche une fenÃªtre : Â« Installer Â» tÃ©lÃ©charge le nouvel installateur et le lance en mode
    // mise Ã  jour (il ferme et efface l'ancienne version, puis met la nouvelle).
    public static class Updater
    {
        public const string Version = "2.18.0";
        const string Repo = "Nathou123058/neon-drive";
        static volatile string latest, notes = "", state = "";
        static string dismissed;
        public static void Start() { var t = new Thread(Loop) { IsBackground = true }; t.Start(); }
        static void Loop()
        {
            Thread.Sleep(8000);
            while (true) { try { Check(); } catch (Exception ex) { BoxWindow.Log("maj: " + ex.Message); } Thread.Sleep(20 * 60 * 1000); }
        }
        static void Check()
        {
            System.Net.ServicePointManager.SecurityProtocol = System.Net.SecurityProtocolType.Tls12;
            using (var wc = new System.Net.WebClient())
            {
                wc.Headers["User-Agent"] = "NeonDrive-Updater"; wc.Encoding = System.Text.Encoding.UTF8;
                string json = wc.DownloadString("https://api.github.com/repos/" + Repo + "/releases/latest");
                var tag = System.Text.RegularExpressions.Regex.Match(json, "\"tag_name\"\\s*:\\s*\"v?([0-9.]+)\"");
                var body = System.Text.RegularExpressions.Regex.Match(json, "\"body\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.){0,400})");
                if (!tag.Success) return;
                if (Newer(tag.Groups[1].Value, Version)) { bool fresh = latest != tag.Groups[1].Value; latest = tag.Groups[1].Value; notes = body.Success ? body.Groups[1].Value : ""; if (fresh) Ask(); }
            }
        }
        static bool Newer(string a, string b) { Version va, vb; return System.Version.TryParse(a, out va) && System.Version.TryParse(b, out vb) && va > vb; }
        public static string JsonPart()
        {
            string s = ",\"version\":\"" + Version + "\"";
            if (latest != null && latest != dismissed) s += ",\"update\":\"" + latest + "\",\"notes\":\"" + notes.Replace("\\n", " ").Replace("\\r", "") + "\",\"updState\":\"" + state + "\"";
            return s;
        }
        // vÃ©rifie tout de suite (bouton du menu / double-clic). silent = pas de message si dÃ©jÃ  Ã  jour.
        public static void CheckNow(bool silent)
        {
            new Thread(() =>
            {
                try { Check(); } catch (Exception ex) { BoxWindow.Log("maj: " + ex.Message); }
                var app = Application.Current; if (app == null) return;
                app.Dispatcher.BeginInvoke(new Action(() =>
                {
                    if (latest != null) Ask();
                    else if (!silent) { try { MessageBox.Show("Neon Drive est Ã  jour (version " + Version + ").", "Neon Drive", MessageBoxButton.OK, MessageBoxImage.Information); } catch { } }
                }));
            }) { IsBackground = true }.Start();
        }
        public static string Later() { dismissed = latest; if (popup != null) Application.Current.Dispatcher.BeginInvoke(new Action(() => { try { popup.Close(); } catch { } popup = null; })); return "{\"ok\":1}"; }
        // une vraie fenÃªtre Windows, au premier plan : on la voit mÃªme si le bureau est cachÃ©
        static Window popup;
        public static void Ask(string forceVersion = null)
        {
            var app = Application.Current; if (app == null) return;
            app.Dispatcher.BeginInvoke(new Action(() =>
            {
                if (popup != null) return;
                string v = forceVersion ?? latest;
                var neon = Color.FromRgb(0xff, 0x2b, 0xd6); var cyan = Color.FromRgb(0x00, 0xe5, 0xff);
                var w = new Window { WindowStyle = WindowStyle.None, ResizeMode = ResizeMode.NoResize, AllowsTransparency = true, Background = Brushes.Transparent,
                    Topmost = true, ShowInTaskbar = true, Width = 520, SizeToContent = SizeToContent.Height, WindowStartupLocation = WindowStartupLocation.CenterScreen, Title = "Neon Drive" };
                var sp = new StackPanel { Margin = new Thickness(26, 22, 26, 22) };
                sp.Children.Add(new TextBlock { Text = "NEON DRIVE Â· MISE Ã€ JOUR", Foreground = new SolidColorBrush(neon), FontSize = 15, FontWeight = FontWeights.Bold, Margin = new Thickness(0, 0, 0, 10) });
                sp.Children.Add(new TextBlock { Text = "Est-ce que tu veux installer la nouvelle mise Ã  jour de Neon Drive ?", Foreground = Brushes.White, FontSize = 19, TextWrapping = TextWrapping.Wrap });
                sp.Children.Add(new TextBlock { Text = "Version " + v + " (tu as la " + Version + "). En cliquant sur Â« Oui Â», la page de tÃ©lÃ©chargement s'ouvre dans ton navigateur.", Foreground = new SolidColorBrush(Color.FromRgb(0xc9, 0xb8, 0xf0)), FontSize = 13, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 8, 0, 16) });
                var row = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right };
                Func<string, Color, Button> btn = (t, c) => new Button { Content = t, Width = 150, Height = 40, Margin = new Thickness(10, 0, 0, 0), FontSize = 15, FontWeight = FontWeights.SemiBold,
                    Foreground = Brushes.White, Background = new SolidColorBrush(Color.FromArgb(0x55, c.R, c.G, c.B)), BorderBrush = new SolidColorBrush(c), BorderThickness = new Thickness(2), Cursor = Cursors.Hand };
                var yes = btn("Oui, installer", cyan); var no = btn("Plus tard", neon);
                yes.Click += (s, e) => { Install(); ((TextBlock)sp.Children[2]).Text = "TÃ©lÃ©chargement et installation de la mise Ã  jourâ€¦ le fond d'Ã©cran va redÃ©marrer tout seul."; yes.IsEnabled = no.IsEnabled = false; var t = new DispatcherTimer { Interval = TimeSpan.FromSeconds(10) }; t.Tick += (a, b) => { t.Stop(); try { w.Close(); } catch { } }; t.Start(); };
                no.Click += (s, e) => { dismissed = latest; w.Close(); };
                row.Children.Add(yes); row.Children.Add(no); sp.Children.Add(row);
                w.Content = new Border { Child = sp, CornerRadius = new CornerRadius(10), BorderThickness = new Thickness(2), BorderBrush = new SolidColorBrush(neon),
                    Background = new SolidColorBrush(Color.FromArgb(0xF2, 0x14, 0x06, 0x22)), Effect = new DropShadowEffect { Color = neon, BlurRadius = 24, ShadowDepth = 0, Opacity = .7 } };
                w.Closed += (s, e) => popup = null;
                popup = w; w.Show(); w.Activate();
            }));
        }
        // on NE tÃ©lÃ©charge PAS et on NE lance PAS d'exÃ©cutable (ce serait vu comme un virus par Windows Defender) :
        // on ouvre simplement la page officielle des tÃ©lÃ©chargements dans le navigateur de l'utilisateur.
        // Â« Oui Â» : on tÃ©lÃ©charge l'installateur OFFICIEL du jeu (depuis sa page GitHub) et on le lance en mode
        // mise Ã  jour (il remplace l'ancienne version tout seul). C'est le jeu qui se met Ã  jour lui-mÃªme,
        // dÃ©clenchÃ© par le clic de l'utilisateur â€” pas un programme qui Ã©coute et exÃ©cute ce qu'on lui envoie.
        // Si le tÃ©lÃ©chargement Ã©choue, on ouvre simplement la page pour qu'il le fasse Ã  la main.
        public static string Install()
        {
            if (latest == null) return "{\"ok\":0}";
            if (state == "download" || state == "install") return "{\"ok\":1}";
            state = "download";
            new Thread(() =>
            {
                try
                {
                    System.Net.ServicePointManager.SecurityProtocol = System.Net.SecurityProtocolType.Tls12;
                    string dir = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "NeonArsenal", "maj");
                    Directory.CreateDirectory(dir);
                    string setup = System.IO.Path.Combine(dir, "NeonDrive-Setup.exe");
                    try { if (File.Exists(setup)) File.Delete(setup); } catch { }
                    string url = "https://github.com/" + Repo + "/releases/download/v" + latest + "/NeonDrive-Setup.exe";
                    using (var wc = new System.Net.WebClient()) { wc.Headers["User-Agent"] = "NeonDrive-Updater"; wc.DownloadFile(url, setup); }
                    var head = new byte[2]; using (var f = File.OpenRead(setup)) f.Read(head, 0, 2);
                    if (new FileInfo(setup).Length < 200000 || head[0] != (byte)'M' || head[1] != (byte)'Z') { OpenPage(); return; }
                    state = "install";
                    Process.Start(new ProcessStartInfo(setup, "/update") { UseShellExecute = true });
                }
                catch (Exception ex) { BoxWindow.Log("maj: " + ex.Message); OpenPage(); }
            }) { IsBackground = true }.Start();
            return "{\"ok\":1}";
        }
        static void OpenPage()
        {
            state = "page";
            try { Process.Start(new ProcessStartInfo("https://github.com/" + Repo + "/releases/latest") { UseShellExecute = true }); } catch { }
        }
    }

    // ------------------------------------------------------------------ DÃ©marrage
    public static class Program
    {
        [STAThread]
        public static void Main(string[] args)
        {
            if (args.Contains("--server-test")) { Settings.Load(); StateServer.Start(); Thread.Sleep(40000); return; }   // test du serveur seul
            bool created;
            using (var mutex = new Mutex(true, "NeonArsenal_SingleInstance", out created))
            {
                if (!created) return;
                Directory.CreateDirectory(System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "NeonArsenal"));
                var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
                app.DispatcherUnhandledException += (s, e) => { BoxWindow.Log("Erreur: " + e.Exception); e.Handled = true; };
                if (args.Contains("--update-test")) { Updater.Ask("9.9.9"); app.Run(); return; }          // aperÃ§u de la fenÃªtre de mise Ã  jour
                if (args.Contains("--calibrate")) { new CalibWindow().Show(); app.Run(); return; }
                if (args.Contains("--bench"))
                {
                    var t = Stopwatch.StartNew();
                    var l = Desktop.GetIcons();
                    BoxWindow.Log("BENCH " + l.Count + " icÃ´nes en " + t.ElapsedMilliseconds + " ms");
                    return;
                }
                app.SessionEnding += (s, e) => { BoxWindow.Quitting = true; BeepMute.Restore(); };   // ne jamais bloquer l'arrÃªt de Windows
                app.Exit += (s, e) => BeepMute.Restore();
                Settings.Load();
                StateServer.Start();
                Updater.Start();
                BeepMute.Restore();          // si la caisse avait Ã©tÃ© fermÃ©e pendant une partie
                new BoxWindow(args.Contains("--no-hide")).Show();
                app.Run();
            }
        }
    }

    // ------------------------------------------------------------------ ecrans : anime / fixe (mode "ecrans choisis")
    // Le choix est fait a l'installation et garde dans %LOCALAPPDATA%\NeonDrive\ecrans.json :
    // {"v":2,"seasons":false,"mode":"choix","anime":["MSI3BB9","NIT2380"],"fixe":["PSCCDD0"],"autres":"fixe"}
    // Les ecrans sont reconnus par leur identifiant materiel (pas par numero) : une tablette / un ecran virtuel
    // qui apparait ou disparait ne decale rien.
    static class Ecrans
    {
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct DD { public int cb; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string DeviceName; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceString; public int StateFlags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceID; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceKey; }
        [StructLayout(LayoutKind.Sequential)] struct RC { public int l, t, r, b; }
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct MI { public int cbSize; public RC rcMonitor; public RC rcWork; public int dwFlags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szDevice; }
        delegate bool MonProc(IntPtr h, IntPtr dc, ref RC r, IntPtr d);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplayDevices(string dev, int i, ref DD dd, int flags);
        [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MonProc cb, IntPtr d);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr h, ref MI mi);

        class Mon { public string Id, Gdi; public int X, Y, W, H; public bool Virtual, Full; }

        static List<Mon> List()
        {
            var adapters = new Dictionary<string, string>();
            for (int i = 0; i < 32; i++) { var a = new DD(); a.cb = Marshal.SizeOf(a); if (!EnumDisplayDevices(null, i, ref a, 0)) break; adapters[a.DeviceName ?? ""] = a.DeviceString ?? ""; }
            var list = new List<Mon>();
            MonProc cb = (IntPtr h, IntPtr dc, ref RC r, IntPtr d) =>
            {
                var mi = new MI(); mi.cbSize = Marshal.SizeOf(mi);
                if (!GetMonitorInfo(h, ref mi)) return true;
                var m = new Mon { Gdi = mi.szDevice ?? "", X = mi.rcMonitor.l, Y = mi.rcMonitor.t, W = mi.rcMonitor.r - mi.rcMonitor.l, H = mi.rcMonitor.b - mi.rcMonitor.t };
                var dd = new DD(); dd.cb = Marshal.SizeOf(dd); string id = "";
                if (EnumDisplayDevices(m.Gdi, 0, ref dd, 1) && dd.DeviceID != null) { var p = dd.DeviceID.Split('#'); if (p.Length > 1) id = p[1]; }
                if (id == "") id = m.Gdi.Replace(@"\\.\", "");
                string ad; adapters.TryGetValue(m.Gdi, out ad);
                m.Virtual = id.StartsWith("PSC") || (ad ?? "").IndexOf("virtual", StringComparison.OrdinalIgnoreCase) >= 0;
                m.Id = id; list.Add(m); return true;
            };
            try { EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, cb, IntPtr.Zero); } catch { }
            GC.KeepAlive(cb);
            var seen = new Dictionary<string, int>();                      // deux ecrans identiques : "ID", puis "ID#2"
            foreach (var m in list.OrderBy(x => x.Gdi.Length).ThenBy(x => x.Gdi, StringComparer.Ordinal))
            { int n; seen.TryGetValue(m.Id, out n); seen[m.Id] = n + 1; if (n > 0) m.Id += "#" + (n + 1); }
            return list;
        }

        static DateTime stamp = DateTime.MinValue.AddDays(1);
        static string mode = "tous", autres = "fixe";
        static HashSet<string> anime = new HashSet<string>(), fixe = new HashSet<string>();
        static HashSet<string> Ids(string json, string key)
        {
            var hs = new HashSet<string>();
            var m = System.Text.RegularExpressions.Regex.Match(json, "\"" + key + "\"\\s*:\\s*\\[([^\\]]*)\\]");
            if (m.Success) foreach (System.Text.RegularExpressions.Match s in System.Text.RegularExpressions.Regex.Matches(m.Groups[1].Value, "\"([^\"]+)\"")) hs.Add(s.Groups[1].Value);
            return hs;
        }
        static void Load()
        {
            string f = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "NeonDrive", "ecrans.json");
            DateTime t = File.Exists(f) ? File.GetLastWriteTimeUtc(f) : DateTime.MinValue;
            if (t == stamp) return;
            stamp = t; mode = "tous"; autres = "fixe"; anime = new HashSet<string>(); fixe = new HashSet<string>();
            try
            {
                if (!File.Exists(f)) return;
                string s = File.ReadAllText(f);
                var mm = System.Text.RegularExpressions.Regex.Match(s, "\"mode\"\\s*:\\s*\"(\\w+)\""); if (mm.Success) mode = mm.Groups[1].Value;
                var ma = System.Text.RegularExpressions.Regex.Match(s, "\"autres\"\\s*:\\s*\"(\\w+)\""); if (ma.Success) autres = ma.Groups[1].Value;
                anime = Ids(s, "anime"); fixe = Ids(s, "fixe");
            }
            catch { }
        }

        public static string Json()
        {
            List<Mon> l;
            try { Load(); l = List(); } catch { return "{\"mons\":[]}"; }
            if (l.Count == 0) return "{\"mons\":[]}";
            bool choix = mode == "choix";
            foreach (var m in l) m.Full = !choix || anime.Contains(m.Id) || (!fixe.Contains(m.Id) && autres != "fixe");
            if (!l.Any(m => m.Full)) foreach (var m in l) m.Full = true;     // jamais tout en fixe
            int x0 = l.Min(m => m.X), y0 = l.Min(m => m.Y), x1 = l.Max(m => m.X + m.W), y1 = l.Max(m => m.Y + m.H);
            var sb = new System.Text.StringBuilder();
            sb.Append("{\"mode\":\"").Append(choix ? "choix" : "tous").Append("\",\"vw\":").Append(x1 - x0).Append(",\"vh\":").Append(y1 - y0).Append(",\"mons\":[");
            for (int i = 0; i < l.Count; i++)
            {
                var m = l[i]; if (i > 0) sb.Append(',');
                sb.Append("{\"id\":\"").Append(m.Id.Replace("\\", "").Replace("\"", "")).Append("\",\"x\":").Append(m.X - x0).Append(",\"y\":").Append(m.Y - y0)
                  .Append(",\"w\":").Append(m.W).Append(",\"h\":").Append(m.H).Append(",\"full\":").Append(m.Full ? "true" : "false")
                  .Append(",\"virtuel\":").Append(m.Virtual ? "true" : "false").Append('}');
            }
            return sb.Append("]}").ToString();
        }
    }
}


















