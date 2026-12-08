/**
 * Upload documenti come data URI base64 (nessun bucket Storage: stessa
 * convenzione di tutto il progetto, salvati in profiles_provider.documents).
 * Le foto da fotocamera pesano 3–10 MB: si ridimensionano lato client
 * (lato lungo max 1600 px, JPEG 0.75) — stesso spirito della quality 0.35
 * usata dall'app mobile. I PDF passano così come sono (max 4 MB).
 */
export const MAX_PDF_BYTES = 4 * 1024 * 1024

export function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result))
    fr.onerror = () => reject(fr.error)
    fr.readAsDataURL(file)
  })
}

async function compressImage(file: File, maxSide = 1600, quality = 0.75): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = () => reject(new Error('Immagine non leggibile'))
      i.src = url
    })
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas non disponibile')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', quality)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** File scelto dall'utente → data URI pronto per il backend. */
export async function fileToUpload(file: File, { allowPdf = false } = {}): Promise<string> {
  if (file.type === 'application/pdf') {
    if (!allowPdf) throw new Error('Per questo documento serve una foto, non un PDF')
    if (file.size > MAX_PDF_BYTES) throw new Error('PDF troppo grande (massimo 4 MB)')
    return readAsDataUrl(file)
  }
  if (!file.type.startsWith('image/')) throw new Error('Formato non supportato: carica una foto')
  return compressImage(file)
}
