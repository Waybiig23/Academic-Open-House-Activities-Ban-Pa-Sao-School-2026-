const LOGO_PATH = './assets/aistudio/6B9D3B6C-91D4-40A9-A634-7E32997387E7_da72a965.png';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Exports a clean, high-resolution PNG containing ONLY:
 * - Top Banner with Banpasao School crest logo + Event Title
 * - Full overview 2.5D campus map diagram (pan/zoom reset, UI & edit handles stripped)
 */
export async function exportCampusMapToPng(svgElement: SVGSVGElement): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness errors
    }
  }

  const mapWidth = 1280;
  const mapHeight = 860;
  const scale = 2; // 2560px wide high-res output
  const headerHeight = 104;

  const canvasWidth = mapWidth * scale;
  const canvasHeight = (headerHeight + mapHeight) * scale;

  // Clone SVG and strip interactive/editing artifacts so the whole campus is crystal clear
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(mapWidth));
  clone.setAttribute('height', String(mapHeight));
  clone.setAttribute('viewBox', `0 0 ${mapWidth} ${mapHeight}`);
  clone.style.fontFamily =
    '"IBM Plex Sans Thai", "Plus Jakarta Sans", "Noto Sans Thai", "Tahoma", "Leelawadee UI", sans-serif';

  // Reset pan/zoom so the full campus overview always renders centered
  const stageGroup = clone.querySelector('g[data-map-stage="true"]');
  if (stageGroup) {
    stageGroup.setAttribute('transform', '');
  }

  // Remove edit handles, arrange grid, and dashed selection outlines
  clone.querySelectorAll('[data-export-exclude="true"]').forEach((el) => el.remove());

  // Restore full opacity if any search or zone filter was active
  clone.querySelectorAll<SVGGElement>('[data-export-full-opacity="true"]').forEach((el) => {
    el.style.opacity = '1';
  });

  const svgMarkup = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const [svgImg, logoImg] = await Promise.all([
      loadImage(svgUrl),
      loadImage(LOGO_PATH).catch(() => null),
    ]);

    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Cannot initialize 2D canvas context');
    }

    ctx.scale(scale, scale);

    // 1. Background for entire canvas
    ctx.fillStyle = '#EEF2F6';
    ctx.fillRect(0, 0, mapWidth, headerHeight + mapHeight);

    // Subtle architectural dot grid in map background
    ctx.fillStyle = '#CBD5E1';
    for (let gx = 10; gx < mapWidth; gx += 20) {
      for (let gy = headerHeight + 10; gy < headerHeight + mapHeight; gy += 20) {
        ctx.fillRect(gx, gy, 1.1, 1.1);
      }
    }

    // 2. Clean Top Header Bar (School Logo + Event Name only)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, mapWidth, headerHeight);

    // Royal blue + gold accent bar at bottom of header
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(0, headerHeight - 4, mapWidth, 4);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(0, headerHeight - 4, 280, 4);

    // School Logo
    let textStartX = 36;
    if (logoImg) {
      const logoSize = 74;
      ctx.drawImage(logoImg, 34, (headerHeight - 4 - logoSize) / 2, logoSize, logoSize);
      textStartX = 34 + logoSize + 20;
    }

    // Event Title & School Subtitle
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 28px "IBM Plex Sans Thai", "Noto Sans Thai", "Tahoma", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('แผนผังงานเปิดบ้านวิชาการ ประจำปี 2569', textStartX, 38);

    ctx.fillStyle = '#1E40AF';
    ctx.font = '600 17px "IBM Plex Sans Thai", "Noto Sans Thai", "Tahoma", sans-serif';
    ctx.fillText(
      'โรงเรียนบ้านป่าเสร้า · วันอังคารที่ 19 มกราคม 2570 ณ อาคารสุจินดาลีลาวิวัฒน์',
      textStartX,
      70
    );

    // 3. Draw the 2.5D Campus Map SVG
    ctx.drawImage(svgImg, 0, headerHeight, mapWidth, mapHeight);

    // 4. Download PNG
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png', 1.0)
    );
    if (!pngBlob) {
      throw new Error('Failed to generate PNG blob');
    }

    const pngUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = 'banpasao-openhouse-2569-map.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(pngUrl);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
