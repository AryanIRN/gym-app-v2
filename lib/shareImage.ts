/**
 * Een afbeelding delen, op de beste manier die het apparaat kent:
 *  1. in de Android-app: via de Capacitor Share- en Filesystem-plugins
 *     (de WebView zelf kent geen Web Share en geen downloads);
 *  2. in de browser: Web Share met bestanden (Chrome op Android, Safari);
 *  3. op desktop: gewoon downloaden.
 * Een oudere APK zonder de plugins geeft 'unsupported'; dan toont de UI de
 * afbeelding zodat je er een screenshot van kunt maken.
 */
export type ShareResult = 'shared' | 'downloaded' | 'cancelled' | 'unsupported' | 'failed'

type CapWindow = Window & {
  Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (name: string) => boolean }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

const isCancel = (e: unknown) => {
  const msg = String((e as { message?: string })?.message ?? e).toLowerCase()
  return (e as { name?: string })?.name === 'AbortError' || msg.includes('cancel')
}

export async function shareImage(blob: Blob, filename: string, text: string): Promise<ShareResult> {
  const cap = (window as CapWindow).Capacitor
  if (cap?.isNativePlatform?.()) {
    if (!cap.isPluginAvailable?.('Share') || !cap.isPluginAvailable?.('Filesystem')) return 'unsupported'
    try {
      const [{ Share }, { Filesystem, Directory }] = await Promise.all([
        import('@capacitor/share'),
        import('@capacitor/filesystem'),
      ])
      const { uri } = await Filesystem.writeFile({ path: filename, data: await blobToBase64(blob), directory: Directory.Cache })
      await Share.share({ title: text, text, files: [uri], dialogTitle: 'Delen' })
      return 'shared'
    } catch (e) {
      return isCancel(e) ? 'cancelled' : 'failed'
    }
  }

  const file = new File([blob], filename, { type: blob.type || 'image/png' })
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text })
      return 'shared'
    } catch (e) {
      return isCancel(e) ? 'cancelled' : 'failed'
    }
  }

  try {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    return 'downloaded'
  } catch {
    return 'failed'
  }
}
