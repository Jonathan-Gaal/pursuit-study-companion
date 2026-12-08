using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class WindowsLauncher
{
    private const string AppName = "Pursuit Study Companion";
    private const string Url = "http://127.0.0.1:4783";

    [STAThread]
    private static void Main()
    {
        bool firstInstance;
        using (var reopen = new EventWaitHandle(false, EventResetMode.AutoReset,
            @"Local\PursuitStudyCompanion.Open", out firstInstance))
        {
            if (!firstInstance)
            {
                reopen.Set();
                return;
            }

            Application.EnableVisualStyles();
            using (var app = new CompanionApplication(reopen))
                Application.Run(app);
        }
    }

    private sealed class CompanionApplication : ApplicationContext
    {
        private readonly EventWaitHandle reopen;
        private readonly NotifyIcon tray;
        private readonly Icon icon;
        private readonly ContextMenuStrip menu = new ContextMenuStrip();
        private readonly System.Windows.Forms.Timer timer =
            new System.Windows.Forms.Timer { Interval = 500 };
        private readonly Form window;
        private readonly WebView2 dashboard;
        private Process server;
        private bool opening;
        private bool quitting;

        internal CompanionApplication(EventWaitHandle reopen)
        {
            this.reopen = reopen;
            icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            window = new Form
            {
                Text = AppName,
                Icon = icon,
                ClientSize = new Size(1160, 780),
                MinimumSize = new Size(640, 480),
                StartPosition = FormStartPosition.CenterScreen
            };
            dashboard = new WebView2 { Dock = DockStyle.Fill };
            window.Controls.Add(dashboard);
            window.FormClosed += (sender, args) => { if (!quitting) ExitThread(); };
            menu.Items.Add("Open Study Companion", null, (sender, args) => Open());
            menu.Items.Add("Quit Study Companion", null, (sender, args) => ExitThread());
            tray = new NotifyIcon
            {
                Icon = icon,
                Text = AppName,
                ContextMenuStrip = menu,
                Visible = true
            };
            tray.DoubleClick += (sender, args) => Open();
            timer.Tick += (sender, args) => { if (reopen.WaitOne(0)) Open(); };
            timer.Start();
            reopen.Set();
        }

        private async void Open()
        {
            if (opening || quitting) return;
            opening = true;
            window.Show();
            if (window.WindowState == FormWindowState.Minimized)
                window.WindowState = FormWindowState.Normal;
            window.Activate();
            try
            {
                if (!await IsReady())
                {
                    if (quitting) return;
                    if (server == null || server.HasExited)
                    {
                        if (server != null) server.Dispose();
                        var payload = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app");
                        var launch = new ProcessStartInfo(Path.Combine(payload, "node.exe"),
                            "--import tsx src/dashboard/server.ts")
                        {
                            WorkingDirectory = payload,
                            UseShellExecute = false,
                            CreateNoWindow = true
                        };
                        launch.EnvironmentVariables["PURSUIT_BUNDLED"] = "1";
                        launch.EnvironmentVariables["PURSUIT_DASHBOARD_PORT"] = "4783";
                        launch.EnvironmentVariables["NEXT_TELEMETRY_DISABLED"] = "1";
                        server = Process.Start(launch);
                    }

                    var startup = Stopwatch.StartNew();
                    while (!quitting && !server.HasExited && startup.Elapsed.TotalSeconds < 30)
                    {
                        if (await IsReady()) break;
                        await Task.Delay(500);
                    }
                    if (quitting) return;
                    if (!await IsReady())
                        throw new InvalidOperationException("The local app didn't start. Close any other copy and try again.");
                }

                if (!quitting) await ShowDashboard();
            }
            catch (Exception error)
            {
                if (!quitting)
                    MessageBox.Show(window, error.Message, AppName, MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
            finally
            {
                opening = false;
            }
        }

        private async Task ShowDashboard()
        {
            if (dashboard.CoreWebView2 != null) return;
            var appData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var webData = Path.Combine(appData, AppName, "WebView2");
            CoreWebView2Environment environment;
            try
            {
                environment = await CoreWebView2Environment.CreateAsync(null, webData);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                throw new InvalidOperationException(
                    "Microsoft Edge WebView2 Runtime is required. Run Study Companion Setup again to install it.");
            }

            if (quitting) return;
            await dashboard.EnsureCoreWebView2Async(environment);
            if (quitting) return;

            dashboard.CoreWebView2.NavigationStarting += (sender, args) =>
            {
                if (IsDashboardUrl(args.Uri)) return;
                args.Cancel = true;
                if (args.IsUserInitiated) OpenExternal(args.Uri);
            };
            dashboard.CoreWebView2.NewWindowRequested += (sender, args) =>
            {
                args.Handled = true;
                if (!args.IsUserInitiated) return;
                if (IsDashboardUrl(args.Uri))
                    dashboard.CoreWebView2.Navigate(args.Uri);
                else
                    OpenExternal(args.Uri);
            };
            dashboard.CoreWebView2.Navigate(Url);
        }

        private static bool IsDashboardUrl(string address)
        {
            Uri uri;
            return Uri.TryCreate(address, UriKind.Absolute, out uri) &&
                uri.Scheme == "http" && uri.Host == "127.0.0.1" && uri.Port == 4783;
        }

        private void OpenExternal(string address)
        {
            Uri uri;
            if (!Uri.TryCreate(address, UriKind.Absolute, out uri)) return;
            if (uri.Scheme != "http" && uri.Scheme != "https" && uri.Scheme != "obsidian") return;
            try
            {
                Process.Start(new ProcessStartInfo(address) { UseShellExecute = true });
            }
            catch (System.ComponentModel.Win32Exception)
            {
                MessageBox.Show(window, "Windows couldn't open that link.", AppName,
                    MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private static async Task<bool> IsReady()
        {
            var request = (HttpWebRequest)WebRequest.Create(Url + "/api/status");
            request.Proxy = null;
            request.AllowAutoRedirect = false;
            using (var timeout = new CancellationTokenSource(1000))
            using (timeout.Token.Register(request.Abort))
            {
                try
                {
                    using (var response = (HttpWebResponse)await request.GetResponseAsync())
                    using (var reader = new StreamReader(response.GetResponseStream()))
                    {
                        if (response.StatusCode != HttpStatusCode.OK) return false;
                        return (await reader.ReadToEndAsync()).Contains(
                            "\"app\":\"pursuit-study-companion\"");
                    }
                }
                catch (WebException)
                {
                    return false;
                }
                catch (IOException)
                {
                    return false;
                }
            }
        }

        protected override void ExitThreadCore()
        {
            quitting = true;
            timer.Stop();
            if (server != null)
            {
                try
                {
                    if (!server.HasExited) server.Kill();
                }
                catch (InvalidOperationException) { }
                server.Dispose();
            }
            tray.Visible = false;
            tray.Dispose();
            window.Dispose();
            icon.Dispose();
            menu.Dispose();
            timer.Dispose();
            base.ExitThreadCore();
        }
    }
}
