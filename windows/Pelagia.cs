using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Drawing;
using System.Diagnostics;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Pelagia")]
[assembly: AssemblyVersion("1.0.2.0")]
static class Program {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    internal static string profile, report;    internal static void Fail(Exception e) {
        Environment.ExitCode = 1;
        if (report != null) File.WriteAllText(report, e.ToString());
        else MessageBox.Show("Pelagia could not start. Check Microsoft Edge WebView2 Runtime.\r\n\r\n" + e.Message, "Pelagia");
    }
    [STAThread]
    static void Main(string[] args) {
        if (args.Length == 2 && args[0] == "--smoke") report = Path.GetFullPath(args[1]);
        try {
            SetProcessDPIAware();
            string dir = AppDomain.CurrentDomain.BaseDirectory;
            profile = Path.GetFullPath(Path.Combine(dir,".."));
            Application.EnableVisualStyles();
            using (var form = new Viewer(Path.Combine(dir,"web"))) Application.Run(form);
        } catch(Exception e){Fail(e);}
    }
}
sealed class Viewer : Form {
    const string Host = "app.pelagia.local";
    const string Home = "https://" + Host + "/index.html";
    readonly WebView2 web = new WebView2();
    readonly string assets;
    static bool Trusted(Uri uri){return uri!=null && uri.Scheme=="https" && uri.Host==Host && uri.IsDefaultPort;}
    static bool OpenCameraSettings() {
        try { Process.Start(new ProcessStartInfo("ms-settings:privacy-webcam"){UseShellExecute=true}); return true; }
        catch(Exception) { return false; }
    }
    public Viewer(string path) {
        assets = path;
        Text = "Pelagia   /   Silent Night";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1366,860);
        MinimumSize = new Size(680,460);
        BackColor=Color.FromArgb(3,6,16);
        if (Program.report == null) WindowState = FormWindowState.Maximized;
        else { Opacity=0;ShowInTaskbar=false; }
        web.Dock = DockStyle.Fill;
        web.DefaultBackgroundColor = BackColor;
        Controls.Add(web);
        Shown += Init;
    }
    async void Init(object sender, EventArgs eventArgs) {
        try {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.profile,"WebView"));
            await web.EnsureCoreWebView2Async(env);
            if(IsDisposed)return;
            var core=web.CoreWebView2;
            core.SetVirtualHostNameToFolderMapping(Host, assets, CoreWebView2HostResourceAccessKind.DenyCors);
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.NavigationStarting += (o,a) => {a.Cancel = a.Uri != Home;};
            core.NewWindowRequested += (o,a) => {a.Handled=true;};
            core.PermissionRequested += (o,a) => {
                Uri origin, page;
                bool allowed = Program.report==null && !IsDisposed && Visible &&
                    a.PermissionKind==CoreWebView2PermissionKind.Camera &&
                    Uri.TryCreate(a.Uri,UriKind.Absolute,out origin) && Trusted(origin) &&
                    Uri.TryCreate(core.Source,UriKind.Absolute,out page) && Trusted(page);
                a.State=allowed ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
                a.SavesInProfile=false;
            };
            core.WebMessageReceived += (o,a) => {
                Uri source;
                if(Program.report!=null || IsDisposed || !Uri.TryCreate(a.Source,UriKind.Absolute,out source) || !Trusted(source)) return;
                string message;
                try { message=a.TryGetWebMessageAsString(); } catch(Exception) { return; }
                if(message!="camera-settings") return;
                DialogResult answer=MessageBox.Show(this,
                    "Camera access is blocked. In Windows Settings > Privacy & security > Camera, turn on camera access for desktop apps; if you use security software camera protection, allow Pelagia there too. Demo works without a camera.\n\nOpen Windows camera settings now?",
                    "Pelagia",MessageBoxButtons.YesNo,MessageBoxIcon.Question);
                if(answer!=DialogResult.Yes) return;
                if(!OpenCameraSettings()) MessageBox.Show(this,
                    "Windows Settings could not be opened. Open Settings > Privacy & security > Camera and turn on camera access for desktop apps, then tap Enable camera again.",
                    "Pelagia",MessageBoxButtons.OK,MessageBoxIcon.Information);
            };
            await core.AddScriptToExecuteOnDocumentCreatedAsync("window.PELAGIA_APP=true");
            if(Program.report!=null)core.NavigationCompleted+=Smoke;
            core.Navigate(Home);
        } catch(Exception e) { Program.Fail(e);Close(); }
    }
    async void Smoke(object sender, CoreWebView2NavigationCompletedEventArgs a) {
        try {
            if(!a.IsSuccess)throw new Exception("Navigation: "+a.WebErrorStatus);
            var core=web.CoreWebView2;
            var first=await core.ExecuteScriptAsync(@"(()=>{
                window.checkWorker='waiting';
                document.querySelector('#demo').click();
                const w=new Worker('worker.js');
                w.onmessage=async ({data:d})=>{
                  if(d.type==='ready'){
                    const frame=await createImageBitmap(new ImageData(256,256));
                    w.postMessage({frame,t:80},[frame]);
                  }else{window.checkWorker=d.message||d.type;w.terminate()}
                };
                w.onerror=e=>window.checkWorker='error '+e.message;
                w.postMessage({type:'init'});
                return [pelagia.state(),isSecureContext,!!navigator.mediaDevices];
            })()");
            string result="";
            for(int i=0;i<22;i++) {
                await Task.Delay(500);
                result=await core.ExecuteScriptAsync("[pelagia.state(),window.checkWorker,document.getElementById('handStatus').textContent]");
                if(i>=7 && !result.Contains("waiting")) break;
            }
            File.WriteAllText(Program.report,first+Environment.NewLine+result);
            if(!result.Contains("\"hand\"") || !result.Contains("\"formed\":1") || !first.Contains("true,true")) Environment.ExitCode=2;
            using(var file=File.Create(Program.report+".png"))
                await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,file);
        } catch(Exception e) { Program.Fail(e); }
        Close();
    }
}


