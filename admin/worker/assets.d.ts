// Ảnh nhập thẳng vào Worker (wrangler [[rules]] type = "Data").
declare module '*.jpg' {
  const data: ArrayBuffer;
  export default data;
}
declare module '*.png' {
  const data: ArrayBuffer;
  export default data;
}
