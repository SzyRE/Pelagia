using System;
using System.IO;
using System.IO.Compression;
using System.Drawing;
using System.Diagnostics;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Pelagia Setup")]
[assembly: AssemblyVersion("1.0.5.0")]
static class SetupProgram {
  [STAThread] static int Main(string[] args) {
    Application.EnableVisualStyles();
    if(args.Length>0 && args[0]=="--uninstall") {
      var f=new UninstallForm();Application.Run(f);return 0;
    }
    if(args.Length>0 && args[0]=="--silent") {
      string log=args.Length>1?args[1]:"";
      try {
        string app=Files.Install();
        if(log.Length>0)File.WriteAllText(log,"installed\r\n"+app+"\r\nwebview2="+Files.HasWebView2());
        return 0;
      } catch(Exception ex) {
        if(log.Length>0)File.WriteAllText(log,"failed\r\n"+ex);
        return 1;
      }
    }
    var form=new InstallForm();Application.Run(form);return 0;
  }
}
static class Files {
  static string resolvedRoot;
  public static string LocalRoot {
    get {
      string o=Environment.GetEnvironmentVariable("PELAGIA_INSTALL_ROOT");
      if(!string.IsNullOrEmpty(o))return o;
      if(resolvedRoot!=null)return resolvedRoot;
      string local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
      string best=null;
      foreach(string name in new[]{"Pelagia","Pelagia-App"}) {
        string dir=Path.Combine(local,name);
        try {
          Directory.CreateDirectory(dir);
          string probe=Path.Combine(dir,"write.test");
          File.WriteAllText(probe,"1");
          File.Delete(probe);
          best=dir;break;
        } catch(Exception) {}
      }
      if(best==null)best=Path.Combine(local,"Pelagia");
      resolvedRoot=best;
      return best;
    }
  }
  public static string AppDir { get { return Path.Combine(LocalRoot,"app"); } }
  public static string Viewer { get { return Path.Combine(AppDir,"Pelagia.Viewer.exe"); } }
  public static string Version { get { return Assembly.GetExecutingAssembly().GetName().Version.ToString(); } }
  public static bool HasWebView2() {
    foreach(var hive in new[]{RegistryHive.CurrentUser,RegistryHive.LocalMachine}) {
      foreach(var view in new[]{RegistryView.Registry64,RegistryView.Registry32}) {
        try {
          using(var root=RegistryKey.OpenBaseKey(hive,view))
          using(var k=root.OpenSubKey(@"SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}")) {
            if(k==null)continue;
            var pv=k.GetValue("pv") as string;
            if(!string.IsNullOrEmpty(pv) && pv!="0.0.0.0")return true;
          }
        } catch(Exception) {}
      }
    }
    return false;
  }
  public static void ExtractPayload(string dir) {
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload"))
    using(var zip=new ZipArchive(stream,ZipArchiveMode.Read)) {
      zip.ExtractToDirectory(dir);
    }
  }
  static void Shortcut(string link,string target,string args,string workDir,string desc) {
    Type shell=Type.GetTypeFromProgID("WScript.Shell");
    if(shell==null)return;
    object sh=Activator.CreateInstance(shell);
    object sc=shell.InvokeMember("CreateShortcut",BindingFlags.InvokeMethod,null,sh,new object[]{link});
    Type t=sc.GetType();
    t.InvokeMember("TargetPath",BindingFlags.SetProperty,null,sc,new object[]{target});
    t.InvokeMember("Arguments",BindingFlags.SetProperty,null,sc,new object[]{args});
    t.InvokeMember("WorkingDirectory",BindingFlags.SetProperty,null,sc,new object[]{workDir});
    t.InvokeMember("Description",BindingFlags.SetProperty,null,sc,new object[]{desc});
    t.InvokeMember("IconLocation",BindingFlags.SetProperty,null,sc,new object[]{target+",0"});
    t.InvokeMember("Save",BindingFlags.InvokeMethod,null,sc,null);
  }
  public static string[] CreateShortcuts() {
    string desktop=Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
    string start=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Pelagia");
    Directory.CreateDirectory(start);
    string lnk1=Path.Combine(desktop,"Pelagia.lnk");
    string lnk2=Path.Combine(start,"Pelagia.lnk");
    Shortcut(lnk1,Viewer,"",AppDir,"Pelagia · Silent Night");
    Shortcut(lnk2,Viewer,"",AppDir,"Pelagia · Silent Night");
    return new[]{lnk1,lnk2,start};
  }
  public static void RegisterUninstall() {
    using(var k=Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Pelagia")) {
      k.SetValue("DisplayName","Pelagia · Silent Night");
      k.SetValue("DisplayVersion",Version);
      k.SetValue("Publisher","Pelagia");
      k.SetValue("InstallLocation",AppDir);
      k.SetValue("DisplayIcon",Viewer+",0");
      k.SetValue("UninstallString","\""+Path.Combine(AppDir,"Pelagia-Setup.exe")+"\" --uninstall");
      k.SetValue("NoModify",1,RegistryValueKind.DWord);
      k.SetValue("NoRepair",1,RegistryValueKind.DWord);
      try {
        long total=0;
        foreach(var fi in new DirectoryInfo(AppDir).EnumerateFiles("*",SearchOption.AllDirectories)) total+=fi.Length;
        k.SetValue("EstimatedSize",(int)(total/1024),RegistryValueKind.DWord);
      } catch(Exception) {}
    }
  }
  static void StopRunning() {
    foreach(string name in new[]{"Pelagia.Viewer","Pelagia-Windows-x64"}) {
      foreach(var proc in Process.GetProcessesByName(name)) {
        try { proc.Kill(); proc.WaitForExit(1500); } catch(Exception) {}
      }
    }
  }
  static void ReplaceApp(string app,string staging) {
    Exception last=null;
    for(int attempt=0;attempt<4;attempt++) {
      try {
        if(Directory.Exists(app))Directory.Delete(app,true);
        Directory.Move(staging,app);
        return;
      } catch(Exception ex) {
        last=ex;
        StopRunning();
        System.Threading.Thread.Sleep(500);
      }
    }
    throw new IOException("Cannot replace "+app,last);
  }
  public static string Install() {
    string root=LocalRoot;
    Directory.CreateDirectory(root);
    foreach(string old in Directory.GetDirectories(root,"app.tmp*")) {
      try { Directory.Delete(old,true); } catch(Exception) {}
    }
    string staging=Path.Combine(root,"app.tmp-"+Guid.NewGuid().ToString("N").Substring(0,8)), app=AppDir;
    try {
      Directory.CreateDirectory(staging);
      ExtractPayload(staging);
      File.WriteAllText(Path.Combine(staging,"version.txt"),Version);
      ReplaceApp(app,staging);
    } catch(Exception) {
      try { if(Directory.Exists(staging))Directory.Delete(staging,true); } catch(Exception) {}
      throw;
    }
    try { File.Copy(Application.ExecutablePath,Path.Combine(app,"Pelagia-Setup.exe"),true); } catch(Exception) {}
    try { CreateShortcuts(); } catch(Exception) {}
    try { RegisterUninstall(); } catch(Exception) {}
    return app;
  }
}

sealed class InstallForm : Form {
  readonly Label status=new Label();
  readonly Button install=new Button(), close=new Button(), webview=new Button();
  readonly CheckBox launch=new CheckBox();
  readonly ProgressBar bar=new ProgressBar();

  public InstallForm() {
    Text="Pelagia Setup · 安装 Pelagia";
    ClientSize=new Size(560,330);
    FormBorderStyle=FormBorderStyle.FixedDialog;
    MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;
    BackColor=Color.FromArgb(7,12,28);ForeColor=Color.FromArgb(214,236,255);
    Font=new Font("Segoe UI",9.5f);
    var title=new Label { Text="Pelagia · Silent Night", Font=new Font("Segoe UI Semibold",17f), ForeColor=Color.FromArgb(140,226,255), AutoSize=true, Location=new Point(28,22) };
    var sub=new Label {
      Text="Offline particle Christmas tree with hand gestures.\r\n离线粒子圣诞树 · 手势交互 · 本机运行不上传",
      AutoSize=true, Location=new Point(30,64), ForeColor=Color.FromArgb(160,196,224) };
    var where=new Label {
      Text="Install to / 安装位置：\r\n"+Files.AppDir+"\r\n（该位置用于正常打开摄像头；安装会创建桌面与开始菜单快捷方式，并登记卸载项）",
      AutoSize=false, Size=new Size(500,66), Location=new Point(30,110), ForeColor=Color.FromArgb(150,182,212) };
    var ver=new Label { Text="Version 版本 "+Files.Version, AutoSize=true, Location=new Point(30,186), ForeColor=Color.FromArgb(130,160,190) };
    bar.Location=new Point(30,222);bar.Size=new Size(500,8);bar.Style=ProgressBarStyle.Continuous;bar.Value=0;
    status.Location=new Point(30,238);status.Size=new Size(500,22);status.Text="Ready · 准备就绪";
    webview.Text="安装完成后请更新 WebView2";webview.Location=new Point(30,200);webview.Size=new Size(0,0);webview.Visible=false;
    launch.Text="Install and launch / 安装后立即启动 Pelagia";launch.Checked=true;launch.AutoSize=true;launch.Location=new Point(30,266);
    install.Text="Install / 安装";install.Location=new Point(360,296);install.Size=new Size(110,28);
    close.Text="Exit / 退出";close.Location=new Point(478,296);close.Size=new Size(72,28);
    Controls.AddRange(new Control[]{title,sub,where,ver,webview,bar,status,launch,install,close});
    if(!Files.HasWebView2()) {
      var warn=new Label {
        Text="未检测到 Microsoft Edge WebView2 Runtime，安装后需要联网安装它（Win10/11 通常已自带）。",
        AutoSize=false, Size=new Size(500,20), Location=new Point(30,246), ForeColor=Color.FromArgb(255,196,120) };
      Controls.Add(warn);
      webview.Visible=true;webview.Location=new Point(366,64);webview.Size=new Size(146,26);webview.Text="获取 WebView2";
      webview.Click+=(s,e)=>{ try { Process.Start(new ProcessStartInfo("https://go.microsoft.com/fwlink/p/?LinkId=2124703"){UseShellExecute=true}); } catch(Exception) {} };
    }
    install.Click+=OnInstall;
    close.Click+=(s,e)=>Close();
  }
  void OnInstall(object sender,EventArgs e) {
    install.Enabled=false;close.Enabled=false;bar.Value=10;status.Text="Installing files · 正在复制文件…";Refresh();
    try {
      status.Text="Installing files · 正在复制文件…";Refresh();
      string app=Files.Install();
      bar.Value=80;status.Text="Creating shortcuts · 正在创建快捷方式…";Refresh();
      bar.Value=100;
      status.Text="Installed · 安装完成："+app;
      status.ForeColor=Color.FromArgb(140,255,220);
      Refresh();
      if(launch.Checked) {
        try { Process.Start(new ProcessStartInfo(Files.Viewer){WorkingDirectory=Files.AppDir,UseShellExecute=false}); } catch(Exception) {}
      }
      MessageBox.Show(this,"Pelagia 已安装完成。\r\n\r\n已创建：桌面快捷方式、开始菜单快捷方式\r\n可在 设置 → 应用 中卸载。\r\n\r\nPelagia is installed. Desktop and Start Menu shortcuts were created.","Pelagia Setup",MessageBoxButtons.OK,MessageBoxIcon.Information);
      Application.Exit();
    } catch(Exception ex) {
      bar.Value=0;status.Text="Install failed · 安装失败";status.ForeColor=Color.FromArgb(255,150,150);
      install.Enabled=true;close.Enabled=true;
      MessageBox.Show(this,"安装失败 / Install failed:\r\n\r\n"+ex.Message,"Pelagia Setup",MessageBoxButtons.OK,MessageBoxIcon.Error);
    }
  }
}

sealed class UninstallForm : Form {
  public UninstallForm() {
    Text="Pelagia Uninstall · 卸载 Pelagia";
    ClientSize=new Size(460,190);
    FormBorderStyle=FormBorderStyle.FixedDialog;MaximizeBox=false;StartPosition=FormStartPosition.CenterScreen;
    BackColor=Color.FromArgb(7,12,28);ForeColor=Color.FromArgb(214,236,255);
    var msg=new Label { Text="确定卸载 Pelagia 吗？将删除程序文件和快捷方式，保留 WebView2 运行时。\r\nUninstall Pelagia and its shortcuts?", AutoSize=false, Size=new Size(410,52), Location=new Point(24,24) };
    var yes=new Button { Text="Uninstall / 卸载", Location=new Point(220,120), Size=new Size(120,30) };
    var no=new Button { Text="Cancel / 取消", Location=new Point(348,120), Size=new Size(90,30) };
    Controls.AddRange(new Control[]{msg,yes,no});
    no.Click+=(s,e)=>Close();
    yes.Click+=(s,e)=>{
      try {
        foreach(var p in Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Pelagia")==null ? new RegistryKey[0] : new[]{Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Pelagia")}) { p.Dispose(); }
      } catch(Exception) {}
      try { Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\Pelagia",false); } catch(Exception) {}
      try { File.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"Pelagia.lnk")); } catch(Exception) {}
      try { Directory.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs),"Pelagia"),true); } catch(Exception) {}
      try { foreach(var p in Process.GetProcessesByName("Pelagia.Viewer")) { try { p.Kill(); } catch(Exception) {} } } catch(Exception) {}
      string root=Files.LocalRoot;
      string temp=Path.Combine(Path.GetTempPath(),"pelagia-uninstall.cmd");
      try {
        File.WriteAllText(temp,"@echo off\r\nping 127.0.0.1 -n 3 >nul\r\nrmdir /s /q \""+root+"\"\r\ndel /f /q \"%~f0\"\r\n");
        Process.Start(new ProcessStartInfo("cmd.exe","/c \""+temp+"\""){CreateNoWindow=true,UseShellExecute=false,WindowStyle=ProcessWindowStyle.Hidden});
      } catch(Exception) {}
      MessageBox.Show("Pelagia 已卸载。\r\nPelagia has been removed.","Pelagia Uninstall",MessageBoxButtons.OK,MessageBoxIcon.Information);
      Close();
    };
  }
}
