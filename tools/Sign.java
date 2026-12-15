import java.io.*;
import java.util.*;
import java.security.*;
import java.security.cert.X509Certificate;
import com.android.apksig.*;

public final class Sign {
    public static void main(String[] args) throws Exception {
        char[] pass = System.getenv("PELAGIA_KEY_PASS").toCharArray();
        KeyStore store = KeyStore.getInstance("PKCS12");
        try(InputStream in = new FileInputStream(args[0])) {store.load(in, pass);}
        PrivateKey key = (PrivateKey) store.getKey("pelagia", pass);
        X509Certificate cert=(X509Certificate)store.getCertificate("pelagia");
        Arrays.fill(pass,'\0');
        ApkSigner.SignerConfig config=new ApkSigner.SignerConfig.Builder("pelagia",key,Collections.singletonList(cert)).build();
        File apk=new File(args[2]);
        new ApkSigner.Builder(Collections.singletonList(config))
            .setInputApk(new File(args[1])).setOutputApk(apk).setMinSdkVersion(26)
            .setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(true)
            .setV4SigningEnabled(false).build().sign();
        ApkVerifier.Result result=new ApkVerifier.Builder(apk).build().verify();
        System.out.println("Signature OK="+result.isVerified()+" V1="+result.isVerifiedUsingV1Scheme()
            +" V2="+result.isVerifiedUsingV2Scheme()+" V3="+result.isVerifiedUsingV3Scheme());
        if (!result.isVerified() || !result.isVerifiedUsingV2Scheme() || !result.isVerifiedUsingV3Scheme())
            throw new IllegalStateException(result.getErrors().toString());
    }
}

