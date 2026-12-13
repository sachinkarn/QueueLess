import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

export default function QRScanner({ onScan, disabled = false }) {
  const processingRef = useRef(false);
  const onScanRef = useRef(onScan);
  const lifecycleRef = useRef(Promise.resolve());

  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    onScanRef.current = onScan;
  }, [onScan]);

  useEffect(() => {
    let active = true;
    let scanner = null;
    let startPromise = null;

    const startScanner = async () => {
      try {
        await lifecycleRef.current;

        if (!active) return;

        scanner = new Html5Qrcode("queueless-qr-reader");

        startPromise = scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 230, height: 230 }
          },
          async (decodedText) => {
            if (!active || processingRef.current || disabled) return;

            processingRef.current = true;

            try {
              await onScanRef.current(decodedText);
            } catch (err) {
              console.error("QR scan submission failed:", err);
            } finally {
              processingRef.current = false;
            }
          },
          () => {}
        );

        await startPromise;

        if (active) {
          setRunning(true);
          setError("");
        }
      } catch (err) {
        if (active) {
          setRunning(false);
          setError(
            "Camera unavailable. Please allow camera access and try again."
          );
          console.error("QR scanner startup failed:", err);
        }
      }
    };

    if (!disabled) {
      void startScanner();
    }

    return () => {
      active = false;

      lifecycleRef.current = (async () => {
        try {
          if (startPromise) {
            await startPromise;
          }
        } catch {
          // Camera startup may have failed.
        }

        if (!scanner) return;

        try {
          if (scanner.isScanning) {
            await scanner.stop();
          }
        } catch {
          // Camera may already be stopped.
        }

        try {
          await Promise.resolve(scanner.clear());
        } catch {
          // Ignore cleanup errors.
        }
      })();
    };
  }, [disabled]);

  return (
    <div className="qr-scanner">
      <div id="queueless-qr-reader" />

      {running && (
        <p className="scanner-status">
          Camera is active. Scan a customer QR code.
        </p>
      )}

      {error && <p className="scanner-error">{error}</p>}
    </div>
  );
}
