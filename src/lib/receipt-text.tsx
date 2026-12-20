import { File } from "expo-file-system";
import { useRef, useState } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { UploadFile } from "./api/client";

const TIME_LIMIT_MS = 45_000;
// Matches the backend limit for receipt_text.
const MAX_TEXT_LENGTH = 10_000;
const CDN = "https://cdn.jsdelivr.net/npm";

/**
 * The same reader as on the website, in an unseen page. Only its program and
 * language files are downloaded; the photo is read on the phone.
 */
const page = `<!doctype html><html><head><meta charset="utf-8"></head><body>
<script src="${CDN}/tesseract.js@7.0.0/dist/tesseract.min.js"></script>
<script>
const send = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message));
window.readPhoto = async (source) => {
  let worker;
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    worker = await Tesseract.createWorker(["eng", "khm"], Tesseract.OEM.LSTM_ONLY, {
      workerPath: "${CDN}/tesseract.js@7.0.0/dist/worker.min.js",
      corePath: "${CDN}/tesseract.js-core@7.0.0",
    });
    await worker.setParameters({ tessedit_pageseg_mode: Tesseract.PSM.SINGLE_COLUMN });
    const { data } = await worker.recognize(canvas);
    send({ text: data.text });
  } catch (error) {
    send({ text: "", error: String(error) });
  } finally {
    if (worker) await worker.terminate();
  }
};
send({ ready: typeof Tesseract !== "undefined" });
</script></body></html>`;

/**
 * Reads the text in a receipt photo on the phone. Gives an empty text when it
 * cannot, so the server can try to read the photo instead. `reader` has to be
 * on the screen while reading.
 */
export function useReceiptReader() {
  const [source, setSource] = useState<string | null>(null);
  const webView = useRef<WebView<object>>(null);
  const finish = useRef<((text: string) => void) | null>(null);

  async function read(file: UploadFile): Promise<string> {
    if (!file.type.startsWith("image/")) return "";
    try {
      const photo = `data:${file.type};base64,${await new File(file.uri).base64()}`;
      const text = await new Promise<string>((resolve) => {
        const timer = setTimeout(() => resolve(""), TIME_LIMIT_MS);
        finish.current = (result) => {
          clearTimeout(timer);
          resolve(result);
        };
        setSource(photo);
      });
      return text.trim().slice(0, MAX_TEXT_LENGTH);
    } catch {
      return "";
    } finally {
      finish.current = null;
      setSource(null);
    }
  }

  function receive(event: WebViewMessageEvent) {
    const message = JSON.parse(event.nativeEvent.data) as { ready?: boolean; text?: string; error?: string };
    if (message.ready) webView.current?.injectJavaScript(`window.readPhoto(${JSON.stringify(source)}); true;`);
    else finish.current?.(message.text ?? "");
  }

  const reader = source && (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}>
      <WebView<object> ref={webView} originWhitelist={["*"]} source={{ html: page, baseUrl: "https://cdn.jsdelivr.net/" }} onMessage={receive} onError={() => finish.current?.("")} />
    </View>
  );
  return { read, reader };
}
