"""Build the local WebView client with JDK 17 and Android SDK build tools."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_STORED, ZIP_DEFLATED
import argparse, os, secrets, struct, subprocess, tempfile
root=Path(__file__).resolve().parents[1]
android=root/'android'
def run(*args):
    if Path(args[0]).stem=='aapt2':
        def relative(p):
            if isinstance(p,Path) and p.resolve().anchor==root.anchor:
                return os.path.relpath(p.resolve(),root)
            return str(p)
        subprocess.run([str(Path(args[0]).resolve())]+[relative(a) for a in args[1:]],cwd=root,check=True)
    else: subprocess.run([str(a) for a in args],check=True)

def assemble(base, dex, unsigned):
    # Store and align the resource table for Android 11+. No native libraries.
    with ZipFile(base) as inp, ZipFile(unsigned,'w') as out:
        for path in inp.namelist()+['classes.dex']:
            info=ZipInfo(path)
            info.compress_type=ZIP_DEFLATED
            if path=='resources.arsc':
                info.compress_type=ZIP_STORED
                size=(-(out.fp.tell()+30+len(path)))%4
                if size: info.extra=struct.pack('<HH',0xcafe,size)+bytes(size)
            out.writestr(info,dex.read_bytes() if path=='classes.dex' else inp.read(path))
def verify(apk):
    with ZipFile(apk) as z, open(apk,'rb') as stream:
        assert z.testzip() is None
        assert z.read('classes.dex').startswith(b'dex\n')
        for path in (root/'web').rglob('*'):
            if path.is_file(): assert z.read('assets/'+path.relative_to(root/'web').as_posix())==path.read_bytes(),path
        table=z.getinfo('resources.arsc')
        stream.seek(table.header_offset+26)
        assert table.compress_type==ZIP_STORED and (table.header_offset+30+sum(struct.unpack('<HH',stream.read(4))))%4==0
        print('Payload and alignment verified.',apk)
def main():
    sdk=Path(os.getenv('ANDROID_HOME',os.getenv('ANDROID_SDK_ROOT','sdk')))
    tools=sdk/'build-tools'/'35.0.0'
    parser=argparse.ArgumentParser()
    parser.add_argument('--platform',type=Path,default=sdk/'platforms'/'android-35'/'android.jar')
    parser.add_argument('--aapt',type=Path,default=tools/('aapt2.exe' if os.name=='nt' else 'aapt2'))
    parser.add_argument('--d8',type=Path,default=tools/'lib'/'d8.jar')
    parser.add_argument('--apksig',type=Path,default=tools/'lib'/'apksigner.jar')
    parser.add_argument('--keys',type=Path,required=True,help='Local private directory outside the source tree')
    args=parser.parse_args()
    private=args.keys.resolve()
    if private.is_relative_to(root): parser.error('Use a separate directory for signing keys')
    private.mkdir(mode=0o700,parents=True,exist_ok=True)
    store=private/'pelagia.p12'
    password=private/'password.txt'
    if not password.exists() and not store.exists():
        with password.open('x') as f: f.write(secrets.token_urlsafe(32))
        password.chmod(0o600)
    os.environ['PELAGIA_KEY_PASS']=password.read_text().strip()
    if not store.exists():
        run('keytool','-genkeypair','-keystore',store,'-alias','pelagia','-storetype','PKCS12',
            '-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=Pelagia Local',
            '-storepass:env','PELAGIA_KEY_PASS')
    for d in ('build','dist'):(root/d).mkdir(exist_ok=True)
    apk=root/'dist'/'Pelagia-Android.apk'
    with tempfile.TemporaryDirectory(dir=root/'build') as tmp:
        tmp=Path(tmp)
        classes=tmp/'classes'; classes.mkdir()
        dex=tmp/'dex'; dex.mkdir()
        run('javac','--release',8,'-encoding','UTF-8','-cp',args.platform,'-d',classes,android/'MainActivity.java')
        run('jar','cf',tmp/'activity.jar','-C',classes,'.')
        run('java','-cp',args.d8,'com.android.tools.r8.D8','--lib',args.platform,'--min-api',26,'--output',dex,tmp/'activity.jar')
        run(args.aapt,'compile','--dir',android/'res','-o',tmp/'res.zip')
        run(args.aapt,'link','-o',tmp/'raw.apk','-I',args.platform,'--manifest',android/'AndroidManifest.xml',
            '-A',root/'web','--min-sdk-version',26,'--target-sdk-version',35,tmp/'res.zip')
        assemble(tmp/'raw.apk',dex/'classes.dex',tmp/'unsigned.apk')
        run('javac','-cp',args.apksig,'-d',tmp,root/'tools'/'Sign.java')
        run('java','-cp',str(tmp)+os.pathsep+str(args.apksig),'Sign',store,tmp/'unsigned.apk',tmp/'signed.apk')
        verify(tmp/'signed.apk')
        (tmp/'signed.apk').replace(apk)
    run(args.aapt,'dump','badging',apk)
if __name__=='__main__':main()


