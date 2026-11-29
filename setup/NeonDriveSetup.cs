// Neon Drive — installateur : fond d'écran animé (Lively Wallpaper) + caisse Neon Arsenal.
using System;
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
        readonly CheckBox cbWall, cbBox, cbStart;
        readonly RadioButton rbNeon, rbSeasons;
        readonly TextBlock status;
        readonly Button install, uninstall;

        static string AppDir { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "NeonDrive"); } }
        static string LivelyData { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Lively Wallpaper"); } }
        static string WallDir { get { return Path.Combine(LivelyData, "Library", "wallpapers", "NeonDrive"); } }
        static string SeasonsDir { get { return Path.Combine(LivelyData, "Library", "wallpapers", "QuatreSaisons"); } }
        bool useSeasons;
        static string StartupLnk { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup), "Neon Arsenal.lnk"); } }

        public SetupWindow()
        {
            Title = "Neon Drive — Installation";
            Width = 560; Height = 640; ResizeMode = ResizeMode.NoResize; WindowStartupLocation = WindowStartupLocation.CenterScreen;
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
            cbWall.Checked += (s, e) => radios.IsEnabled = true; cbWall.Unchecked += (s, e) => radios.IsEnabled = false;
            cbBox = Check("Caisse Arsenal",
                "Range les icônes du bureau. Double-clic sur la caisse : elles en sortent. Elles se rangent toutes seules après 5 min.");
            cbStart = Check("Lancer la caisse au démarrage de Windows", "Sinon elle ne revient pas après un redémarrage.");
            root.Children.Add(cbWall); root.Children.Add(radios); root.Children.Add(cbBox); root.Children.Add(cbStart);
            cbBox.Checked += (s, e) => cbStart.IsEnabled = true;
            cbBox.Unchecked += (s, e) => { cbStart.IsEnabled = false; cbStart.IsChecked = false; };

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
                install.IsEnabled = uninstall.IsEnabled = false; useSeasons = false;
                Say("Mise à jour de Neon Drive…");
                try { await Task.Run(() => Install(true, true, File.Exists(StartupLnk))); Say("Mise à jour terminée ! Neon Drive est à jour."); }
                catch (Exception ex) { Say("Erreur pendant la mise à jour : " + ex.Message); }
                await Task.Delay(3000); Close();
            };
        }

        async Task Run(Action<bool, bool, bool> job)
        {
            bool w = cbWall.IsChecked == true, b = cbBox.IsChecked == true, st = cbStart.IsChecked == true;
            useSeasons = rbSeasons.IsChecked == true;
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
                foreach (var d in new[] { WallDir, SeasonsDir })
                    for (int t = 0; t < 5 && Directory.Exists(d); t++) { try { Directory.Delete(d, true); } catch { Thread.Sleep(1000); } }
                Say("Copie des fonds d'écran…");
                Directory.CreateDirectory(WallDir); Directory.CreateDirectory(SeasonsDir);
                foreach (var f in new[] { "index.html", "LivelyInfo.json", "LivelyProperties.json", "thumbnail.jpg" })
                {
                    Extract("wall." + f, Path.Combine(WallDir, f));
                    Extract("saisons." + f, Path.Combine(SeasonsDir, f));
                }
                foreach (var res in Assembly.GetExecutingAssembly().GetManifestResourceNames())     // le jeu 3D (game-*.js)
                    if (res.StartsWith("wall.game-") || res == "wall.mqtt.min.js") Extract(res, Path.Combine(WallDir, res.Substring(5)));

                string settings = Path.Combine(LivelyData, "Settings.json");
                if (Process.GetProcessesByName("Lively").Length == 0)
                {
                    Say("Démarrage de Lively…");
                    Process.Start(new ProcessStartInfo(lively) { UseShellExecute = true });
                }
                for (int i = 0; i < 40 && !File.Exists(settings); i++) Thread.Sleep(500);

                // 2 écrans ou plus : une seule image étendue sur tous les écrans
                if (SystemParameters.VirtualScreenWidth > SystemParameters.PrimaryScreenWidth * 1.5 && File.Exists(settings))
                {
                    Say("Réglage du mode « étendu » sur tous tes écrans…");
                    Thread.Sleep(2000);
                    foreach (var n in new[] { "Lively.UI.WinUI", "Lively" }) Kill(n);
                    Thread.Sleep(1500);
                    string json = File.ReadAllText(settings).TrimStart('﻿');
                    json = Regex.Replace(json, "\"WallpaperArrangement\"\\s*:\\s*\\d+", "\"WallpaperArrangement\": 1");
                    File.WriteAllText(settings, json, new UTF8Encoding(false));
                    Process.Start(new ProcessStartInfo(lively) { UseShellExecute = true });
                    Thread.Sleep(5000);
                }
                Say("Application du fond d'écran…");
                Thread.Sleep(1500);
                RunWait(lively, "setwp --file \"" + (useSeasons ? SeasonsDir : WallDir) + "\"", 20000);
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
