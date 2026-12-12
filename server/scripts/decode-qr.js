const fs = require("fs");
const { PNG } = require("pngjs");
const jsQR = require("jsqr");

const imagePath = process.argv[2];

if (!imagePath) {
  console.error("QR image path is required");
  process.exit(1);
}

const image = PNG.sync.read(fs.readFileSync(imagePath));

const result = jsQR(
  new Uint8ClampedArray(image.data),
  image.width,
  image.height
);

if (!result) {
  console.error("QR code could not be decoded");
  process.exit(1);
}

process.stdout.write(result.data);
