const MAX_SIDE_PX = 1600
const JPEG_QUALITY = 0.85

/** Achica una foto antes de subirla, para que el sitio cargue rápido. Falla si no es una imagen. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')

  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)

  const context = canvas.getContext('2d')

  if (context) {
    // JPEG no guarda transparencia, y sin este fondo quedaría en negro.
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  }

  bitmap.close()

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('invalid_image'))),
      'image/jpeg',
      JPEG_QUALITY,
    )
  })
}
