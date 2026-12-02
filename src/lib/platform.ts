// ----------------------------------------------------------------------------
//  تشخیص اپ نیتیو بدون وابستگی به Capacitor (قابل استفاده در store و آزمون‌های Node)
// ----------------------------------------------------------------------------

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return !!cap?.isNativePlatform?.();
}
