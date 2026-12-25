import assert from "node:assert/strict";
import test from "node:test";
import { productImageUrl } from "../src/lib/cloudinary-image";

test("product images request WebP quality 80 and a bounded width", () => {
  const result = new URL(productImageUrl(
    "https://res.cloudinary.com/demo/image/upload/v1234/products/watch.jpg?version=2",
    1600,
  ));

  assert.equal(
    result.pathname,
    "/demo/image/upload/f_webp,q_80,w_1200,c_limit/v1234/products/watch.jpg",
  );
  assert.equal(result.search, "?version=2");
});

test("product thumbnails use the requested smaller size without upscaling", () => {
  const result = new URL(productImageUrl(
    "https://res.cloudinary.com/demo/image/upload/v1234/products/watch.jpg",
    320,
  ));

  assert.match(result.pathname, /f_webp,q_80,w_320,c_limit/);
});

test("non-Cloudinary URLs remain unchanged", () => {
  const source = "https://images.example.com/watch.jpg";
  assert.equal(productImageUrl(source, 320), source);
});
