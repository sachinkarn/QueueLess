import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";

export default function QRScanner({ onScan, disabled = false }) {
  const scannerRef = useRef(null);
  const processingRef = useRef(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const scanner = new Html5Qrcode("queueless-qr-reader");
    scannerRef.current = scanner;

    const startScanner = async () => {
      try {
        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 230, height: 230 }
          },
          async (decodedText) => {
            if (processingRef.current || disabled) return;

            processingRef.current = true;

            try {
              await onScan(decodedText);
            } finally {
              processingRef.current = false;
            }
          },
          () => {}
        );

        if (active) setRunning(true);
      } catch (err) {
        if (active) {
          setError("Camera unavailable. Please allow camera access and try again.");
        }
      }
    };

    if (!disabled) startScanner();

    return () => {
      active = false;

      if (scanner.isScanning) {
        scanner.stop()
          .then(() => scanner.clear())
          .catch(() => {});
      } else {
        scanner.clear().catch(() => {});
      }
    };
  }, [onScan, disabled]);

  return (
    <div className="qr-scanner">
      <div id="queueless-qr-reader" />

      {running && <p className="scanner-status">Camera is active. Scan a customer QR code.</p>}

      {error && <p className="scanner-error">{error}</p>}
    </div>
  );
}
