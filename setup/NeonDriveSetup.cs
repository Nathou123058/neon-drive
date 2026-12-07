// Neon Drive — installateur : fond d'écran animé (Lively Wallpaper) + caisse Neon Arsenal.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using System.Windows.Media.Effects;

namespace NeonDriveSetup
{
    public static class Program
    {
        [STAThread]
        public static void Main(string[] args)
        {
            var app = new Application();
            var w = new SetupWindow();
            if (args.Contains("/update")) w.AutoUpdate();          // lancé par la caisse : met à jour tout seul
            app.Run(w);
        }
    }

    class SetupWindow : Window
    {
        static readonly Color Cyan = Color.FromRgb(0, 229, 255), Violet = Color.FromRgb(176, 38, 255), Pink = Color.FromRgb(255, 43, 214);
        readonly CheckBox cbWall, cbBox, cbStart, cbScreens;
        readonly RadioButton rbNeon, rbSeasons;
        readonly TextBlock status;
        readonly Button install, uninstall;

        static string AppDir { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "NeonDrive"); } }
        static string LivelyData { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Lively Wallpaper"); } }
        static string WallDir { get { return Path.Combine(LivelyData, "Library", "wallpapers", "NeonDrive"); } }
        static string SeasonsDir { get { return Path.Combine(LivelyData, "Library", "wallpapers", "QuatreSaisons"); } }
        static string FixeDir { get { return Path.Combine(LivelyData, "Library", "wallpapers", "FondFixe"); } }
        static string ScreenCfgFile { get { return Path.Combine(AppDir, "ecrans.json"); } }
        bool useSeasons; bool updating; bool chooseScreens;
        static string StartupLnk { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup), "Neon Arsenal.lnk"); } }

        public SetupWindow()
        {
            Title = "Neon Drive — Installation";
            Width = 560; Height = 730; ResizeMode = ResizeMode.NoResize; WindowStartupLocation = WindowStartupLocation.CenterScreen;
            var bg = new LinearGradientBrush(Color.FromRgb(0x0b, 0x02, 0x20), Color.FromRgb(0x1d, 0x06, 0x3d), 90);
            Background = bg;
            FontFamily = new FontFamily("Bahnschrift, Segoe UI");

            var root = new StackPanel { Margin = new Thickness(32, 26, 32, 20) };
            var title = new TextBlock { Text = "NEON DRIVE", FontSize = 40, FontWeight = FontWeights.SemiBold,
                Foreground = new LinearGradientBrush(Violet, Cyan, 0),
                Effect = new DropShadowEffect { Color = Violet, BlurRadius = 22, ShadowDepth = 0, Opacity = .9 } };
            root.Children.Add(title);
            root.Children.Add(new TextBlock { Text = "Fonds d'écran animés  ·  caisse Arsenal pour les icônes", FontSize = 14,
                Foreground = new SolidColorBrush(Color.FromRgb(0xd9, 0xc8, 0xff)), Margin = new Thickness(2, 2, 0, 14) });
            root.Children.Add(new Border { Height = 2, Margin = new Thickness(0, 0, 0, 16), Background = new LinearGradientBrush(Pink, Cyan, 0) });

            cbWall = Check("Fond d'écran animé", "Installe Lively Wallpaper (gratuit) si besoin. Les deux fonds sont ajoutés, celui choisi est appliqué :");
            cbWall.Margin = new Thickness(0, 0, 0, 6);
            rbSeasons = Radio("Quatre Saisons", "Paysage doux qui change avec les saisons : bonshommes de neige, lapins, plage, citrouilles… tout s'attrape à la souris.");
            rbNeon = Radio("Neon Drive", "Ville cyberpunk néon, combats de sabres sur les toits, horloge HUD.");
            rbSeasons.IsChecked = true;
            var radios = new StackPanel { Margin = new Thickness(26, 0, 0, 10) };
            radios.Children.Add(rbSeasons); radios.Children.Add(rbNeon);
            cbScreens = Check("Mode « écrans choisis »",
                "Fond animé seulement sur les écrans que tu choisis. Les autres (tablette, écran virtuel, vidéoprojecteur…) ont un fond FIXE avec l'horloge. Choix gardé pour les mises à jour.");
            cbScreens.IsChecked = SavedMode() == "choix";
            ((TextBlock)((StackPanel)cbScreens.Content).Children[1]).Width = 410;
            radios.Children.Add(cbScreens);
            cbWall.Checked += (s, e) => radios.IsEnabled = true; cbWall.Unchecked += (s, e) => radios.IsEnabled = false;
            cbBox = Check("Caisse Arsenal",
                "Range les icônes du bureau. Double-clic sur la caisse : elles en sortent. Elles se rangent toutes seules après 5 min.");
            cbStart = Check("Lancer la caisse au démarrage de Windows", "Sinon elle ne revient pas après un redémarrage.");
            root.Children.Add(cbWall); root.Children.Add(radios); root.Children.Add(cbBox); root.Children.Add(cbStart);
            cbBox.Checked += (s, e) => { cbStart.IsEnabled = true; cbScreens.IsEnabled = true; };
            cbBox.Unchecked += (s, e) => { cbStart.IsEnabled = false; cbStart.IsChecked = false; cbScreens.IsEnabled = false; cbScreens.IsChecked = false; };   // le mode écrans passe par la caisse

            install = new Button { Content = "INSTALLER", Height = 48, FontSize = 18, FontWeight = FontWeights.SemiBold, Margin = new Thickness(0, 14, 0, 10),
                Foreground = Brushes.White, Background = new LinearGradientBrush(Violet, Color.FromRgb(0x5a, 0x10, 0xc0), 90),
                BorderBrush = new SolidColorBrush(Cyan), BorderThickness = new Thickness(1.5), Cursor = System.Windows.Input.Cursors.Hand,
                Effect = new DropShadowEffect { Color = Violet, BlurRadius = 18, ShadowDepth = 0, Opacity = .8 } };
            install.Click += async (s, e) => await Run(Install);
            root.Children.Add(install);

            status = new TextBlock { TextWrapping = TextWrapping.Wrap, FontSize = 13, MinHeight = 44, Foreground = new SolidColorBrush(Cyan) };
            root.Children.Add(status);

            uninstall = new Button { Content = "Tout désinstaller", HorizontalAlignment = HorizontalAlignment.Right, Padding = new Thickness(10, 3, 10, 3),
                Foreground = new SolidColorBrush(Color.FromRgb(0xb8, 0xa8, 0xe0)), Background = Brushes.Transparent, BorderBrush = new SolidColorBrush(Color.FromRgb(0x5a, 0x40, 0x90)) };
            uninstall.Click += async (s, e) => await Run(Uninstall);
            root.Children.Add(uninstall);
            Content = root;
        }

        CheckBox Check(string title, string sub)
        {
            var sp = new StackPanel();
            sp.Children.Add(new TextBlock { Text = title, FontSize = 15, Foreground = Brushes.White, FontWeight = FontWeights.SemiBold });
            sp.Children.Add(new TextBlock { Text = sub, FontSize = 12, TextWrapping = TextWrapping.Wrap, Width = 440, Foreground = new SolidColorBrush(Color.FromRgb(0xa9, 0x98, 0xd8)) });
            return new CheckBox { Content = sp, IsChecked = true, Margin = new Thickness(0, 0, 0, 12), VerticalContentAlignment = VerticalAlignment.Top };
        }

        RadioButton Radio(string title, string sub)
        {
            var sp = new StackPanel();
            sp.Children.Add(new TextBlock { Text = title, FontSize = 14, Foreground = Brushes.White, FontWeight = FontWeights.SemiBold });
            sp.Children.Add(new TextBlock { Text = sub, FontSize = 12, TextWrapping = TextWrapping.Wrap, Width = 410, Foreground = new SolidColorBrush(Color.FromRgb(0xa9, 0x98, 0xd8)) });
            return new RadioButton { Content = sp, GroupName = "wall", Margin = new Thickness(0, 0, 0, 8), VerticalContentAlignment = VerticalAlignment.Top };
        }

        void Say(string s) { Dispatcher.Invoke(() => status.Text = s); }

        // mise à jour automatique : on remplace l'ancienne version (fond d'écran + caisse) sans rien demander
        public void AutoUpdate()
        {
            Loaded += async (s, e) =>
            {
                install.IsEnabled = uninstall.IsEnabled = false; useSeasons = false; updating = true;
                Say("Mise à jour de Neon Drive…");
                try { await Task.Run(() => Install(true, true, File.Exists(StartupLnk))); Say("Mise à jour terminée ! Neon Drive est à jour."); }
                catch (Exception ex) { Say("Erreur pendant la mise à jour : " + ex.Message); }
                await Task.Delay(3000); Close();
            };
        }

        async Task Run(Action<bool, bool, bool> job)
        {
            bool w = cbWall.IsChecked == true, b = cbBox.IsChecked == true, st = cbStart.IsChecked == true;
            useSeasons = rbSeasons.IsChecked == true; updating = false; chooseScreens = cbScreens.IsChecked == true && b;
            install.IsEnabled = uninstall.IsEnabled = false;
            try { await Task.Run(() => job(w, b, st)); }
            catch (Exception ex) { Say("Erreur : " + ex.Message); }
            install.IsEnabled = uninstall.IsEnabled = true;
        }

        // ------------------------------------------------------------ installation
        void Install(bool wall, bool box, bool startup)
        {
            if (!wall && !box) { Say("Coche au moins une option."); return; }
            Directory.CreateDirectory(AppDir);

            if (box)
            {
                Say("Installation de la caisse Arsenal…");
                Kill("NeonArsenal");
                Extract("NeonArsenal.exe", Path.Combine(AppDir, "NeonArsenal.exe"));
                if (startup) CreateShortcut(StartupLnk, Path.Combine(AppDir, "NeonArsenal.exe"));
                else if (File.Exists(StartupLnk)) File.Delete(StartupLnk);
            }

            if (wall)
            {
                string lively = FindLively();
                if (lively == null)
                {
                    Say("Installation de Lively Wallpaper (gratuit, open source)… ça peut prendre 1 à 2 minutes.");
                    RunWait("winget", "install --id rocksdanister.LivelyWallpaper --exact --silent --accept-package-agreements --accept-source-agreements", 600000);
                    lively = FindLively();
                    if (lively == null)
                    {
                        Say("Impossible d'installer Lively automatiquement. Installe « Lively Wallpaper » (Microsoft Store ou GitHub), puis relance cet installateur.");
                        Process.Start(new ProcessStartInfo("https://github.com/rocksdanister/lively/releases") { UseShellExecute = true });
                        if (box) StartBox();
                        return;
                    }
                }
                // on REMPLACE l'ancienne version : on ferme le fond d'écran en cours, puis on efface les anciens fichiers
                if (Process.GetProcessesByName("Lively").Length > 0)
                {
                    Say("Fermeture de l'ancien fond d'écran…");
                    RunWait(lively, "closewp --monitor -1", 15000);
                    Thread.Sleep(3000);
                }
                foreach (var d in new[] { WallDir, SeasonsDir, FixeDir })
                    for (int t = 0; t < 5 && Directory.Exists(d); t++) { try { Directory.Delete(d, true); } catch { Thread.Sleep(1000); } }
                Say("Copie des fonds d'écran…");
                Directory.CreateDirectory(WallDir); Directory.CreateDirectory(SeasonsDir); Directory.CreateDirectory(FixeDir);
                foreach (var f in new[] { "index.html", "LivelyInfo.json", "LivelyProperties.json", "thumbnail.jpg" })
                {
                    Extract("wall." + f, Path.Combine(WallDir, f));
                    Extract("saisons." + f, Path.Combine(SeasonsDir, f));
                    Extract("fixe." + f, Path.Combine(FixeDir, f));
                }
                foreach (var res in Assembly.GetExecutingAssembly().GetManifestResourceNames())     // le jeu 3D (game-*.js)
                    if (res.StartsWith("wall.game-") || res == "wall.mqtt.min.js") Extract(res, Path.Combine(WallDir, res.Substring(5)));
                Extract("commun.ecrans.js", Path.Combine(WallDir, "ecrans.js"));                    // mode « écrans choisis »
                Extract("commun.ecrans.js", Path.Combine(SeasonsDir, "ecrans.js"));

                string settings = Path.Combine(LivelyData, "Settings.json");
                if (Process.GetProcessesByName("Lively").Length == 0)
                {
                    Say("Démarrage de Lively…");
                    Process.Start(new ProcessStartInfo(lively) { UseShellExecute = true });
                }
                for (int i = 0; i < 40 && !File.Exists(settings); i++) Thread.Sleep(500);

                // choix des écrans : fait à l'INSTALLATION (pas pendant les mises à jour), puis conservé.
                // Les écrans sont reconnus par leur identifiant (pas leur numéro) : une tablette ou un écran virtuel
                // qui va et vient ne décale rien. La page (ecrans.js) + la caisse appliquent le choix en direct.
                ScreenCfg cfg;
                if (updating) { cfg = LoadScreenCfg() ?? new ScreenCfg { Seasons = useSeasons }; }
                else
                {
                    cfg = new ScreenCfg { Seasons = useSeasons };
                    if (chooseScreens) { var old = LoadScreenCfg(); Dispatcher.Invoke(() => AskMonitors(cfg, old)); }
                }
                SaveScreenCfg(cfg);
                bool seas = cfg.Seasons;
                useSeasons = seas;                                                   // pour le message final
                try { File.WriteAllText(Path.Combine(FixeDir, "theme.txt"), seas ? "seasons" : "neon", new UTF8Encoding(false)); } catch { }

                string arrange = "1";                                                // toujours « étendu » : une seule scène sur les écrans animés
                if (File.Exists(settings))
                {
                    Say("Réglage de l'affichage…");
                    Thread.Sleep(1500);
                    foreach (var n in new[] { "Lively.UI.WinUI", "Lively" }) Kill(n);
                    Thread.Sleep(1500);
                    string json = File.ReadAllText(settings).TrimStart('﻿');
                    json = Regex.Replace(json, "\"WallpaperArrangement\"\\s*:\\s*\\d+", "\"WallpaperArrangement\": " + arrange);
                    File.WriteAllText(settings, json, new UTF8Encoding(false));
                    Process.Start(new ProcessStartInfo(lively) { UseShellExecute = true });
                    Thread.Sleep(5000);
                }
                Say("Application du fond d'écran…");
                Thread.Sleep(1500);
                RunWait(lively, "setwp --file \"" + (seas ? SeasonsDir : WallDir) + "\"", 20000);
            }

            if (box) StartBox();
            Say("Terminé ! " + (box ? "Double-clique sur la caisse ARSENAL pour sortir tes icônes. " : "") +
                (wall ? (useSeasons ? "Attrape les bonshommes de neige, le lapin, le ballon ou les citrouilles avec la souris, et clique dans le paysage !"
                                    : "Tu peux attraper les combattants sur les toits avec la souris.") : ""));
        }

        void StartBox()
        {
            var exe = Path.Combine(AppDir, "NeonArsenal.exe");
            if (File.Exists(exe)) Process.Start(new ProcessStartInfo(exe) { UseShellExecute = true, WorkingDirectory = AppDir });
        }

        // ------------------------------------------------------------ désinstallation
        void Uninstall(bool w, bool b, bool s)
        {
            Say("Désinstallation…");
            Kill("NeonArsenal");
            ShowDesktopIcons();
            try { if (File.Exists(StartupLnk)) File.Delete(StartupLnk); } catch { }
            try { if (Directory.Exists(AppDir)) Directory.Delete(AppDir, true); } catch { }
            string lively = FindLively();
            if (lively != null && (Directory.Exists(WallDir) || Directory.Exists(SeasonsDir)))
            {
                RunWait(lively, "closewp --monitor -1", 15000);
                Thread.Sleep(1500);
                try { if (Directory.Exists(WallDir)) Directory.Delete(WallDir, true); } catch { }
                try { if (Directory.Exists(SeasonsDir)) Directory.Delete(SeasonsDir, true); } catch { }
            }
            Say("Neon Drive est désinstallé et tes icônes sont revenues. (Lively Wallpaper reste installé : tu peux le désinstaller depuis les Paramètres Windows.)");
        }

        // ------------------------------------------------------------ outils
        // ------------------------------------------------------------ écrans
        // ecrans.json (v2) : {"v":2,"seasons":false,"mode":"choix","anime":["MSI3BB9"],"fixe":["PSCCDD0"],"autres":"fixe"}
        // mode "tous" = fond animé partout ; "choix" = animé seulement sur « anime », fixe ailleurs.
        // Les écrans sont reconnus par leur identifiant matériel (EDID), pas par leur numéro.
        class ScreenCfg
        {
            public bool Seasons; public string Mode = "tous", Autres = "fixe";
            public List<string> Anime = new List<string>(), Fixe = new List<string>();
        }
        class Mon { public string Id, Gdi, Name; public int X, Y, W, H; public bool Virtual, Primary; }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct DD { public int cb; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string DeviceName; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceString; public int StateFlags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceID; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceKey; }
        [StructLayout(LayoutKind.Sequential)] struct RECT { public int left, top, right, bottom; }
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct MI { public int cbSize; public RECT rcMonitor; public RECT rcWork; public int dwFlags; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szDevice; }
        delegate bool MonEnumProc(IntPtr h, IntPtr hdc, ref RECT r, IntPtr d);
        [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr clip, MonEnumProc cb, IntPtr data);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr h, ref MI mi);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool EnumDisplayDevices(string dev, int i, ref DD dd, int flags);
        [DllImport("user32.dll")] static extern int GetDisplayConfigBufferSizes(uint flags, out uint paths, out uint modes);
        [DllImport("user32.dll")] static extern int QueryDisplayConfig(uint flags, ref uint paths, IntPtr pathArr, ref uint modes, IntPtr modeArr, IntPtr topo);
        [DllImport("user32.dll")] static extern int DisplayConfigGetDeviceInfo(IntPtr packet);

        // écrans allumés, avec identifiant stable (même calcul que dans la caisse) et nom lisible
        static List<Mon> Monitors()
        {
            var adapters = new Dictionary<string, string>();
            for (int i = 0; i < 32; i++) { var a = new DD(); a.cb = Marshal.SizeOf(a); if (!EnumDisplayDevices(null, i, ref a, 0)) break; adapters[a.DeviceName ?? ""] = a.DeviceString ?? ""; }
            var names = FriendlyNames();
            var list = new List<Mon>();
            MonEnumProc cb = (IntPtr h, IntPtr hdc, ref RECT r, IntPtr d) =>
            {
                var mi = new MI(); mi.cbSize = Marshal.SizeOf(mi);
                if (!GetMonitorInfo(h, ref mi)) return true;
                var m = new Mon { Gdi = mi.szDevice ?? "", X = mi.rcMonitor.left, Y = mi.rcMonitor.top, W = mi.rcMonitor.right - mi.rcMonitor.left, H = mi.rcMonitor.bottom - mi.rcMonitor.top, Primary = (mi.dwFlags & 1) != 0 };
                var dd = new DD(); dd.cb = Marshal.SizeOf(dd); string id = "";
                if (EnumDisplayDevices(m.Gdi, 0, ref dd, 1) && dd.DeviceID != null) { var p = dd.DeviceID.Split('#'); if (p.Length > 1) id = p[1]; }
                if (id == "") id = m.Gdi.Replace("\\\\.\\", "");
                string ad; adapters.TryGetValue(m.Gdi, out ad);
                m.Virtual = id.StartsWith("PSC") || (ad ?? "").IndexOf("virtual", StringComparison.OrdinalIgnoreCase) >= 0;
                string nm; m.Name = names.TryGetValue(m.Gdi, out nm) && nm != "" ? nm : (m.Virtual ? "Écran virtuel" : id);
                m.Id = id; list.Add(m); return true;
            };
            try { EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, cb, IntPtr.Zero); } catch { }
            GC.KeepAlive(cb);
            var seen = new Dictionary<string, int>();                          // deux écrans identiques : "ID", puis "ID#2"
            foreach (var m in list.OrderBy(x => x.Gdi.Length).ThenBy(x => x.Gdi, StringComparer.Ordinal))
            { int n; seen.TryGetValue(m.Id, out n); seen[m.Id] = n + 1; if (n > 0) m.Id += "#" + (n + 1); }
            return list.OrderBy(x => x.X).ThenBy(x => x.Y).ToList();
        }

        // noms des écrans (EDID) via l'API CCD : « MSI G2412F », « N24F165 »…
        static Dictionary<string, string> FriendlyNames()
        {
            var res = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            uint np, nm;
            try { if (GetDisplayConfigBufferSizes(2, out np, out nm) != 0) return res; } catch { return res; }
            IntPtr paths = Marshal.AllocHGlobal((int)np * 72), modes = Marshal.AllocHGlobal((int)nm * 64);
            IntPtr src = Marshal.AllocHGlobal(84), tgt = Marshal.AllocHGlobal(420);
            try
            {
                if (QueryDisplayConfig(2, ref np, paths, ref nm, modes, IntPtr.Zero) != 0) return res;
                for (int i = 0; i < np; i++)
                {
                    IntPtr p = paths + i * 72;
                    for (int b = 0; b < 84; b++) Marshal.WriteByte(src, b, 0);
                    Marshal.WriteInt32(src, 0, 1); Marshal.WriteInt32(src, 4, 84);
                    Marshal.WriteInt64(src, 8, Marshal.ReadInt64(p, 0)); Marshal.WriteInt32(src, 16, Marshal.ReadInt32(p, 8));
                    if (DisplayConfigGetDeviceInfo(src) != 0) continue;
                    string gdi = Marshal.PtrToStringUni(src + 20);
                    for (int b = 0; b < 420; b++) Marshal.WriteByte(tgt, b, 0);
                    Marshal.WriteInt32(tgt, 0, 2); Marshal.WriteInt32(tgt, 4, 420);
                    Marshal.WriteInt64(tgt, 8, Marshal.ReadInt64(p, 20)); Marshal.WriteInt32(tgt, 16, Marshal.ReadInt32(p, 28));
                    if (DisplayConfigGetDeviceInfo(tgt) != 0) continue;
                    string name = Marshal.PtrToStringUni(tgt + 36);
                    if (!string.IsNullOrEmpty(gdi) && !string.IsNullOrEmpty(name)) res[gdi] = name;
                }
            }
            catch { }
            finally { Marshal.FreeHGlobal(paths); Marshal.FreeHGlobal(modes); Marshal.FreeHGlobal(src); Marshal.FreeHGlobal(tgt); }
            return res;
        }

        static string Q(IEnumerable<string> ids) { return string.Join(",", ids.Select(s => "\"" + s.Replace("\\", "").Replace("\"", "") + "\"")); }
        static void SaveScreenCfg(ScreenCfg c)
        {
            try
            {
                Directory.CreateDirectory(AppDir);
                string j = "{\"v\":2,\"seasons\":" + (c.Seasons ? "true" : "false") + ",\"mode\":\"" + c.Mode + "\",\"anime\":[" + Q(c.Anime) + "],\"fixe\":[" + Q(c.Fixe) + "],\"autres\":\"" + c.Autres + "\"}";
                File.WriteAllText(ScreenCfgFile, j, new UTF8Encoding(false));
            }
            catch { }
        }
        static List<string> Ids(string t, string key)
        {
            var l = new List<string>();
            var m = Regex.Match(t, "\"" + key + "\"\\s*:\\s*\\[([^\\]]*)\\]");
            if (m.Success) foreach (Match s in Regex.Matches(m.Groups[1].Value, "\"([^\"]+)\"")) l.Add(s.Groups[1].Value);
            return l;
        }
        static ScreenCfg LoadScreenCfg()
        {
            try
            {
                if (!File.Exists(ScreenCfgFile)) return null;
                string t = File.ReadAllText(ScreenCfgFile);
                var c = new ScreenCfg { Seasons = Regex.IsMatch(t, "\"seasons\"\\s*:\\s*true") };
                var mm = Regex.Match(t, "\"mode\"\\s*:\\s*\"(\\w+)\"");
                if (mm.Success)
                {
                    c.Mode = mm.Groups[1].Value;
                    var ma = Regex.Match(t, "\"autres\"\\s*:\\s*\"(\\w+)\""); if (ma.Success) c.Autres = ma.Groups[1].Value;
                    c.Anime = Ids(t, "anime"); c.Fixe = Ids(t, "fixe");
                    return c;
                }
                // ancien format (v2.17) : "full":[true,false…] par numéro d'écran -> converti en identifiants
                var m = Regex.Match(t, "\"full\"\\s*:\\s*\\[([^\\]]*)\\]");
                if (m.Success)
                {
                    var parts = m.Groups[1].Value.Split(',').Select(s => s.Trim()).Where(s => s != "").ToArray();
                    if (parts.Any(s => !s.StartsWith("t")))
                    {
                        var raw = new List<string>();      // ordre d'origine (EnumDisplayMonitors), comme en v2.17
                        var mons = Monitors();
                        var order = new List<RECT>();
                        try { EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr h, IntPtr hdc, ref RECT r, IntPtr d) => { order.Add(r); return true; }, IntPtr.Zero); } catch { }
                        for (int i = 0; i < order.Count && i < parts.Length; i++)
                        {
                            var mon = mons.FirstOrDefault(x => x.X == order[i].left && x.Y == order[i].top);
                            if (mon == null) continue;
                            if (parts[i].StartsWith("t")) c.Anime.Add(mon.Id); else c.Fixe.Add(mon.Id);
                        }
                        if (c.Anime.Count > 0) c.Mode = "choix";
                    }
                }
                return c;
            }
            catch { return null; }
        }
        static string SavedMode() { var c = LoadScreenCfg(); return c == null ? "tous" : c.Mode; }

        // fenêtre « quels écrans ? » (installation manuelle seulement)
        void AskMonitors(ScreenCfg cfg, ScreenCfg old)
        {
            var mons = Monitors();
            int n = mons.Count;
            var dlg = new Window { Title = "Neon Drive — Écrans", Width = 520, SizeToContent = SizeToContent.Height, ResizeMode = ResizeMode.NoResize, WindowStartupLocation = WindowStartupLocation.CenterOwner, Owner = this, Background = new SolidColorBrush(Color.FromRgb(0x10, 0x05, 0x28)), FontFamily = new FontFamily("Bahnschrift, Segoe UI") };
            var sub = new SolidColorBrush(Color.FromRgb(0xa9, 0x98, 0xd8));
            var sp = new StackPanel { Margin = new Thickness(22) };
            sp.Children.Add(new TextBlock { Text = "Sur quels écrans mettre le fond ANIMÉ ?", Foreground = Brushes.White, FontSize = 16, FontWeight = FontWeights.SemiBold, TextWrapping = TextWrapping.Wrap });
            sp.Children.Add(new TextBlock { Text = "Les écrans cochés partagent une seule scène animée. Les autres ont un fond FIXE assorti (avec l'horloge). Ce choix est gardé : les mises à jour ne redemandent rien.", Foreground = sub, FontSize = 12, TextWrapping = TextWrapping.Wrap, Margin = new Thickness(0, 4, 0, 12) });
            var boxes = new CheckBox[n];
            for (int i = 0; i < n; i++)
            {
                var m = mons[i];
                bool on = old != null && old.Mode == "choix" ? (old.Anime.Contains(m.Id) || (!old.Fixe.Contains(m.Id) && !m.Virtual && old.Autres != "fixe")) : !m.Virtual;
                var lab = new StackPanel();
                lab.Children.Add(new TextBlock { Text = m.Name, Foreground = Brushes.White, FontSize = 14, FontWeight = FontWeights.SemiBold });
                lab.Children.Add(new TextBlock { Text = m.W + "×" + m.H + (m.Primary ? "  ·  principal" : "") + (m.Virtual ? "  ·  virtuel (tablette…)" : ""), Foreground = sub, FontSize = 12 });
                boxes[i] = new CheckBox { Content = lab, IsChecked = on, Margin = new Thickness(0, 5, 0, 5), VerticalContentAlignment = VerticalAlignment.Center };
                sp.Children.Add(boxes[i]);
            }
            var later = new CheckBox { IsChecked = old == null || old.Autres == "fixe", Margin = new Thickness(0, 12, 0, 0),
                Content = new TextBlock { Text = "Écrans branchés plus tard (tablette, vidéoprojecteur…) : fond fixe", Foreground = sub, FontSize = 12, TextWrapping = TextWrapping.Wrap, Width = 420 } };
            sp.Children.Add(later);
            var ok = new Button { Content = "Valider", Height = 40, Margin = new Thickness(0, 14, 0, 0), Foreground = Brushes.White, Background = new SolidColorBrush(Color.FromRgb(0x5a, 0x10, 0xc0)), BorderBrush = new SolidColorBrush(Color.FromRgb(0, 229, 255)), BorderThickness = new Thickness(1.5), Cursor = System.Windows.Input.Cursors.Hand };
            ok.Click += (s, e) => dlg.DialogResult = true;
            sp.Children.Add(ok); dlg.Content = sp;
            bool done = dlg.ShowDialog() == true;
            cfg.Mode = "choix"; cfg.Autres = later.IsChecked == true ? "fixe" : "anime";
            for (int i = 0; i < n; i++)
            {
                bool on = done ? boxes[i].IsChecked == true : !mons[i].Virtual;     // fenêtre fermée : réglage conseillé
                (on ? cfg.Anime : cfg.Fixe).Add(mons[i].Id);
            }
            if (old != null)                                                        // écrans absents aujourd'hui : on garde leur ancien choix
            {
                foreach (var id in old.Anime) if (!cfg.Anime.Contains(id) && !cfg.Fixe.Contains(id)) cfg.Anime.Add(id);
                foreach (var id in old.Fixe) if (!cfg.Anime.Contains(id) && !cfg.Fixe.Contains(id)) cfg.Fixe.Add(id);
            }
            if (cfg.Anime.Count == 0 && n > 0) { cfg.Anime.Add(mons[0].Id); cfg.Fixe.Remove(mons[0].Id); }   // au moins un écran animé
        }

        static string FindLively()
        {
            var cands = new[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Lively Wallpaper", "Lively.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "Lively Wallpaper", "Lively.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Lively Wallpaper", "Lively.exe")
            };
            return cands.FirstOrDefault(File.Exists);
        }

        static void Extract(string res, string dest)
        {
            using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(res))
            using (var f = File.Create(dest)) s.CopyTo(f);
        }

        static void Kill(string name)
        {
            foreach (var p in Process.GetProcessesByName(name)) { try { p.Kill(); p.WaitForExit(3000); } catch { } }
        }

        static void RunWait(string exe, string args, int ms)
        {
            try
            {
                var p = Process.Start(new ProcessStartInfo(exe, args) { UseShellExecute = false, CreateNoWindow = true });
                if (p != null) p.WaitForExit(ms);
            }
            catch { }
        }

        static void CreateShortcut(string lnk, string target)
        {
            var t = Type.GetTypeFromProgID("WScript.Shell");
            object sh = Activator.CreateInstance(t);
            object sc = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { lnk });
            var st = sc.GetType();
            st.InvokeMember("TargetPath", BindingFlags.SetProperty, null, sc, new object[] { target });
            st.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, sc, new object[] { Path.GetDirectoryName(target) });
            st.InvokeMember("Save", BindingFlags.InvokeMethod, null, sc, null);
        }

        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string n);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string n);
        [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
        static void ShowDesktopIcons()
        {
            IntPtr dv = FindWindowEx(FindWindow("Progman", null), IntPtr.Zero, "SHELLDLL_DefView", null);
            IntPtr lv = FindWindowEx(dv, IntPtr.Zero, "SysListView32", null);
            if (lv != IntPtr.Zero) ShowWindow(lv, 8);
        }
    }
}
