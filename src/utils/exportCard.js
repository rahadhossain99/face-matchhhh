import { toBnNumber } from './bnFormat';

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCoverImage(ctx, img, x, y, w, h) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0,
    sy = 0,
    sw = img.width,
    sh = img.height;
  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let currentY = y;
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line.trim()) {
    ctx.fillText(line.trim(), x, currentY);
  }
}

export async function downloadPaperReportCard({ photoA, photoB, faceA, faceB, result }) {
  const width = 1080;
  const height = 1480;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Paper background
  ctx.fillStyle = '#FFFEFA';
  ctx.fillRect(0, 0, width, height);

  // Subtle ruled notebook lines
  ctx.strokeStyle = 'rgba(218, 211, 197, 0.55)';
  ctx.lineWidth = 1.5;
  for (let y = 80; y < height - 60; y += 44) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(width - 40, y);
    ctx.stroke();
  }

  // Red vertical margin line
  ctx.strokeStyle = 'rgba(232, 165, 165, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(88, 40);
  ctx.lineTo(88, height - 40);
  ctx.stroke();

  // Outer paper border
  ctx.strokeStyle = '#DDD5C7';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Header
  ctx.fillStyle = '#1F4E79';
  ctx.font = '700 44px "Noto Serif Bengali", serif';
  ctx.fillText('মুখমিল ২.০ — কাগজের নোট', 120, 108);

  ctx.fillStyle = '#645F57';
  ctx.font = '500 22px "Noto Sans Bengali", sans-serif';
  ctx.fillText('৫-ধাপ চেহারা বিশ্লেষণ ও মজার র‍্যাংক কার্ড', 120, 146);

  // Load polaroids + rank art
  const [imgA, imgB, rankArt] = await Promise.all([
    loadImg(photoA),
    loadImg(photoB),
    result.rank?.art ? loadImg(result.rank.art).catch(() => null) : Promise.resolve(null),
  ]);

  const drawPolaroid = (img, x, y, angle, label, sub) => {
    ctx.save();
    ctx.translate(x + 190, y + 225);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(34, 33, 30, 0.16)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-190, -225, 380, 450);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#E5DFD3';
    ctx.lineWidth = 2;
    ctx.strokeRect(-190, -225, 380, 450);

    drawCoverImage(ctx, img, -168, -204, 336, 326);

    ctx.fillStyle = '#22211E';
    ctx.font = '700 22px "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 0, 162);

    ctx.fillStyle = '#645F57';
    ctx.font = '500 18px "Noto Sans Bengali", sans-serif';
    ctx.fillText(sub, 0, 196);
    ctx.restore();
  };

  drawPolaroid(
    imgA,
    118,
    190,
    -0.028,
    `১ম ছবি • ${faceA.ageAwareLabel || faceA.genderBn}`,
    `বয়স ~${toBnNumber(faceA.age)} বছর • ${faceA.expression.label}`
  );
  drawPolaroid(
    imgB,
    570,
    190,
    0.028,
    `২য় ছবি • ${faceB.ageAwareLabel || faceB.genderBn}`,
    `বয়স ~${toBnNumber(faceB.age)} বছর • ${faceB.expression.label}`
  );

  // Score + Rank Banner Box
  ctx.fillStyle = result.rank?.bgTint || '#F7F3E9';
  ctx.strokeStyle = result.rank?.borderTint || '#D6CEBE';
  ctx.lineWidth = 2;
  ctx.fillRect(118, 690, 844, 210);
  ctx.strokeRect(118, 690, 844, 210);

  // Percentage
  ctx.textAlign = 'left';
  ctx.fillStyle = result.rank?.accent || '#1F4E79';
  ctx.font = '700 78px "Noto Serif Bengali", serif';
  ctx.fillText(`${toBnNumber(result.percentage)}%`, 150, 796);

  ctx.fillStyle = '#645F57';
  ctx.font = '600 20px "Noto Sans Bengali", sans-serif';
  ctx.fillText('মোট মিলের হার', 154, 834);

  // Rank Title
  if (result.rank) {
    ctx.fillStyle = '#4A463F';
    ctx.font = '600 18px "Noto Sans Bengali", sans-serif';
    ctx.fillText(`${result.rank.tier} (${result.rank.badge})`, 380, 754);

    ctx.fillStyle = result.rank.accent || '#22211E';
    ctx.font = '700 34px "Noto Serif Bengali", serif';
    ctx.fillText(result.rank.title, 380, 804);

    ctx.fillStyle = '#5B554C';
    ctx.font = '500 19px "Noto Sans Bengali", sans-serif';
    ctx.fillText(`স্ট্যাম্প: ${result.stampText}`, 380, 846);
  }

  // Seamlessly draw Rank Art on right side of Score Box
  if (rankArt) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const maxArt = 165;
    const ratio = Math.min(maxArt / rankArt.width, maxArt / rankArt.height);
    const aw = rankArt.width * ratio;
    const ah = rankArt.height * ratio;
    ctx.drawImage(rankArt, 938 - aw, 795 - ah / 2, aw, ah);
    ctx.restore();
  }

  // 5-Step Feature Mini Score Strip
  if (result.features) {
    const keys = ['eyes', 'nose', 'hair', 'mouth', 'faceShape'];
    const labels = ['চোখ', 'নাক', 'চুল', 'মুখ ও হাসি', 'ফেসের গড়ন'];
    const boxW = 158;
    const gap = 13.5;
    const startX = 118;
    const startY = 930;

    keys.forEach((k, i) => {
      const f = result.features[k];
      const bx = startX + i * (boxW + gap);
      ctx.fillStyle = '#FFFEFA';
      ctx.strokeStyle = '#DDD4C2';
      ctx.lineWidth = 1.5;
      ctx.fillRect(bx, startY, boxW, 92);
      ctx.strokeRect(bx, startY, boxW, 92);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#645F57';
      ctx.font = '600 18px "Noto Sans Bengali", sans-serif';
      ctx.fillText(labels[i], bx + boxW / 2, startY + 34);

      ctx.fillStyle = '#1F4E79';
      ctx.font = '700 30px "Noto Serif Bengali", serif';
      ctx.fillText(`${toBnNumber(f.score)}%`, bx + boxW / 2, startY + 74);
    });
  }

  // Headline & Fun Note
  ctx.textAlign = 'left';
  ctx.fillStyle = '#22211E';
  ctx.font = '700 28px "Noto Serif Bengali", serif';
  ctx.fillText(result.headline, 120, 1086);

  ctx.fillStyle = '#4A463F';
  ctx.font = '400 23px "Noto Sans Bengali", sans-serif';
  wrapText(ctx, result.funNote, 120, 1138, 840, 38);

  // Footer
  ctx.fillStyle = '#8A8377';
  ctx.font = '500 20px "Noto Sans Bengali", sans-serif';
  ctx.fillText('তৈরি হয়েছে: মুখমিল ২.০ কাগজের নোট স্টুডিও (১০০% ব্রাউজার এআই)', 120, 1418);

  const link = document.createElement('a');
  link.download = `mukhmil-note-${result.percentage}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
