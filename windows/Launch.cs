using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Diagnostics;
using System.Windows.Forms;
[assembly: AssemblyTitle("Pelagia")]
[assembly: AssemblyVersion("1.0.5.0")]
class Launch {
  static string Extract(string folder, string version) {
    using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload"))
    using(var zip=new ZipArchive(stream,ZipArchiveMode.Read))zip.ExtractToDirectory(folder);
    File.WriteAllText(Path.Combine(folder,"version.txt"),version);
    return folder;
  }
  static bool Ascii(string path) {
    foreach(char c in path) if(c>127)return false;
    return true;
  }
  static bool Writable(string dir) {
    try {
      string probe=Path.Combine(dir,"write.test");
      File.WriteAllText(probe,"1");
      File.Delete(probe);
      return true;
    } catch(Exception) { return false; }
  }
  // Reuse one stable app folder so camera allow-lists recognise the exe; rebuild it when the version changes.
  static string Stable(string dir, string version) {
    string live=Path.Combine(dir,"app");
    string staging=Path.Combine(dir,"app.tmp-"+Guid.NewGuid().ToString("N").Substring(0,8));
    try {
      string stamp=Path.Combine(live,"version.txt");
      if(File.Exists(stamp) && File.ReadAllText(stamp).Trim()==version && File.Exists(Path.Combine(live,"Pelagia.Viewer.exe")))
        return live;
      foreach(string old in Directory.GetDirectories(dir,"app.tmp*")) { try { Directory.Delete(old,true); } catch(Exception) {} }
      Directory.CreateDirectory(staging);
      Extract(staging,version);
      if(Directory.Exists(live))Directory.Delete(live,true);
      Directory.Move(staging,live);
      return live;
    } catch(Exception) {
      try { if(Directory.Exists(staging))Directory.Delete(staging,true); } catch(Exception) {}
      return null;
    }
  }
  // WebView2 camera capture fails when the app runs from some folders, so unpack under LOCALAPPDATA first.
  static string LaunchFrom(string dir, string version, out bool stable) {
    stable=false;
    Directory.CreateDirectory(dir);
    string live=Stable(dir,version);
    if(live!=null) { stable=true; return live; }
    string unique=Path.Combine(dir,"app-"+Guid.NewGuid().ToString("N"));
    return Extract(Directory.CreateDirectory(unique).FullName,version);
  }
  [STAThread] static int Main(string[] args) {
    string folder = null, log = args.Length == 2 && args[0]=="--smoke" ? Path.GetFullPath(args[1]) : null;
    bool stable = false;
    try {
      string home=log!=null ? Path.GetDirectoryName(log) : AppDomain.CurrentDomain.BaseDirectory;
      string version=Assembly.GetExecutingAssembly().GetName().Version.ToString();
      string local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
      Exception last=null;
      foreach(string root in new string[]{
        Path.Combine(local,"Pelagia"),
        Path.Combine(Path.GetTempPath(),"Pelagia"),
        Path.Combine(home,"PelagiaData")}) {
        try {
          if(!Writable(Directory.CreateDirectory(root).FullName)) { try{File.AppendAllText(Path.Combine(home,"pelagia-launch.log"),"not writable: "+root+"\r\n");}catch(Exception){} continue; }
          folder=LaunchFrom(root,version,out stable);
          try{File.AppendAllText(Path.Combine(home,"pelagia-launch.log"),"launched from: "+folder+"\r\n");}catch(Exception){}
          break;
        } catch(Exception ex) { last=ex; try{File.AppendAllText(Path.Combine(home,"pelagia-launch.log"),"failed: "+root+" -> "+ex.Message+"\r\n");}catch(Exception){} }
      }
      if(folder==null) throw last ?? new IOException("No writable data folder");
      var info=new ProcessStartInfo(Path.Combine(folder,"Pelagia.Viewer.exe"));
      info.UseShellExecute=false;info.WorkingDirectory=folder;
      if(log!=null)info.Arguments="--smoke \""+log+"\"";
      using(var child=Process.Start(info)){child.WaitForExit();return child.ExitCode;}
    } catch(Exception ex) {
      if(log!=null)File.WriteAllText(log,ex.ToString());
      else MessageBox.Show(ex.Message,"Pelagia");
      return 1;
    } finally {
      if(folder!=null && !stable)try{Directory.Delete(folder,true);}catch(IOException){}catch(UnauthorizedAccessException){}
    }
  }
}
