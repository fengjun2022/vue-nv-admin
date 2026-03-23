/**
 * 浏览器指纹工具 - 稳定版
 *
 * 设计原则：
 * 1. 不含浏览器版本号（Chrome/120 → Chrome），避免自动更新导致指纹变化
 * 2. 不含精确屏幕分辨率，改为 100px 步进区间，避免接外接显示器导致指纹变化
 * 3. 使用 SubtleCrypto SHA-256 保证输出固定为 64 位十六进制，不再因 hash 碰撞产生短字符串
 * 4. 引入 WebGL 渲染器、硬件并发数、设备内存等硬件级稳定特征
 * 5. Canvas 内容不再包含 UA/语言（避免双重敏感），改为固定 Unicode 探针字符
 */

let cachedFingerprint = '';
let fingerprintPromise: Promise<string> | null = null;

/** 从 UA 提取浏览器家族，不含版本号 */
function getUAFamily(ua: string): string {
  if (/Edg\//.test(ua)) return 'Edge';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Safari\//.test(ua) && !/Chrome/.test(ua)) return 'Safari';
  if (/MSIE|Trident/.test(ua)) return 'IE';
  return 'Other';
}

/** 从 UA 提取操作系统家族，不含版本号 */
function getOSFamily(ua: string): string {
  if (/Windows/.test(ua)) return 'Windows';
  if (/Mac OS X/.test(ua)) return 'macOS';
  if (/Android/.test(ua)) return 'Android';
  if (/iPhone|iPad/.test(ua)) return 'iOS';
  if (/Linux/.test(ua)) return 'Linux';
  return 'Other';
}

/** 获取 WebGL 渲染器（GPU 信息），极少变化 */
function getWebGLRenderer(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return 'webgl_unavailable';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return 'webgl_no_debug_ext';
    const renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    return renderer || 'unknown_renderer';
  } catch {
    return 'webgl_error';
  }
}

/**
 * Canvas 指纹 - 纯粹检测渲染差异，不包含 UA/语言等易变信息
 * 使用特殊 Unicode 字符探测各浏览器/GPU 渲染的细微差异
 */
function buildCanvasFingerprint(): string {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'canvas_unavailable';
    canvas.width = 200;
    canvas.height = 50;

    // 背景色块
    ctx.fillStyle = '#1a56db';
    ctx.fillRect(0, 0, 200, 50);

    // 使用不同字体和特殊字符探测渲染差异
    ctx.fillStyle = '#fff';
    ctx.font = '14px Arial, sans-serif';
    ctx.fillText('\u00b6\u03a9\u221e\u2660\u2665', 8, 22);

    ctx.font = '12px monospace';
    ctx.fillStyle = '#90cdf4';
    ctx.fillText('0O Il1|!', 8, 40);

    return canvas.toDataURL('image/png');
  } catch {
    return 'canvas_error';
  }
}

/** 使用 SubtleCrypto SHA-256，输出固定 64 位十六进制字符串 */
async function sha256Hex(input: string): Promise<string> {
  try {
    const encoded = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    // 降级：简单哈希（理论上现代浏览器不会走到这里）
    let hash = 0;
    for (let i = 0; i < input.length; i++) {
      hash = (Math.imul(31, hash) + input.charCodeAt(i)) | 0;
    }
    return Math.abs(hash).toString(16).padStart(8, '0').repeat(8);
  }
}

/**
 * 生成稳定的浏览器指纹
 * - 输出格式：fp_ + 64位十六进制（共67字符，远超后端最低要求）
 * - 同一浏览器在正常使用中（版本更新、分辨率变化）指纹保持不变
 */
export async function ensureBrowserFingerprint(): Promise<string> {
  if (cachedFingerprint) return cachedFingerprint;
  if (fingerprintPromise) return fingerprintPromise;

  fingerprintPromise = (async () => {
    const ua = navigator.userAgent;

    const components = [
      getUAFamily(ua),                                                        // Chrome / Firefox / Safari（无版本）
      getOSFamily(ua),                                                        // Windows / macOS / Linux（无版本）
      navigator.language || 'unknown',                                        // zh-CN
      navigator.platform || 'unknown',                                        // Win32
      String(navigator.hardwareConcurrency || 'unknown'),                    // 逻辑 CPU 核数（8）
      String((navigator as any).deviceMemory || 'unknown'),                  // 设备内存（8GB）
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown',          // Asia/Shanghai
      // 屏幕分辨率取 100px 步进区间，接外接显示器只要在同一区间就不变
      `${Math.round(screen.width / 100) * 100}x${Math.round(screen.height / 100) * 100}`,
      getWebGLRenderer(),                                                      // GPU 渲染器信息
      buildCanvasFingerprint(),                                                // Canvas 渲染差异
    ].join('::');

    const hash = await sha256Hex(components);
    cachedFingerprint = `fp_${hash}`;
    return cachedFingerprint;
  })();

  return fingerprintPromise;
}

/** 同步获取已缓存的指纹（未初始化时返回空字符串） */
export function getBrowserFingerprint(): string {
  return cachedFingerprint;
}

/** 清除缓存，下次访问时重新计算（用于测试或显式刷新） */
export function clearFingerprintCache(): void {
  cachedFingerprint = '';
  fingerprintPromise = null;
}
