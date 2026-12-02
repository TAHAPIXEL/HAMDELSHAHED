// جایگزین @capacitor/filesystem در آزمون‌های Node: فایل‌ها در حافظه‌ی همین فرایند نگهداری می‌شوند
export const files = new Map();
export const Directory = { Data: "DATA", Documents: "DOCUMENTS", Cache: "CACHE" };
export const Encoding = { UTF8: "utf8" };
const key = (p, d) => `${d}:${p}`;
export const Filesystem = {
  async writeFile({ path, data, directory }) {
    files.set(key(path, directory), String(data));
    return { uri: path };
  },
  async readFile({ path, directory }) {
    const k = key(path, directory);
    if (!files.has(k)) throw new Error("File does not exist");
    return { data: files.get(k) };
  },
  async deleteFile({ path, directory }) {
    const k = key(path, directory);
    if (!files.has(k)) throw new Error("File does not exist");
    files.delete(k);
    return {};
  },
};
