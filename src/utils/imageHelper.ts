// Resize and center-crop an uploaded student photo to a lightweight 192x192 JPEG Data URL
// Stored in localStorage only (kept out of Firestore documents per best practices).
export function resizeProfilePhoto(file: File, size = 192): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Kripya sirf image file (JPG, PNG, WebP) select karein.'));
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Image size 8MB se kam hona chahiye.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Photo read karne mein error aaya.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file valid image nahi hai.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }

        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
