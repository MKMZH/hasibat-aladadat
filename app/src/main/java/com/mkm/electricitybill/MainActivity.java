package com.mkm.electricitybill;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.KeyguardManager;
import android.content.*;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.util.Base64;
import android.view.Gravity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.text.InputType;
import android.view.View;
import android.view.WindowManager;
import android.webkit.*;
import android.widget.*;
import androidx.core.content.FileProvider;
import androidx.core.view.*;
import androidx.core.graphics.Insets;
import java.io.*;

public class MainActivity extends Activity {
  // عنوان داخلي فقط: كل الملفات تنقرأ من داخل التطبيق
  private static final String HOST = "app.electricitybill.local";
  private static final int PICK = 1;
  private WebView web;
  private FrameLayout root;
  private ValueCallback<Uri[]> picker;
  private Uri camera;
  private LinearLayout cover;
  private boolean unlocked, asking, away;
  private long leftAt;

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
    root = new FrameLayout(this);
    root.setBackgroundColor(0xFF080D1C);
    web = new WebView(this);
    web.setBackgroundColor(Color.TRANSPARENT);
    web.setDefaultFocusHighlightEnabled(false);
    root.addView(web, new FrameLayout.LayoutParams(-1, -1));
    setContentView(root);
    ViewCompat.setOnApplyWindowInsetsListener(root, (v, in) -> {
      Insets i = in.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
      v.setPadding(i.left, i.top, i.right, i.bottom);
      return WindowInsetsCompat.CONSUMED;
    });

    WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), root);
    bars.setAppearanceLightStatusBars(false); bars.setAppearanceLightNavigationBars(false);
    buildCover();

    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(true);
    web.addJavascriptInterface(new Bridge(), "AndroidApp");
    web.setWebViewClient(new Client());
    web.setWebChromeClient(new Chrome());
    web.loadUrl("https://" + HOST + "/index.html");
  }

  // ---- القفل ----
  private SharedPreferences prefs() { return getSharedPreferences("app", MODE_PRIVATE); }
  private boolean locked() { return prefs().getBoolean("lock", false) && getSystemService(KeyguardManager.class).isDeviceSecure(); }
  private void buildCover() {
    cover = new LinearLayout(this);
    cover.setOrientation(LinearLayout.VERTICAL); cover.setGravity(Gravity.CENTER);
    cover.setBackgroundColor(0xFF080D1C); cover.setClickable(true);
    ImageView icon = new ImageView(this); icon.setImageResource(R.mipmap.ic_launcher);
    float d = getResources().getDisplayMetrics().density;
    cover.addView(icon, new LinearLayout.LayoutParams((int) (88 * d), (int) (88 * d)));
    Button b = new Button(this); b.setText("افتح التطبيق"); b.setAllCaps(false); b.setTextSize(17); b.setTextColor(0xFF0B1020);
    android.graphics.drawable.GradientDrawable g = new android.graphics.drawable.GradientDrawable();
    g.setColor(0xFFFFD60A); g.setCornerRadius(14 * d); b.setBackground(g); b.setStateListAnimator(null);
    LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams((int) (200 * d), (int) (52 * d)); lp.topMargin = (int) (32 * d);
    cover.addView(b, lp); b.setOnClickListener(v -> askUnlock());
    cover.setVisibility(View.GONE);
    root.addView(cover, new FrameLayout.LayoutParams(-1, -1));
    hideRecents();
  }
  private void hideRecents() { if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(!prefs().getBoolean("lock", false)); }
  private void setCovered(boolean on) {
    cover.setVisibility(on ? View.VISIBLE : View.GONE);
    web.setVisibility(on ? View.INVISIBLE : View.VISIBLE);
  }
  @Override protected void onStart() {
    super.onStart();
    // الرجوع السريع من الكاميرا أو المشاركة ما يطلب البصمة مرة ثانية
    if (away && SystemClock.elapsedRealtime() - leftAt > 60_000) unlocked = false;
    away = false;
    boolean need = locked() && !unlocked;
    setCovered(need);
    if (need) askUnlock();
  }
  @Override protected void onStop() { super.onStop(); away = true; leftAt = SystemClock.elapsedRealtime(); }
  private void askUnlock() {
    if (asking) return;
    asking = true;
    BiometricPrompt.Builder b = new BiometricPrompt.Builder(this).setTitle("افتح " + getString(R.string.app_name));
    if (Build.VERSION.SDK_INT >= 30) b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL);
    else b.setDeviceCredentialAllowed(true);
    b.build().authenticate(new CancellationSignal(), getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
      @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) { asking = false; unlocked = true; setCovered(false); }
      @Override public void onAuthenticationError(int code, CharSequence m) { asking = false; }
    });
  }

  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (i.getBooleanExtra("new", false)) web.evaluateJavascript("__new()", null); }

  @SuppressWarnings("deprecation")
  @Override public void onBackPressed() {
    if (cover.getVisibility() == View.VISIBLE) { moveTaskToBack(true); return; }
    web.evaluateJavascript("window.__back ? __back() : false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
  }

  @Override protected void onDestroy() { root.removeAllViews(); web.destroy(); super.onDestroy(); }

  @Override protected void onActivityResult(int req, int res, Intent data) {
    if (req != PICK || picker == null) return;
    Uri u = null;
    if (res == RESULT_OK) u = data != null && data.getData() != null ? data.getData() : camera;
    picker.onReceiveValue(u == null ? null : new Uri[]{u});
    picker = null; camera = null;
  }

  private File photo(String id) {
    if (!id.matches("m[0-9]+")) throw new IllegalArgumentException(id);
    File d = new File(getFilesDir(), "photos"); d.mkdirs();
    return new File(d, id + ".jpg");
  }
  private Uri shared(File f) { return FileProvider.getUriForFile(this, "com.mkm.electricitybill.files", f); }
  private File shareDir() { File d = new File(getCacheDir(), "share"); d.mkdirs(); return d; }

  @Override public void onRequestPermissionsResult(int req, String[] p, int[] r) {
    if (req == 2 && r.length > 0 && r[0] != android.content.pm.PackageManager.PERMISSION_GRANTED) toast("التنبيه ما يظهر إلا إذا سمحت بالإشعارات من إعدادات الجوال");
  }

  private void open(Intent i, String missing) {
    try { startActivity(i); } catch (ActivityNotFoundException e) { toast(missing); }
  }
  private void toast(String t) { Toast.makeText(this, t, Toast.LENGTH_LONG).show(); }

  private class Client extends WebViewClient {
    @Override public void onPageFinished(WebView v, String u) {
      if (getIntent().getBooleanExtra("new", false)) { getIntent().removeExtra("new"); v.evaluateJavascript("__new()", null); }
    }
    @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
      if (!HOST.equals(r.getUrl().getHost())) return null;
      String p = r.getUrl().getPath().substring(1);
      String type = p.endsWith(".html") ? "text/html" : p.endsWith(".js") ? "text/javascript" : p.endsWith(".css") ? "text/css" : p.endsWith(".jpg") ? "image/jpeg" : p.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
      try { return new WebResourceResponse(type, type.startsWith("text") ? "utf-8" : null, p.startsWith("photos/") ? new FileInputStream(photo(p.substring(7, p.length() - 4))) : getAssets().open(p)); }
      catch (IOException | RuntimeException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0])); }
    }
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
      Uri u = r.getUrl();
      if (HOST.equals(u.getHost())) return false;
      boolean mail = "mailto".equals(u.getScheme());
      open(new Intent(mail ? Intent.ACTION_SENDTO : Intent.ACTION_VIEW, u), mail ? "ما لقيت تطبيق بريد في الجوال" : "ما لقيت تطبيق يفتح الرابط");
      return true;
    }
  }

  private class Chrome extends WebChromeClient {
    private void ask(String msg, View box, Runnable ok, Runnable no) {
      AlertDialog.Builder b = new AlertDialog.Builder(MainActivity.this).setMessage(msg)
          .setPositiveButton("موافق", (d, w) -> ok.run()).setOnCancelListener(d -> no.run());
      if (no != ok) b.setNegativeButton("إلغاء", (d, w) -> no.run());
      if (box != null) b.setView(box);
      AlertDialog d = b.create();
      d.getWindow().getDecorView().setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
      if (box != null) d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE);
      d.show();
    }
    @Override public boolean onJsAlert(WebView v, String u, String m, JsResult r) { Runnable ok = r::confirm; ask(m, null, ok, ok); return true; }
    @Override public boolean onJsConfirm(WebView v, String u, String m, JsResult r) { ask(m, null, r::confirm, r::cancel); return true; }
    @Override public boolean onJsPrompt(WebView v, String u, String m, String def, JsPromptResult r) {
      EditText e = new EditText(MainActivity.this);
      e.setSingleLine(true);
      if (def != null && def.matches("[0-9.]+")) e.setInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);
      e.setText(def); e.selectAll();
      FrameLayout f = new FrameLayout(MainActivity.this);
      int p = (int) (20 * getResources().getDisplayMetrics().density);
      f.setPadding(p, 0, p, 0); f.addView(e);
      ask(m, f, () -> r.confirm(e.getText().toString()), r::cancel);
      e.requestFocus();
      return true;
    }
    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
      if (picker != null) picker.onReceiveValue(null);
      picker = cb; camera = null;
      if (p.getAcceptTypes().length > 0 && p.getAcceptTypes()[0].startsWith("image/")) {
        camera = shared(new File(shareDir(), "meter.jpg"));
        Intent cam = new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, camera)
            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        cam.setClipData(ClipData.newRawUri("", camera));
        Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
        Intent both = Intent.createChooser(pick, "صورة العداد").putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
        try { startActivityForResult(both, PICK); }
        catch (ActivityNotFoundException e) { picker = null; cb.onReceiveValue(null); }
        return true;
      }
      // */* لأن بعض مدراء الملفات ما يعرفون نوع JSON
      Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
      try { startActivityForResult(i, PICK); }
      catch (ActivityNotFoundException e) { picker = null; cb.onReceiveValue(null); }
      return true;
    }
  }

  private class Bridge {
    @JavascriptInterface public void copy(String t) {
      runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("", t)));
    }
    @JavascriptInterface public void shareText(String t, String title) {
      Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t);
      runOnUiThread(() -> startActivity(Intent.createChooser(i, title)));
    }
    @JavascriptInterface public void openUrl(String u) {
      runOnUiThread(() -> open(new Intent(Intent.ACTION_VIEW, Uri.parse(u)), "ما لقيت تطبيق يفتح الرابط"));
    }
    @JavascriptInterface public void shareData(String name, String mime, String b64) {
      try {
        File f = new File(shareDir(), new File(name).getName());
        try (OutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(b64, Base64.DEFAULT)); }
        Uri u = shared(f);
        Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri("", u));
        runOnUiThread(() -> startActivity(Intent.createChooser(i, null)));
      } catch (IOException e) { runOnUiThread(() -> toast("تعذرت مشاركة الملف")); }
    }
    @JavascriptInterface public void saveData(String name, String mime, String b64) {
      ContentValues c = new ContentValues();
      c.put(MediaStore.Downloads.DISPLAY_NAME, name);
      c.put(MediaStore.Downloads.MIME_TYPE, mime);
      c.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
      String msg = "تعذر حفظ الملف";
      try {
        Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, c);
        try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(Base64.decode(b64, Base64.DEFAULT)); }
        msg = "انحفظ الملف في مجلد التنزيلات";
      } catch (Exception ignored) { }
      String m = msg;
      runOnUiThread(() -> toast(m));
    }
    @JavascriptInterface public boolean savePhoto(String id, String b64) {
      try (OutputStream o = new FileOutputStream(photo(id))) { o.write(Base64.decode(b64, Base64.DEFAULT)); return true; }
      catch (IOException | RuntimeException e) { return false; }
    }
    @JavascriptInterface public void deletePhoto(String id) { try { photo(id).delete(); } catch (RuntimeException ignored) { } }
    @JavascriptInterface public boolean lock(boolean on) {
      if (on && !getSystemService(KeyguardManager.class).isDeviceSecure()) return false;
      prefs().edit().putBoolean("lock", on).apply();
      runOnUiThread(() -> { unlocked = true; hideRecents(); });
      return true;
    }
    @JavascriptInterface public void reminder(boolean on, int day, int hour) {
      prefs().edit().putBoolean("remind", on).putInt("day", day).putInt("hour", hour).apply();
      Reminder.schedule(MainActivity.this);
      if (on && Build.VERSION.SDK_INT >= 33) runOnUiThread(() -> requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 2));
    }
  }
}
