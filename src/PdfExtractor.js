import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';

const html = `<!doctype html><html><head><meta charset="utf-8">
<script src="${PDFJS}/pdf.min.js"></script></head><body><script>
pdfjsLib.GlobalWorkerOptions.workerSrc = '${PDFJS}/pdf.worker.min.js';
const send = m => window.ReactNativeWebView.postMessage(JSON.stringify(m));
window.extract = async b64 => {
  try {
    const raw = atob(b64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
    const meta = await pdf.getMetadata().catch(() => ({}));
    const pages = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      let out = '', lastY = null, lastH = 10;
      for (const it of items) {
        const y = it.transform[5], h = Math.abs(it.transform[3]) || lastH;
        if (lastY !== null && Math.abs(y - lastY) > 1) out += Math.abs(y - lastY) > h * 1.6 ? '\\n\\n' : '\\n';
        out += it.str;
        lastY = y; lastH = h;
      }
      pages.push(out);
      if (n % 10 === 0) send({ progress: n / pdf.numPages });
    }
    send({ text: pages.join('\\n\\n'), pages: pdf.numPages, title: meta.info?.Title || '', author: meta.info?.Author || '' });
  } catch (e) {
    send({ error: String(e.message || e) });
  }
};
send({ ready: true });
</script></body></html>`;

export default function PdfExtractor({ base64, onDone, onProgress }) {
  const view = useRef(null);
  return (
    <View style={styles.hidden} pointerEvents="none">
      <WebView
        ref={view}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost/' }}
        onMessage={e => {
          const msg = JSON.parse(e.nativeEvent.data);
          if (msg.ready) view.current?.injectJavaScript(`window.extract(${JSON.stringify(base64)}); true;`);
          else if (msg.progress != null) onProgress?.(msg.progress);
          else onDone(msg);
        }}
        onError={() => onDone({ error: 'Could not load the PDF reader' })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
