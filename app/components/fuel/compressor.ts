// app/components/fuel/compressor.ts

export async function compressImage(base64Str: string, maxWidth = 1200, maxHeight = 1200): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      // Bereken nieuwe afmetingen met behoud van aspect ratio
      if (width > height) {
        if (width > maxWidth) {
          height *= maxWidth / width;
          width = maxWidth;
        }
      } else {
        if (height > maxHeight) {
          width *= maxHeight / height;
          height = maxHeight;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error("Canvas context niet beschikbaar"));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      // Comprimeer naar JPEG met 0.7 kwaliteit (meestal ruim onder de 1MB)
      const compressedBase64 = canvas.toDataURL('image/jpeg', 0.7);
      resolve(compressedBase64);
    };
    img.onerror = (error) => reject(error);
  });
}