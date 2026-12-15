"""Compile the portable x64 app. Pass the WebView2 NuGet package or download the pinned version."""
from pathlib import Path
import hashlib, subprocess, os, sys, zipfile, urllib.request
root=Path(__file__).resolve().parents[1]
work=root/'build'/'win'
work.mkdir(parents=True,exist_ok=True)
(root/'dist').mkdir(exist_ok=True)
pkg=Path(sys.argv[1]) if len(sys.argv)>1 else work/'wv2.nupkg'
if not pkg.exists():
    urllib.request.urlretrieve('https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg',pkg)
assert hashlib.sha256(pkg.read_bytes()).hexdigest()=='ef128016dd1e51c59178c827ed5b8aa3322c57afa8675d930f8109505542ad74'
dll=['Microsoft.Web.WebView2.'+n+'.dll' for n in ('Core','WinForms')]
with zipfile.ZipFile(pkg) as z:
    for name in dll: (work/name).write_bytes(z.read('lib/net462/'+name))
    (work/'WebView2Loader.dll').write_bytes(z.read('runtimes/win-x64/native/WebView2Loader.dll'))
    (work/'WebView2-LICENSE.txt').write_bytes(z.read('LICENSE.txt'))
csc=Path(os.environ['WINDIR'])/'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
def compile_app(src,output,extra):
    subprocess.run([csc,'/nologo','/optimize+','/target:winexe','/platform:x64','/out:'+str(output),
        '/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll',*extra,root/'windows'/src],cwd=work,check=True)
compile_app('Pelagia.cs','Pelagia.Viewer.exe',['/reference:'+d for d in dll])
with zipfile.ZipFile(work/'payload.zip','w',zipfile.ZIP_DEFLATED) as z:
    for f in dll+['WebView2Loader.dll','WebView2-LICENSE.txt','Pelagia.Viewer.exe']: z.write(work/f,f)
    for f in (root/'web').rglob('*'):
        if f.is_file(): z.write(f,f.relative_to(root))
compile_app('Launch.cs',root/'dist'/'Pelagia-Windows-x64.exe',['/resource:payload.zip,payload'])
compile_app('Setup.cs',root/'dist'/'Pelagia-Setup-x64.exe',['/resource:payload.zip,payload'])

