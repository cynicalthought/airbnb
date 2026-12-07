(function (global) {
  'use strict';

  const NAVY = [16, 29, 49];
  const NAVY_SOFT = [28, 46, 74];
  const BRASS = [161, 122, 72];
  const BRASS_LIGHT = [200, 166, 117];
  const BRASS_SOFT = [245, 238, 226];
  const BG_TINT = [248, 245, 239];
  const WHITE = [255, 255, 255];
  const INK = [22, 27, 36];
  const INK_SOFT = [58, 66, 82];
  const MUTED = [102, 112, 130];
  const BORDER = [222, 214, 200];
  const AMBER_BG = [253, 247, 234];
  const AMBER_INK = [130, 74, 10];
  const RED_BG = [252, 242, 242];
  const RED_INK = [138, 31, 31];
  const TFL_CENTRAL = [220, 36, 31];
  const TFL_PICCADILLY = [0, 54, 136];
  const TFL_BUS = [204, 51, 51];

  const TFL_URL = 'https://tfl.gov.uk/tube-dlr-overground/status/';
  const VIATOR_URL = 'https://www.viator.com/tours/London/London-City-Highlights-Tour/d737-106826P3?pid=P00174913&mcid=42383&medium=link&campaign=The-Premier-Classic-London-Private-4-Hour-Tour-in-a-Black-Cab';

  function loadImageElement(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  /**
   * Center-crops (object-fit: cover) an image onto an offscreen canvas at high print resolution
   * and returns a clean baseline JPEG data URL suitable for jsPDF.
   */
  function renderCoverJpeg(img, targetWmm, targetHmm, focalY = 0.5, focalX = 0.5) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;
    const pxPerMm = 7.5; // ~190 DPI crisp print quality with compact PDF size
    const cw = Math.max(80, Math.round(targetWmm * pxPerMm));
    const ch = Math.max(80, Math.round(targetHmm * pxPerMm));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#e9e4da';
    ctx.fillRect(0, 0, cw, ch);

    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = cw / ch;
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = img.naturalHeight * dstRatio;
      sx = (img.naturalWidth - sw) * focalX;
    } else {
      sh = img.naturalWidth / dstRatio;
      sy = (img.naturalHeight - sh) * focalY;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    return canvas.toDataURL('image/jpeg', 0.86);
  }

  function addPhoto(doc, img, x, y, w, h, focalY = 0.5, focalX = 0.5) {
    const dataUrl = renderCoverJpeg(img, w, h, focalY, focalX);
    if (dataUrl) {
      doc.addImage(dataUrl, 'JPEG', x, y, w, h, undefined, 'FAST');
    } else {
      doc.setFillColor(233, 228, 218);
      doc.rect(x, y, w, h, 'F');
    }
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.rect(x, y, w, h, 'S');
  }

  function drawBadge(doc, x, y, text, bg = WHITE, fg = NAVY) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    const tw = doc.getTextWidth(text);
    const bw = tw + 5.2;
    doc.setFillColor(...bg);
    doc.roundedRect(x, y, bw, 5.2, 1.2, 1.2, 'F');
    doc.setTextColor(...fg);
    doc.text(text, x + 2.6, y + 3.6);
  }

  function drawRunningHeader(doc, chapterLabel) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...NAVY);
    doc.text('THE EXECUTIVE  ·  LONDON W3', 14, 12.5);
    doc.setTextColor(...BRASS);
    doc.text(chapterLabel, 196, 12.5, { align: 'right' });
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(14, 15, 196, 15);
    doc.setDrawColor(...BRASS);
    doc.setLineWidth(0.6);
    doc.line(14, 15, 36, 15);
  }

  function drawFooter(doc, pageNum, totalPages, lockboxCode, details) {
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.25);
    doc.line(14, 285.5, 196, 285.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(
      'The Executive · ' + details.addressShort + ' · Lockbox: ' + lockboxCode + ' · Wi-Fi: ' + details.wifiSsid,
      14,
      290
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text('Page ' + pageNum + ' of ' + totalPages, 196, 290, { align: 'right' });
  }

  function drawChapterTitle(doc, y, eyebrow, title, rightMeta) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...BRASS);
    doc.text(eyebrow.toUpperCase(), 14, y);
    doc.setFont('times', 'bold');
    doc.setFontSize(15.5);
    doc.setTextColor(...NAVY);
    doc.text(title, 14, y + 5.6);
    if (rightMeta) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.setTextColor(...MUTED);
      doc.text(rightMeta, 196, y + 5.4, { align: 'right' });
    }
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(14, y + 7.8, 196, y + 7.8);
    doc.setDrawColor(...BRASS);
    doc.setLineWidth(0.7);
    doc.line(14, y + 7.8, 34, y + 7.8);
  }

  // ===========================================================================
  // JAPANESE 4-PAGE HIGH-DPI CANVAS-TO-PDF RENDERER (Native JP Fonts + Links)
  // ===========================================================================
  function createJaCanvas() {
    const scale = 7.0; // ~178 DPI crisp A4 (1470 x 2079 px)
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(210 * scale);
    canvas.height = Math.round(297 * scale);
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 210, 297);
    return { canvas, ctx };
  }

  function cRgb(arr) {
    return 'rgb(' + arr[0] + ',' + arr[1] + ',' + arr[2] + ')';
  }

  function cRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function cPhoto(ctx, img, x, y, w, h, focalY = 0.5, focalX = 0.5) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (img && img.naturalWidth && img.naturalHeight) {
      const srcR = img.naturalWidth / img.naturalHeight;
      const dstR = w / h;
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (srcR > dstR) {
        sw = img.naturalHeight * dstR;
        sx = (img.naturalWidth - sw) * focalX;
      } else {
        sh = img.naturalWidth / dstR;
        sy = (img.naturalHeight - sh) * focalY;
      }
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    } else {
      ctx.fillStyle = '#e9e4da';
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
    ctx.strokeStyle = cRgb(BORDER);
    ctx.lineWidth = 0.25;
    ctx.strokeRect(x, y, w, h);
  }

  function cWrap(ctx, text, maxW) {
    const lines = [];
    let cur = '';
    for (const ch of String(text || '')) {
      if (ch === '\n') {
        lines.push(cur);
        cur = '';
        continue;
      }
      const next = cur + ch;
      if (ctx.measureText(next).width > maxW && cur.length > 0) {
        lines.push(cur);
        cur = ch === ' ' ? '' : ch;
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function cDrawWrapped(ctx, text, x, y, maxW, lineH) {
    const lines = cWrap(ctx, text, maxW);
    lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
    return lines.length;
  }

  function cBadge(ctx, x, y, text) {
    ctx.font = '700 2.6px "Noto Sans JP", "Hiragino Sans", sans-serif';
    const tw = ctx.measureText(text).width;
    cRoundRect(ctx, x, y, tw + 4.4, 5, 1.1);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.fillStyle = cRgb(NAVY);
    ctx.fillText(text, x + 2.2, y + 3.5);
  }

  function cRunningHeader(ctx, rightText) {
    ctx.font = '700 2.6px "Noto Sans JP", "Hiragino Sans", sans-serif';
    ctx.fillStyle = cRgb(NAVY);
    ctx.fillText('THE EXECUTIVE  ·  ロンドン W3', 14, 12.5);
    ctx.fillStyle = cRgb(BRASS);
    ctx.textAlign = 'right';
    ctx.fillText(rightText, 196, 12.5);
    ctx.textAlign = 'left';
    ctx.strokeStyle = cRgb(BORDER);
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.moveTo(14, 15);
    ctx.lineTo(196, 15);
    ctx.stroke();
    ctx.strokeStyle = cRgb(BRASS);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(14, 15);
    ctx.lineTo(36, 15);
    ctx.stroke();
  }

  function cFooter(ctx, pageNum, totalPages, lockboxCode, details) {
    ctx.strokeStyle = cRgb(BORDER);
    ctx.lineWidth = 0.25;
    ctx.beginPath();
    ctx.moveTo(14, 285.5);
    ctx.lineTo(196, 285.5);
    ctx.stroke();
    ctx.font = '400 2.5px "Noto Sans JP", "Hiragino Sans", sans-serif';
    ctx.fillStyle = cRgb(MUTED);
    ctx.fillText(
      'The Executive · ' + details.addressShort + ' · キーボックス暗証番号：' + lockboxCode + ' · Wi-Fi：' + details.wifiSsid,
      14,
      290
    );
    ctx.font = '700 2.6px "Noto Sans JP", "Hiragino Sans", sans-serif';
    ctx.fillStyle = cRgb(NAVY);
    ctx.textAlign = 'right';
    ctx.fillText(pageNum + ' / ' + totalPages + ' ページ', 196, 290);
    ctx.textAlign = 'left';
  }

  function cChapter(ctx, y, eyebrow, title, rightMeta) {
    ctx.font = '700 2.4px "Noto Sans JP", "Hiragino Sans", sans-serif';
    ctx.fillStyle = cRgb(BRASS);
    ctx.fillText(eyebrow, 14, y);
    ctx.font = '700 5.4px "Noto Serif JP", "Hiragino Mincho ProN", serif';
    ctx.fillStyle = cRgb(NAVY);
    ctx.fillText(title, 14, y + 5.8);
    if (rightMeta) {
      ctx.font = '400 2.6px "Noto Sans JP", "Hiragino Sans", sans-serif';
      ctx.fillStyle = cRgb(MUTED);
      ctx.textAlign = 'right';
      ctx.fillText(rightMeta, 196, y + 5.5);
      ctx.textAlign = 'left';
    }
    ctx.strokeStyle = cRgb(BORDER);
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.moveTo(14, y + 8);
    ctx.lineTo(196, y + 8);
    ctx.stroke();
    ctx.strokeStyle = cRgb(BRASS);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(14, y + 8);
    ctx.lineTo(34, y + 8);
    ctx.stroke();
  }

  function buildJapanesePdf(doc, loaded, lockboxCode, wifiSsid, wifiPass, stay, details) {
    const JP_SANS = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif';
    const JP_SERIF = '"Noto Serif JP", "Hiragino Mincho ProN", Georgia, serif';
    const MONO = '"JetBrains Mono", Menlo, monospace';
    const TOTAL = 4;

    // --- PAGE 1 ---
    {
      const { canvas, ctx } = createJaCanvas();
      cRoundRect(ctx, 14, 11, 182, 50, 3);
      ctx.fillStyle = cRgb(NAVY);
      ctx.fill();
      cRoundRect(ctx, 16.2, 13.2, 177.6, 45.6, 2.2);
      ctx.strokeStyle = 'rgba(200,166,117,0.55)';
      ctx.lineWidth = 0.3;
      ctx.stroke();

      cPhoto(ctx, loaded.hero, 120, 15, 71.5, 42, 0.5, 0.55);

      ctx.font = '700 2.5px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS_LIGHT);
      ctx.fillText('ゲスト到着ガイド  ·  ウェスト・アクトン・ロンドン W3', 20, 21.5);
      ctx.font = '700 8.8px Georgia, ' + JP_SERIF;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('The Executive', 20, 31.5);
      ctx.font = '400 3.1px ' + JP_SANS;
      ctx.fillStyle = '#eceff4';
      ctx.fillText(details.address, 20, 37.8);
      ctx.font = '400 2.6px ' + JP_SANS;
      ctx.fillStyle = '#c6ceda';
      ctx.fillText('プライベート1ベッドルーム・ホスト：Harry ／ 補助ホスト：Vasileios', 20, 43.2);
      if (stay && stay.checkIn && stay.checkOut) {
        ctx.font = '700 2.7px ' + JP_SANS;
        ctx.fillStyle = cRgb(BRASS_LIGHT);
        ctx.fillText('認証済みご滞在：' + stay.checkIn + ' 〜 ' + stay.checkOut, 20, 48.6);
      }

      cRoundRect(ctx, 20, 51.4, 46, 5.8, 1.3);
      ctx.fillStyle = cRgb(BRASS);
      ctx.fill();
      ctx.font = '700 2.5px ' + JP_SANS;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Googleマップを開く  →', 23.2, 55.2);

      // Essentials Strip
      const sy = 65, sh = 34, cw = 182 / 4;
      cRoundRect(ctx, 14, sy, 182, sh, 2.5);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = cRgb(BORDER);
      ctx.lineWidth = 0.3;
      ctx.stroke();
      ctx.fillStyle = cRgb(BRASS);
      ctx.fillRect(14, sy, 182, 1.1);
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(14 + cw * i, sy + 3);
        ctx.lineTo(14 + cw * i, sy + sh - 3);
        ctx.stroke();
      }

      // Cell 1
      let cx = 17.2;
      ctx.font = '700 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS);
      ctx.fillText('チェックイン・アウト', cx, sy + 6.5);
      ctx.font = '700 4.8px Georgia, serif';
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('16:00 – 23:00', cx, sy + 13.5);
      ctx.font = '400 2.4px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      ctx.fillText('チェックイン：16:00〜23:00', cx, sy + 19.5);
      ctx.fillText('チェックアウト：10:00まで', cx, sy + 24);
      ctx.fillStyle = cRgb(MUTED);
      ctx.fillText('キーボックスでセルフ入室', cx, sy + 28.6);

      // Cell 2
      cx = 14 + cw + 3.2;
      ctx.font = '700 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS);
      ctx.fillText('キーボックス暗証番号', cx, sy + 6.5);
      cRoundRect(ctx, cx, sy + 8.5, 34, 8.2, 1.5);
      ctx.fillStyle = cRgb(BRASS_SOFT);
      ctx.fill();
      ctx.font = '700 5.4px ' + MONO;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText(lockboxCode, cx + 3.5, sy + 14.4);
      ctx.font = '400 2.4px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      ctx.fillText('左上のグレーのキーボックス', cx, sy + 21.6);
      ctx.fillText('真ん中の青いドアから入室', cx, sy + 26);
      ctx.fillStyle = cRgb(AMBER_INK);
      ctx.fillText('鍵の未返却は £30 請求', cx, sy + 30.4);

      // Cell 3
      cx = 14 + cw * 2 + 3.2;
      ctx.font = '700 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS);
      ctx.fillText('10 GBPS 光 WI-FI', cx, sy + 6.5);
      ctx.font = '700 2.1px ' + JP_SANS;
      ctx.fillStyle = cRgb(MUTED);
      ctx.fillText('ネットワーク (SSID)', cx, sy + 11.2);
      ctx.font = '700 2.5px ' + MONO;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText(wifiSsid, cx, sy + 15);
      ctx.font = '700 2.1px ' + JP_SANS;
      ctx.fillStyle = cRgb(MUTED);
      ctx.fillText('パスワード', cx, sy + 19.6);
      ctx.font = '700 3.1px ' + MONO;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText(wifiPass, cx, sy + 24);
      ctx.font = '400 2.2px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      ctx.fillText('容量無制限・10ギガビット/秒', cx, sy + 29.4);

      // Cell 4
      cx = 14 + cw * 3 + 3.2;
      ctx.font = '700 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS);
      ctx.fillText('駐車場・郵便番号', cx, sy + 6.5);
      ctx.font = '700 4.8px ' + MONO;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText(details.postcode, cx, sy + 13.8);
      ctx.font = '400 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      ctx.fillText('敷地内ドライブウェイ1台分', cx, sy + 19.5);
      ctx.fillStyle = cRgb(RED_INK);
      ctx.font = '700 2.3px ' + JP_SANS;
      ctx.fillText('月〜金 路上駐車禁止時間帯', cx, sy + 24.4);
      ctx.font = '400 2.3px ' + JP_SANS;
      ctx.fillText('10:00–11:00 / 14:00–15:00', cx, sy + 28.8);

      // Chapter 01
      cChapter(ctx, 106, 'CHAPTER 01', '到着・セルフチェックイン', '手順 01–04 · 暗証番号 ' + lockboxCode);

      const pCards = [
        { num: '01', title: '建物の入口', img: loaded.step1, body: details.addressShort + 'にお越しください。白い玄関ドア横の青い番地「' + details.houseNumber + '」が目印です。', note: null },
        { num: '02', title: 'グレーのキーボックス（左上）', img: loaded.step2, body: '左上のグレーのMaster Lockから鍵をお取りください。暗証番号：' + lockboxCode + '。', note: { bg: AMBER_BG, fg: AMBER_INK, text: 'チェックアウト時は施錠のうえ必ず返却ください（未返却 £30）。' } },
        { num: '03', title: '敷地内専用駐車場', img: loaded.step3, body: '建物前のドライブウェイに1台分専用スペースがあります。路上駐車はお控えください。', note: { bg: RED_BG, fg: RED_INK, text: '月〜金 10:00–11:00・14:00–15:00は居住者専用（違反切符）。' } },
      ];
      pCards.forEach((c, idx) => {
        const x = 14 + idx * 62, y = 117.5, w = 58, h = 111, ph = 66;
        cRoundRect(ctx, x, y, w, h, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = cRgb(BORDER);
        ctx.lineWidth = 0.28;
        ctx.stroke();
        cPhoto(ctx, c.img, x, y, w, ph, 0.5, 0.5);
        cBadge(ctx, x + 2.5, y + 2.5, c.num);

        ctx.font = '700 3.5px ' + JP_SERIF;
        ctx.fillStyle = cRgb(NAVY);
        ctx.fillText(c.title, x + 3, y + ph + 6.2);
        ctx.font = '400 2.45px ' + JP_SANS;
        ctx.fillStyle = cRgb(INK_SOFT);
        cDrawWrapped(ctx, c.body, x + 3, y + ph + 11, w - 6, 3.6);

        if (c.note) {
          ctx.font = '700 2.2px ' + JP_SANS;
          const nl = cWrap(ctx, c.note.text, w - 9);
          const nh = nl.length * 3.3 + 3.4;
          const ny = y + h - nh - 2.5;
          cRoundRect(ctx, x + 2.5, ny, w - 5, nh, 1.3);
          ctx.fillStyle = cRgb(c.note.bg);
          ctx.fill();
          ctx.fillStyle = cRgb(c.note.fg);
          nl.forEach((l, li) => ctx.fillText(l, x + 4.3, ny + 3.8 + li * 3.3));
        }
      });

      // Step 04
      const s4y = 232.5, s4h = 48;
      cRoundRect(ctx, 14, s4y, 182, s4h, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = cRgb(BORDER);
      ctx.stroke();
      cPhoto(ctx, loaded.step4, 14, s4y, 84, s4h, 0.5, 0.5);
      cBadge(ctx, 16.5, s4y + 2.5, '04');
      ctx.font = '700 2.4px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS);
      ctx.fillText('専用玄関', 103, s4y + 9);
      ctx.font = '700 4.4px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('真ん中のロイヤルブルーのドア', 103, s4y + 15.2);
      ctx.font = '400 2.65px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(
        ctx,
        '建物の共用廊下へ入りましたら、正面にある真ん中のロイヤルブルーのドア（写真左側）を解錠してください。「Premium London Stay」プレート付きの青いドアは右側の壁に90°の角度で設置されています。お部屋の入口は正面の真ん中のドアです。',
        103,
        s4y + 21,
        88,
        4.1
      );

      cFooter(ctx, 1, TOTAL, lockboxCode, details);
      doc.addImage(canvas.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      doc.link(20, 51.4, 46, 5.8, { url: details.mapsUrl });
    }

    // --- PAGE 2 ---
    {
      doc.addPage();
      const { canvas, ctx } = createJaCanvas();
      cRunningHeader(ctx, 'CHAPTER 02 · お部屋の設備・ご利用案内');
      cChapter(ctx, 22, 'CHAPTER 02', 'お部屋の設備・ご利用案内', '手順 05–11 · Wi-Fi・バス・キッチン・ゴミ分別');

      // Step 05
      const s5y = 33, s5h = 48;
      cRoundRect(ctx, 14, s5y, 182, s5h, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = cRgb(BORDER);
      ctx.stroke();
      cPhoto(ctx, loaded.step5, 14, s5y, 72, s5h, 0.5, 0.5);
      cBadge(ctx, 16.5, s5y + 2.5, '05');
      ctx.font = '700 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS);
      ctx.fillText('10 GBPS データ無制限・超高速光回線', 91, s5y + 8);
      ctx.font = '700 4.6px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('10ギガビット高速光 Wi-Fi', 91, s5y + 14.2);
      ctx.font = '400 2.5px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(
        ctx,
        'データ通信量無制限の10ギガビット/秒（10 Gbps）光回線を完備。（ネットワーク名の「10Gb」は10GB容量制限ではなく通信速度を意味します。）',
        91,
        s5y + 19.4,
        100,
        3.8
      );

      cRoundRect(ctx, 91, s5y + 31.5, 58, 12.5, 1.5);
      ctx.fillStyle = cRgb(BG_TINT);
      ctx.fill();
      ctx.strokeStyle = cRgb(BORDER);
      ctx.stroke();
      ctx.font = '700 2.1px ' + JP_SANS;
      ctx.fillStyle = cRgb(MUTED);
      ctx.fillText('ネットワーク名 (SSID)', 93.5, s5y + 35.8);
      ctx.font = '700 2.7px ' + MONO;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText(wifiSsid, 93.5, s5y + 41.2);

      cRoundRect(ctx, 152, s5y + 31.5, 40, 12.5, 1.5);
      ctx.fillStyle = cRgb(BG_TINT);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 2.1px ' + JP_SANS;
      ctx.fillStyle = cRgb(MUTED);
      ctx.fillText('パスワード', 154.5, s5y + 35.8);
      ctx.font = '700 3.3px ' + MONO;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText(wifiPass, 154.5, s5y + 41.2);

      // Bathroom Suite (06 & 07)
      const by = 86, bh = 84;
      cRoundRect(ctx, 14, by, 56, bh, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = cRgb(BORDER);
      ctx.stroke();
      cPhoto(ctx, loaded.bathSuite, 14, by, 56, 62, 0.45, 0.5);
      cBadge(ctx, 16.5, by + 2.5, 'バスルーム');
      ctx.font = '700 3.4px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('大理石＆シダーのバスルーム', 17, by + 68);
      ctx.font = '400 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(ctx, 'Lusso洗面台・レインシャワー・電動Velux天窓・LEDスマートミラー。', 17, by + 72.6, 50, 3.5);

      const cx2 = 74, cw2 = 122, ch2 = 40;
      cRoundRect(ctx, cx2, by, cw2, ch2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      cPhoto(ctx, loaded.velux, cx2, by, 48, ch2, 0.5, 0.5);
      cBadge(ctx, cx2 + 2.5, by + 2.5, '06');
      ctx.font = '700 4px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('電動Velux天窓スイッチ', cx2 + 52, by + 11.5);
      ctx.font = '400 2.6px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(ctx, '壁のワイヤレススイッチでソーラー式電動天窓を開閉できます。「Up」を1回押すと開き、「Down」を1回押すと閉まります。', cx2 + 52, by + 17.5, cw2 - 56, 4.1);

      const c2y = by + ch2 + 4;
      cRoundRect(ctx, cx2, c2y, cw2, ch2, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      cPhoto(ctx, loaded.mirror, cx2, c2y, 48, ch2, 0.22, 0.5);
      cBadge(ctx, cx2 + 2.5, c2y + 2.5, '07');
      ctx.font = '700 4px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('タッチレスLEDスマートミラー', cx2 + 52, c2y + 11.5);
      ctx.font = '400 2.6px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(ctx, '洗面台（Lussoストーンボウル）上のミラーキャビネットの下に手を軽くかざすと、センサーが反応してLED照明が点灯します。', cx2 + 52, c2y + 17.5, cw2 - 56, 4.1);

      // Kitchen Row (08 & 09-10)
      const ky = 175, kw = 89, kh = 69, kph = 42;
      cRoundRect(ctx, 14, ky, kw, kh, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      cPhoto(ctx, loaded.espresso, 14, ky, kw, kph, 0.5, 0.5);
      cBadge(ctx, 16.5, ky + 2.5, '08');
      ctx.font = '700 3.9px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('カプセル式エスプレッソマシン', 17.5, ky + kph + 6.5);
      ctx.font = '400 2.45px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(ctx, '水タンクを確認し蓋を開けてカプセルをセット。ボタンを1回押して電源ON、15秒後にもう1回押すと抽出されます。スターターパック付き。', 17.5, ky + kph + 11.5, kw - 7, 3.8);

      const k2x = 14 + kw + 4;
      cRoundRect(ctx, k2x, ky, kw, kh, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      cPhoto(ctx, loaded.kitchen, k2x, ky, kw, kph, 0.5, 0.5);
      cBadge(ctx, k2x + 2.5, ky + 2.5, '09–10');
      ctx.font = '700 3.9px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('洗濯乾燥機・食器洗い機', k2x + 3.5, ky + kph + 6.5);
      ctx.font = '400 2.45px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(ctx, '洗濯乾燥機および食器洗い機はキッチンの白い扉内にビルトインされています。タッチ式電気コンロ、オーブン、電子レンジ、冷蔵庫も完備。', k2x + 3.5, ky + kph + 11.5, kw - 7, 3.8);

      // Waste Sorting (11)
      const wy = 249, wh = 31;
      cRoundRect(ctx, 14, wy, 182, wh, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 3.9px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('ゴミ分別のお願い', 18, wy + 7);
      ctx.font = '700 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS);
      ctx.textAlign = 'right';
      ctx.fillText('手順 11 · ゴミ分別', 192, wy + 7);
      ctx.textAlign = 'left';

      const jBins = [
        { label: '黒いゴミ箱', desc: '一般ゴミ（リサイクル不可）', color: [30, 36, 48] },
        { label: '青いゴミ箱', desc: '紙・段ボール・缶・プラ類', color: [30, 78, 140] },
        { label: '緑の容器', desc: '生ゴミ・食品廃棄物', color: [35, 107, 67] },
      ];
      jBins.forEach((b, i) => {
        const bx = 18 + i * 59;
        cRoundRect(ctx, bx, wy + 11, 56, 16, 1.5);
        ctx.fillStyle = cRgb(BG_TINT);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(bx + 5.5, wy + 19, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = cRgb(b.color);
        ctx.fill();
        ctx.font = '700 2.7px ' + JP_SANS;
        ctx.fillStyle = cRgb(NAVY);
        ctx.fillText(b.label, bx + 10.5, wy + 17.5);
        ctx.font = '400 2.2px ' + JP_SANS;
        ctx.fillStyle = cRgb(MUTED);
        ctx.fillText(b.desc, bx + 10.5, wy + 22.3);
      });

      cFooter(ctx, 2, TOTAL, lockboxCode, details);
      doc.addImage(canvas.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    // --- PAGE 3 ---
    {
      doc.addPage();
      const { canvas, ctx } = createJaCanvas();
      cRunningHeader(ctx, 'CHAPTER 03 · 交通アクセス・ウェスト・アクトン周辺');
      cChapter(ctx, 22, 'CHAPTER 03', '交通アクセス・ウェスト・アクトン周辺', '地下鉄・バス・タクシー・近隣スポット');

      const tryY = 33, tryH = 69, lw = 104, rw = 74;
      cRoundRect(ctx, 14, tryY, lw, tryH, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = cRgb(BORDER);
      ctx.stroke();
      ctx.font = '700 4px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('最寄り駅・バス停', 18, tryY + 8);

      const jStations = [
        { name: 'West Acton 駅（地下鉄）', line: 'セントラル線 — オックスフォード・サーカス＆シティ直通', dist: '0.3 mi', color: TFL_CENTRAL },
        { name: 'North Ealing 駅（地下鉄）', line: 'ピカデリー線 — ヒースロー空港＆ナイツブリッジ直通', dist: '0.7 mi', color: TFL_PICCADILLY },
        { name: 'Walton Way バス停', line: 'ロンドンバス 440系統', dist: '0.2 mi', color: TFL_BUS },
      ];
      jStations.forEach((st, i) => {
        const sy = tryY + 13 + i * 15;
        cRoundRect(ctx, 18, sy, lw - 8, 12.5, 1.4);
        ctx.fillStyle = cRgb(BG_TINT);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(22.5, sy + 6.2, 2, 0, Math.PI * 2);
        ctx.fillStyle = cRgb(st.color);
        ctx.fill();
        ctx.font = '700 2.7px ' + JP_SANS;
        ctx.fillStyle = cRgb(NAVY);
        ctx.fillText(st.name, 26.8, sy + 5.2);
        ctx.font = '400 2.1px ' + JP_SANS;
        ctx.fillStyle = cRgb(MUTED);
        ctx.fillText(st.line, 26.8, sy + 9.6);
        cRoundRect(ctx, 14 + lw - 18.5, sy + 3.2, 12.5, 5.8, 1);
        ctx.fillStyle = cRgb(BRASS_SOFT);
        ctx.fill();
        ctx.font = '700 2.3px ' + MONO;
        ctx.fillStyle = cRgb(NAVY);
        ctx.textAlign = 'center';
        ctx.fillText(st.dist, 14 + lw - 12.25, sy + 7.1);
        ctx.textAlign = 'left';
      });
      ctx.font = '700 2.6px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS);
      ctx.fillText('TfL リアルタイム運行状況を確認 (tfl.gov.uk)  →', 18, tryY + 63.5);

      const rx = 14 + lw + 4;
      cRoundRect(ctx, rx, tryY, rw, tryH, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 4px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('配車・タクシーアプリ', rx + 4, tryY + 8);
      ctx.font = '400 2.4px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(ctx, '大ロンドンエリアで以下の配車サービスが玄関前から利用できます：', rx + 4, tryY + 13.2, rw - 8, 3.6);

      const jApps = [
        ['Uber', '配車'], ['Bolt', '配車'], ['FreeNow!', 'タクシー'],
        ['Gett', '黒タクシー'], ['Addison Lee', 'ハイヤー'], ['Wheely', '送迎'],
      ];
      jApps.forEach((ap, i) => {
        const col = i % 2, row = Math.floor(i / 2);
        const ax = rx + 4 + col * 34, ay = tryY + 23 + row * 10.5;
        cRoundRect(ctx, ax, ay, 31.5, 8.2, 1.2);
        ctx.fillStyle = cRgb(BG_TINT);
        ctx.fill();
        ctx.stroke();
        ctx.font = '700 2.5px ' + JP_SANS;
        ctx.fillStyle = cRgb(NAVY);
        ctx.fillText(ap[0], ax + 2.2, ay + 5.2);
        ctx.font = '400 2px ' + JP_SANS;
        ctx.fillStyle = cRgb(MUTED);
        ctx.textAlign = 'right';
        ctx.fillText(ap[1], ax + 29.4, ay + 5.2);
        ctx.textAlign = 'left';
      });
      cRoundRect(ctx, rx + 4, tryY + 56, rw - 8, 9.5, 1.2);
      ctx.fillStyle = cRgb(BRASS_SOFT);
      ctx.fill();
      ctx.font = '700 2.4px ' + JP_SANS;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('配車用郵便番号：' + details.postcode + ' (' + details.streetShort + ')', rx + 6, tryY + 62);

      // Local Highlights
      ctx.font = '700 4.6px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('徒歩圏内のおすすめスポット', 14, 111.5);
      const jLocals = [
        { dist: '0.2 mi', title: 'North Acton Playing Fields', img: loaded.park, desc: '朝の散歩に最適な広々とした緑地公園。遊具やクリケット・テニス施設があります。' },
        { dist: '0.5 mi', title: "St Gabriel's Church", img: loaded.church, desc: '1930年代の美しい赤レンガ教会。ジョン・ペリングの『受胎告知』などを所蔵。' },
        { dist: '0.7 mi', title: 'The Greystoke Pub', img: loaded.pub, desc: 'North Ealing駅向かいの1930年代パブ。木曜パブクイズ、生演奏、スポーツ観戦も。' },
      ];
      jLocals.forEach((loc, i) => {
        const lx = 14 + i * 62, ly = 115, lh = 69, lph = 38;
        cRoundRect(ctx, lx, ly, 58, lh, 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.stroke();
        cPhoto(ctx, loc.img, lx, ly, 58, lph, 0.5, 0.5);
        cBadge(ctx, lx + 2.5, ly + 2.5, loc.dist);
        ctx.font = '700 3.3px ' + JP_SERIF;
        ctx.fillStyle = cRgb(NAVY);
        ctx.fillText(loc.title, lx + 3, ly + lph + 6);
        ctx.font = '400 2.35px ' + JP_SANS;
        ctx.fillStyle = cRgb(INK_SOFT);
        cDrawWrapped(ctx, loc.desc, lx + 3, ly + lph + 10.6, 52, 3.6);
      });

      // Black Cab Tour Card
      const cy = 191, ch = 87, ciw = 84, cih = 54;
      cRoundRect(ctx, 14, cy, 182, ch, 3);
      ctx.fillStyle = cRgb(NAVY);
      ctx.fill();
      cRoundRect(ctx, 16, cy + 2, 178, ch - 4, 2.2);
      ctx.strokeStyle = 'rgba(200,166,117,0.5)';
      ctx.stroke();
      cPhoto(ctx, loaded.cab, 19, cy + 16.5, ciw, cih, 0.52, 0.5);
      cBadge(ctx, 21.5, cy + 19, 'おすすめ体験');

      const ctxX = 19 + ciw + 6.5, ctxW = 192 - ctxX - 3;
      ctx.font = '700 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(BRASS_LIGHT);
      ctx.fillText('コンシェルジュおすすめ · 手順 12', ctxX, cy + 11);
      ctx.font = '700 4.6px ' + JP_SERIF;
      ctx.fillStyle = '#ffffff';
      const tLines = cDrawWrapped(ctx, 'ロンドン名物ブラックキャブ市内ハイライトツアー', ctxX, cy + 17.5, ctxW, 5.6);
      const dY = cy + 17.5 + tLines * 5.6 + 1.5;
      ctx.font = '400 2.45px ' + JP_SANS;
      ctx.fillStyle = '#d8dee8';
      const dLines = cDrawWrapped(
        ctx,
        '初めてのロンドン観光に最適な貸切半日ツアー。バッキンガム宮殿、ピカデリー・サーカス、ロンドン橋、ロンドン・アイ、ロンドン塔などの名所を専属ガイドの解説付きで巡ります。',
        ctxX,
        dY,
        ctxW,
        3.7
      );
      const bY = dY + dLines * 3.7 + 3.5;
      ctx.font = '700 2.4px ' + JP_SANS;
      ctx.fillStyle = '#f2f5fa';
      ['• 半日ロンドン主要名所ツアー', '• 貸切ブラックキャブ＆専属ガイド', '• 複数の出発時間から選択可能', '• ホテル・滞在先送迎付き'].forEach((b, bi) => {
        ctx.fillText(b, ctxX, bY + bi * 4.5);
      });
      const vBtnY = cy + ch - 13.5;
      cRoundRect(ctx, ctxX, vBtnY, 54, 7.8, 1.5);
      ctx.fillStyle = cRgb(BRASS);
      ctx.fill();
      ctx.font = '700 2.6px ' + JP_SANS;
      ctx.fillStyle = '#ffffff';
      ctx.fillText('Viatorでツアー詳細を見る  →', ctxX + 4, vBtnY + 5);

      cFooter(ctx, 3, TOTAL, lockboxCode, details);
      doc.addImage(canvas.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      doc.link(18, tryY + 59, 68, 7, { url: TFL_URL });
      doc.link(ctxX, vBtnY, 54, 7.8, { url: VIATOR_URL });
    }

    // --- PAGE 4 ---
    {
      doc.addPage();
      const { canvas, ctx } = createJaCanvas();
      cRunningHeader(ctx, 'CHAPTERS 04 & 05 · ルール＆チェックアウト');
      cChapter(ctx, 22, 'CHAPTER 04', 'ハウスルール・設備のお取り扱い', '滞在ルール・リネン類のご案内');

      const jRules = [
        ['最大2名様まで', '宿泊定員の上限'],
        ['静粛時間帯', '毎晩 21:00〜翌9:00'],
        ['室内完全禁煙', '電子タバコ・VAPE含む'],
        ['ペット不可', '敷地内への同伴不可'],
        ['パーティー禁止', '静かな住環境保持のため'],
        ['商業撮影禁止', '商業目的の撮影・収録不可'],
      ];
      jRules.forEach((r, i) => {
        const col = i % 3, row = Math.floor(i / 3);
        const rx = 14 + col * 62, ry = 33 + row * 15;
        cRoundRect(ctx, rx, ry, 58, 12.5, 1.6);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = cRgb(BORDER);
        ctx.stroke();
        ctx.fillStyle = cRgb(BRASS);
        ctx.fillRect(rx, ry, 1.6, 12.5);
        ctx.font = '700 2.7px ' + JP_SANS;
        ctx.fillStyle = cRgb(NAVY);
        ctx.fillText(r[0], rx + 4.5, ry + 5.3);
        ctx.font = '400 2.2px ' + JP_SANS;
        ctx.fillStyle = cRgb(MUTED);
        ctx.fillText(r[1], rx + 4.5, ry + 9.8);
      });

      const py = 67, ph = 108, lw = 84, rw = 94;
      cRoundRect(ctx, 14, py, lw, ph, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      cPhoto(ctx, loaded.linens, 14, py, lw, 56, 0.5, 0.5);
      cBadge(ctx, 16.5, py + 2.5, 'リネンのお願い');
      ctx.font = '700 4px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('白いリネン・タオルのお取り扱い', 18, py + 64);
      cRoundRect(ctx, 18, py + 67.5, 28, 5.4, 1.2);
      ctx.fillStyle = cRgb(RED_BG);
      ctx.fill();
      ctx.font = '700 2.4px ' + JP_SANS;
      ctx.fillStyle = cRgb(RED_INK);
      ctx.fillText('汚損費 £30', 21.5, py + 71.1);
      ctx.font = '400 2.55px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(ctx, '清潔な白いシーツ・タオルは丁寧にお取り扱いください。メイク汚れを含む過度なシミ・汚損が確認された場合、£30の追加料金を申し受けます。ご理解とご協力をお願い申し上げます。', 18, py + 79, lw - 8, 4);

      const ledX = 14 + lw + 4;
      cRoundRect(ctx, ledX, py, rw, ph, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 4.2px ' + JP_SERIF;
      ctx.fillStyle = cRgb(NAVY);
      ctx.fillText('滞在ポリシー・追加料金規定', ledX + 4.5, py + 8.5);

      const jPols = [
        { t: '室内禁煙・VAPE厳禁', f: '£100＋最低2泊分', d: '室内での喫煙は一切禁止です（英国の屋内喫煙違反は最大£20,000の罰金対象）。違反時は追加料金および特殊清掃費が発生します。' },
        { t: 'パーティー・イベント厳禁', f: '£100＋2泊分', d: 'パーティーは固くお断りしております。違反時は即時の2泊分追加料金、特殊清掃費、警察・法的対応およびプラットフォーム停止対象となります。' },
        { t: 'ペット同伴禁止', f: '£100＋2泊分', d: '滞在中のペット同伴が確認された場合、違反金・2泊分の追加料金および必要な清掃費を申し受けます。' },
      ];
      let curY = py + 15;
      jPols.forEach((p, idx) => {
        ctx.font = '700 2.65px ' + JP_SANS;
        ctx.fillStyle = cRgb(NAVY);
        ctx.fillText(p.t, ledX + 4.5, curY);
        ctx.font = '700 2.2px ' + JP_SANS;
        ctx.fillStyle = cRgb(RED_INK);
        ctx.textAlign = 'right';
        ctx.fillText(p.f, ledX + rw - 4.5, curY);
        ctx.textAlign = 'left';
        ctx.font = '400 2.35px ' + JP_SANS;
        ctx.fillStyle = cRgb(INK_SOFT);
        const nl = cDrawWrapped(ctx, p.d, ledX + 4.5, curY + 4.2, rw - 9, 3.6);
        curY += nl * 3.6 + 8.4;
        if (idx < jPols.length - 1) {
          ctx.strokeStyle = cRgb(BORDER);
          ctx.beginPath();
          ctx.moveTo(ledX + 4.5, curY - 4);
          ctx.lineTo(ledX + rw - 4.5, curY - 4);
          ctx.stroke();
        }
      });

      cRoundRect(ctx, ledX + 4.5, py + ph - 20.5, rw - 9, 16, 1.5);
      ctx.fillStyle = cRgb(BG_TINT);
      ctx.fill();
      ctx.stroke();
      ctx.font = '400 2.3px ' + JP_SANS;
      ctx.fillStyle = cRgb(INK_SOFT);
      cDrawWrapped(ctx, 'ホスト（Harry）より：「直接ご挨拶させていただくこともありますが、基本的にはお客様のプライバシーを尊重しております。ご用命はAirbnbメッセージまでお気軽にどうぞ。」', ledX + 7, py + ph - 15.5, rw - 14, 3.6);

      // Chapter 05
      cChapter(ctx, 184, 'CHAPTER 05', 'チェックアウト確認リスト', 'チェックアウト時刻：10:00');
      const chy = 195, chh = 82;
      cRoundRect(ctx, 14, chy, 182, chh, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = cRgb(BORDER);
      ctx.stroke();

      const jChecks = [
        '10:00までにチェックアウトし、パスポート・充電器などのお忘れ物をご確認ください。',
        '残ったゴミは黒（一般ゴミ）・青（リサイクル）・緑（生ゴミ）に分別してください。',
        'バスルームの電動Velux天窓を閉め（「Down」スイッチ）、照明・家電をお切りください。',
        '真ん中のロイヤルブルーの玄関ドアを確実に施錠してください。',
        '左上のグレーのキーボックスへ鍵をご返却ください（暗証番号：' + lockboxCode + '・未返却 £30）。',
      ];
      jChecks.forEach((item, i) => {
        const iy = chy + 6.5 + i * 14.5;
        cRoundRect(ctx, 18, iy, 174, 11.8, 1.5);
        ctx.fillStyle = cRgb(BG_TINT);
        ctx.fill();
        ctx.strokeStyle = cRgb(BORDER);
        ctx.stroke();
        cRoundRect(ctx, 21.5, iy + 3.4, 5, 5, 0.8);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = cRgb(NAVY);
        ctx.lineWidth = 0.35;
        ctx.stroke();
        ctx.font = (i === 4 ? '700 ' : '400 ') + '2.65px ' + JP_SANS;
        ctx.fillStyle = cRgb(i === 4 ? NAVY : INK_SOFT);
        ctx.fillText(item, 29.5, iy + 7.1);
      });

      cFooter(ctx, 4, TOTAL, lockboxCode, details);
      doc.addImage(canvas.toDataURL('image/jpeg', 0.88), 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }
  }

  async function buildAndDownloadPdf(options) {
    if (!global.jspdf || !global.jspdf.jsPDF) {
      throw new Error('PDF library failed to load');
    }
    const { jsPDF } = global.jspdf;
    const lockboxCode = String(options.lockboxCode || '').trim();
    const details = options.details || null;
    const wifiSsid = String((details && details.wifiSsid) || options.wifiSsid || '').trim();
    const wifiPass = String((details && details.wifiPass) || options.wifiPass || '').trim();
    const stay = options.stay || null;
    const lang = options.lang === 'ja' ? 'ja' : 'en';

    if (!lockboxCode || !details || !details.address || !wifiSsid || !wifiPass) {
      throw new Error('Reservation must be verified before downloading PDF');
    }

    // Load all 16 local same-origin images in parallel
    const assetKeys = {
      hero: 'assets/hero-living.jpg',
      step1: 'assets/01-entrance.jpg',
      step2: 'assets/02-lockboxes.jpg',
      step3: 'assets/03-driveway.jpg',
      step4: 'assets/04-blue-door.jpg',
      step5: 'assets/05-living-wifi.jpg',
      bathSuite: 'assets/06-bathroom-suite.jpg',
      velux: 'assets/06-velux-switch.jpg',
      mirror: 'assets/07-mirror-vanity.jpg',
      espresso: 'assets/espresso-station.jpg',
      kitchen: 'assets/09-kitchen.jpg',
      park: 'assets/local-park.jpg',
      church: 'assets/local-church.jpg',
      pub: 'assets/local-pub.jpg',
      cab: 'assets/london-black-cab.jpg',
      linens: 'assets/bedroom-linens.jpg',
    };

    const loaded = {};
    await Promise.all(
      Object.entries(assetKeys).map(async ([k, src]) => {
        loaded[k] = await loadImageElement(src);
      })
    );

    const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    doc.setProperties({
      title: lang === 'ja' ? 'The Executive — ゲスト到着ガイド (London W3)' : 'The Executive — Guest Arrival Dossier (London W3)',
      subject: 'Self check-in instructions, lockbox code, Wi-Fi & residence guide',
      author: 'The Executive · London W3',
    });

    if (lang === 'ja') {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      buildJapanesePdf(doc, loaded, lockboxCode, wifiSsid, wifiPass, stay, details);
      const jaName = stay && stay.checkIn
        ? 'The-Executive-Arrival-Guide-' + stay.checkIn + '-JA.pdf'
        : 'The-Executive-Arrival-Guide-JA.pdf';
      doc.save(jaName);
      return jaName;
    }

    const TOTAL_PAGES = 4;

    // =========================================================================
    // PAGE 1: COVER HERO, ESSENTIAL CODES & CHAPTER 01 (ARRIVAL STEPS 01–04)
    // =========================================================================
    doc.setFillColor(...NAVY);
    doc.roundedRect(14, 11, 182, 50, 3, 3, 'F');
    doc.setDrawColor(...BRASS_LIGHT);
    doc.setLineWidth(0.3);
    doc.roundedRect(16.2, 13.2, 177.6, 45.6, 2.2, 2.2, 'S');

    // Right cover photo inside hero
    addPhoto(doc, loaded.hero, 120, 15, 71.5, 42, 0.5, 0.55);

    // Left cover typography
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...BRASS_LIGHT);
    doc.text('GUEST ARRIVAL DOSSIER  ·  WEST ACTON, LONDON', 20, 21.5);

    doc.setFont('times', 'bold');
    doc.setFontSize(26);
    doc.setTextColor(...WHITE);
    doc.text('The Executive', 20, 31.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(236, 239, 244);
    doc.text(details.address, 20, 38);

    doc.setFontSize(7.8);
    doc.setTextColor(198, 206, 218);
    doc.text('Private 1-Bedroom Residence  ·  Hosted by Harry & Co-host Vasileios', 20, 43.5);

    if (stay && stay.checkIn && stay.checkOut) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...BRASS_LIGHT);
      doc.text('Verified Stay: ' + stay.checkIn + '  to  ' + stay.checkOut, 20, 49.2);
    }

    // Clickable Google Maps pill inside cover
    doc.setFillColor(...BRASS);
    doc.roundedRect(20, 51.5, 43, 5.6, 1.3, 1.3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...WHITE);
    doc.textWithLink('Open in Google Maps  ->', 22.8, 55.2, { url: details.mapsUrl });

    // 4-Column Essentials Strip (y = 65..98)
    const stripY = 65;
    const stripH = 33;
    const colW = 182 / 4;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.roundedRect(14, stripY, 182, stripH, 2.5, 2.5, 'FD');
    doc.setFillColor(...BRASS);
    doc.rect(14, stripY, 182, 1.1, 'F');

    for (let i = 1; i < 4; i++) {
      doc.setDrawColor(...BORDER);
      doc.line(14 + colW * i, stripY + 3, 14 + colW * i, stripY + stripH - 3);
    }

    // Cell 1: Schedule
    let cx = 17.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...BRASS);
    doc.text('SCHEDULE', cx, stripY + 6.5);
    doc.setFont('times', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...NAVY);
    doc.text('16:00 - 23:00', cx, stripY + 13.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...INK_SOFT);
    doc.text('Check-in: 4:00 - 11:00 PM', cx, stripY + 19.5);
    doc.text('Checkout: by 10:00 AM', cx, stripY + 24);
    doc.setTextColor(...MUTED);
    doc.text('Self check-in via lockbox', cx, stripY + 28.5);

    // Cell 2: Lockbox Code (Highlighted!)
    cx = 14 + colW + 3.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...BRASS);
    doc.text('LOCKBOX CODE', cx, stripY + 6.5);
    doc.setFillColor(...BRASS_SOFT);
    doc.roundedRect(cx, stripY + 8.5, 34, 8.2, 1.5, 1.5, 'F');
    doc.setFont('courier', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...NAVY);
    doc.text(lockboxCode, cx + 3.2, stripY + 14.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...INK_SOFT);
    doc.text('Top-left grey lockbox', cx, stripY + 21.5);
    doc.text('Enter via middle blue door', cx, stripY + 26);
    doc.setTextColor(...AMBER_INK);
    doc.text('£30 fee if keys unreturned', cx, stripY + 30.2);

    // Cell 3: 10 Gbps Fibre Wi-Fi
    cx = 14 + colW * 2 + 3.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...BRASS);
    doc.text('10 GBPS FIBRE WI-FI', cx, stripY + 6.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text('NETWORK', cx, stripY + 11.2);
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...NAVY);
    doc.text(wifiSsid, cx, stripY + 15);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text('PASSWORD', cx, stripY + 19.8);
    doc.setFont('courier', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...NAVY);
    doc.text(wifiPass, cx, stripY + 24);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...INK_SOFT);
    doc.text('Unlimited · 10 Gigabit/sec', cx, stripY + 29.2);

    // Cell 4: Parking
    cx = 14 + colW * 3 + 3.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...BRASS);
    doc.text('PARKING & POSTCODE', cx, stripY + 6.5);
    doc.setFont('courier', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...NAVY);
    doc.text(details.postcode, cx, stripY + 13.8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...INK_SOFT);
    doc.text('1 allocated driveway spot', cx, stripY + 19.5);
    doc.setTextColor(...RED_INK);
    doc.setFont('helvetica', 'bold');
    doc.text('No street parking Mon-Fri', cx, stripY + 24.5);
    doc.setFont('helvetica', 'normal');
    doc.text('10:00-11:00 & 14:00-15:00', cx, stripY + 28.8);

    // Chapter 01 Heading
    drawChapterTitle(doc, 105.5, 'Chapter 01', 'Arrival & Self Check-In', 'Steps 01-04  ·  Lockbox Code ' + lockboxCode);

    // Steps 01–03 Portrait Row (y = 117..229)
    const pCardW = 58;
    const pGap = 4;
    const pPhotoH = 68;
    const pCardY = 117;
    const pCardH = 112;

    const pCards = [
      {
        num: '01',
        title: 'Building Entrance',
        img: loaded.step1,
        body: 'Arrive at ' + details.addressShort + '. Look for house number ' + details.houseNumber + ' beside the white front entrance door.',
        note: null,
      },
      {
        num: '02',
        title: 'Grey Lockbox (Top Left)',
        img: loaded.step2,
        body: 'Use the top-left grey Master Lock lockbox to access keys. Code: ' + lockboxCode + '.',
        note: { bg: AMBER_BG, fg: AMBER_INK, text: 'Checkout: lock up & return keys here (£30 fee for unreturned keys).' },
      },
      {
        num: '03',
        title: 'Driveway Parking',
        img: loaded.step3,
        body: 'One allocated parking spot is reserved on our front driveway. Do not park on the street.',
        note: { bg: RED_BG, fg: RED_INK, text: 'Permit only Mon-Fri 10:00-11:00 & 14:00-15:00 (penalty ticket).' },
      },
    ];

    pCards.forEach((c, idx) => {
      const x = 14 + idx * (pCardW + pGap);
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.28);
      doc.roundedRect(x, pCardY, pCardW, pCardH, 2, 2, 'FD');
      addPhoto(doc, c.img, x, pCardY, pCardW, pPhotoH, 0.5, 0.5);
      drawBadge(doc, x + 2.5, pCardY + 2.5, c.num);

      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...NAVY);
      doc.text(c.title, x + 3.2, pCardY + pPhotoH + 6.2);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      doc.setTextColor(...INK_SOFT);
      const lines = doc.splitTextToSize(c.body, pCardW - 6.4);
      doc.text(lines, x + 3.2, pCardY + pPhotoH + 11);

      if (c.note) {
        const noteLines = doc.splitTextToSize(c.note.text, pCardW - 9.4);
        const noteH = noteLines.length * 3.5 + 3.6;
        const noteY = pCardY + pCardH - noteH - 2.6;
        doc.setFillColor(...c.note.bg);
        doc.roundedRect(x + 2.6, noteY, pCardW - 5.2, noteH, 1.3, 1.3, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(...c.note.fg);
        doc.text(noteLines, x + 4.4, noteY + 4.1);
      }
    });

    // Step 04 Wide Horizontal Split Card (y = 233..280)
    const s4Y = 233;
    const s4H = 47;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.28);
    doc.roundedRect(14, s4Y, 182, s4H, 2, 2, 'FD');
    addPhoto(doc, loaded.step4, 14, s4Y, 84, s4H, 0.5, 0.5);
    drawBadge(doc, 16.5, s4Y + 2.5, '04');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...BRASS);
    doc.text('PRIVATE FLAT ENTRANCE', 103, s4Y + 9);
    doc.setFont('times', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...NAVY);
    doc.text('Middle Royal-Blue Door', 103, s4Y + 15.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...INK_SOFT);
    const s4Text = doc.splitTextToSize(
      'Once inside the main building hallway, unlock the middle royal-blue door straight ahead (shown on the left of the photo). Note that the blue door with the "Premium London Stay" plaque sits on the adjacent wall at a 90° angle to the right — your flat entrance is the middle door facing you.',
      88
    );
    doc.text(s4Text, 103, s4Y + 21);

    drawFooter(doc, 1, TOTAL_PAGES, lockboxCode, details);

    // =========================================================================
    // PAGE 2: CHAPTER 02 — INSIDE THE RESIDENCE (STEPS 05–11)
    // =========================================================================
    doc.addPage();
    drawRunningHeader(doc, 'CHAPTER 02  ·  INSIDE THE RESIDENCE');
    drawChapterTitle(doc, 22, 'Chapter 02', 'Inside the Residence', 'Steps 05-11  ·  Wi-Fi, Controls & Appliances');

    // Step 05: 10 Gbps Wi-Fi Horizontal Split (y = 33..81)
    const s5Y = 33;
    const s5H = 48;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(14, s5Y, 182, s5H, 2, 2, 'FD');
    addPhoto(doc, loaded.step5, 14, s5Y, 72, s5H, 0.5, 0.5);
    drawBadge(doc, 16.5, s5Y + 2.5, '05');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...BRASS);
    doc.text('10 GBPS UNLIMITED FULL-FIBRE BROADBAND', 91, s5Y + 8);
    doc.setFont('times', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...NAVY);
    doc.text('10-Gigabit Fibre Wi-Fi', 91, s5Y + 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...INK_SOFT);
    const wifiDesc = doc.splitTextToSize(
      'Unlimited ultrafast 10-Gigabit per second (10 Gbps) Wi-Fi covers the entire flat. ("10Gb" in the network name refers to 10 gigabit/sec speed — NOT a 10 GB data cap.)',
      100
    );
    doc.text(wifiDesc, 91, s5Y + 19.2);

    // Wi-Fi Credentials Boxes
    doc.setFillColor(...BG_TINT);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(91, s5Y + 31.5, 58, 12.5, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...MUTED);
    doc.text('NETWORK NAME (SSID)', 93.5, s5Y + 35.8);
    doc.setFont('courier', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    doc.text(wifiSsid, 93.5, s5Y + 41.2);

    doc.setFillColor(...BG_TINT);
    doc.roundedRect(152, s5Y + 31.5, 40, 12.5, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.3);
    doc.setTextColor(...MUTED);
    doc.text('PASSWORD', 154.5, s5Y + 35.8);
    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text(wifiPass, 154.5, s5Y + 41.2);

    // Steps 06 & 07: Bathroom Suite Module (y = 86..170)
    const bathY = 86;
    const bathH = 84;
    const bathLeftW = 56;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(14, bathY, bathLeftW, bathH, 2, 2, 'FD');
    addPhoto(doc, loaded.bathSuite, 14, bathY, bathLeftW, 63, 0.45, 0.5);
    drawBadge(doc, 16.5, bathY + 2.5, 'Bathroom Suite');
    doc.setFont('times', 'bold');
    doc.setFontSize(10.2);
    doc.setTextColor(...NAVY);
    doc.text('Marble & Cedar Bath', 17, bathY + 68.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...INK_SOFT);
    doc.text(
      doc.splitTextToSize('Lusso stone vanity, monsoon shower, solar Velux skylight & LED mirror.', bathLeftW - 6),
      17,
      bathY + 73
    );

    // Right stacked controls (06 & 07)
    const ctrlX = 74;
    const ctrlW = 122;
    const ctrlH = 40;

    // 06 Velux
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(ctrlX, bathY, ctrlW, ctrlH, 2, 2, 'FD');
    addPhoto(doc, loaded.velux, ctrlX, bathY, 48, ctrlH, 0.5, 0.5);
    drawBadge(doc, ctrlX + 2.5, bathY + 2.5, '06');
    doc.setFont('times', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...NAVY);
    doc.text('Electric Velux Window', ctrlX + 52, bathY + 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...INK_SOFT);
    doc.text(
      doc.splitTextToSize(
        'Use the wireless wall switch to control the solar-powered bathroom skylight window. Press "Up" once to open, and press "Down" once to shut.',
        ctrlW - 56
      ),
      ctrlX + 52,
      bathY + 17.5
    );

    // 07 Smart Mirror
    const ctrl2Y = bathY + ctrlH + 4;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(ctrlX, ctrl2Y, ctrlW, ctrlH, 2, 2, 'FD');
    addPhoto(doc, loaded.mirror, ctrlX, ctrl2Y, 48, ctrlH, 0.22, 0.5);
    drawBadge(doc, ctrlX + 2.5, ctrl2Y + 2.5, '07');
    doc.setFont('times', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...NAVY);
    doc.text('Illuminated Smart Mirror', ctrlX + 52, ctrl2Y + 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...INK_SOFT);
    doc.text(
      doc.splitTextToSize(
        'Swipe your hand gently underneath the bathroom mirror cabinet (above the Lusso stone basin) to activate the touchless LED light sensor.',
        ctrlW - 56
      ),
      ctrlX + 52,
      ctrl2Y + 17.5
    );

    // Steps 08 & 09–10 Kitchen Row (y = 175..244)
    const kY = 175;
    const kW = 89;
    const kH = 69;
    const kPhotoH = 42;

    // 08 Espresso
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(14, kY, kW, kH, 2, 2, 'FD');
    addPhoto(doc, loaded.espresso, 14, kY, kW, kPhotoH, 0.5, 0.5);
    drawBadge(doc, 16.5, kY + 2.5, '08');
    doc.setFont('times', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...NAVY);
    doc.text('Capsule Espresso Machine', 17.5, kY + kPhotoH + 6.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...INK_SOFT);
    doc.text(
      doc.splitTextToSize(
        'Ensure water is in the tank, lift the lid and insert a capsule. Press any button once to power on, then press again after 15 seconds to pour. One starter pack of capsules is provided.',
        kW - 7
      ),
      17.5,
      kY + kPhotoH + 11.5
    );

    // 09-10 Kitchen
    const k2X = 14 + kW + 4;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(k2X, kY, kW, kH, 2, 2, 'FD');
    addPhoto(doc, loaded.kitchen, k2X, kY, kW, kPhotoH, 0.5, 0.5);
    drawBadge(doc, k2X + 2.5, kY + 2.5, '09 - 10');
    doc.setFont('times', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...NAVY);
    doc.text('Washer / Dryer & Dishwasher', k2X + 3.5, kY + kPhotoH + 6.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...INK_SOFT);
    doc.text(
      doc.splitTextToSize(
        'Both the washer/dryer and dishwasher are integrated behind the white Shaker cupboards in the kitchen, alongside the touch-control electric hob, built-in oven, microwave, and fridge/freezer.',
        kW - 7
      ),
      k2X + 3.5,
      kY + kPhotoH + 11.5
    );

    // Step 11 Waste & Recycling Sorting Bar (y = 249..280)
    const wY = 249;
    const wH = 31;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(14, wY, 182, wH, 2, 2, 'FD');
    doc.setFont('times', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(...NAVY);
    doc.text('Waste & Recycling Sorting', 18, wY + 7);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...BRASS);
    doc.text('STEP 11  ·  SUSTAINABILITY', 192, wY + 7, { align: 'right' });

    const bins = [
      { label: 'Black Bin', desc: 'General non-recyclable rubbish', color: [30, 36, 48] },
      { label: 'Blue Bin', desc: 'Paper, cardboard, cans & plastics', color: [30, 78, 140] },
      { label: 'Green Caddy', desc: 'Organic kitchen & food waste', color: [35, 107, 67] },
    ];
    const binW = 56;
    bins.forEach((b, i) => {
      const bx = 18 + i * (binW + 3);
      doc.setFillColor(...BG_TINT);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(bx, wY + 11, binW, 16, 1.5, 1.5, 'FD');
      doc.setFillColor(...b.color);
      doc.circle(bx + 5.5, wY + 19, 2.6, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...NAVY);
      doc.text(b.label, bx + 10.5, wY + 17.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...MUTED);
      doc.text(b.desc, bx + 10.5, wY + 22.3);
    });

    drawFooter(doc, 2, TOTAL_PAGES, lockboxCode, details);

    // =========================================================================
    // PAGE 3: CHAPTER 03 — TRANSIT, WEST ACTON & LONDON BLACK CAB TOUR
    // =========================================================================
    doc.addPage();
    drawRunningHeader(doc, 'CHAPTER 03  ·  GETTING AROUND & WEST ACTON');
    drawChapterTitle(doc, 22, 'Chapter 03', 'Getting Around & West Acton', 'Underground, Bus, Taxis & Local Highlights');

    // Transit & Private Hire 2-Column Panel (y = 33..102)
    const trY = 33;
    const trH = 69;
    const leftTrW = 104;
    const rightTrW = 74;

    // Left: Tube & Bus
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(14, trY, leftTrW, trH, 2, 2, 'FD');
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text('West Acton Connections', 18, trY + 8);

    const stations = [
      { name: 'West Acton Underground', line: 'Central Line — direct to Oxford Circus & The City', dist: '0.3 mi', color: TFL_CENTRAL },
      { name: 'North Ealing Underground', line: 'Piccadilly Line — direct to Heathrow & Knightsbridge', dist: '0.7 mi', color: TFL_PICCADILLY },
      { name: 'Walton Way Bus Stop', line: 'London Bus Route 440', dist: '0.2 mi', color: TFL_BUS },
    ];
    stations.forEach((st, i) => {
      const sy = trY + 13 + i * 15;
      doc.setFillColor(...BG_TINT);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(18, sy, leftTrW - 8, 12.5, 1.4, 1.4, 'FD');
      doc.setFillColor(...st.color);
      doc.circle(22.5, sy + 6.2, 2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...NAVY);
      doc.text(st.name, 26.8, sy + 5.2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(...MUTED);
      doc.text(st.line, 26.8, sy + 9.6);
      doc.setFillColor(...BRASS_SOFT);
      doc.roundedRect(14 + leftTrW - 18.5, sy + 3.2, 12.5, 5.8, 1, 1, 'F');
      doc.setFont('courier', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(...NAVY);
      doc.text(st.dist, 14 + leftTrW - 12.25, sy + 7.2, { align: 'center' });
    });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...BRASS);
    doc.textWithLink('Check Live TfL Line Status (tfl.gov.uk)  ->', 18, trY + 63.5, { url: TFL_URL });

    // Right: Private Hire & Taxi Apps
    const rX = 14 + leftTrW + 4;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(rX, trY, rightTrW, trH, 2, 2, 'FD');
    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text('Private Hire & Taxi Apps', rX + 4, trY + 8);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...INK_SOFT);
    doc.text(doc.splitTextToSize('All major Greater London services pick up right outside ' + details.streetShort + ':', rightTrW - 8), rX + 4, trY + 13.2);

    const apps = [
      ['Uber', 'Ride'],
      ['Bolt', 'Ride'],
      ['FreeNow!', 'Cab'],
      ['Gett', 'Black Cab'],
      ['Addison Lee', 'Exec'],
      ['Wheely', 'Chauffeur'],
    ];
    apps.forEach((ap, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const ax = rX + 4 + col * 34;
      const ay = trY + 23 + row * 10.5;
      doc.setFillColor(...BG_TINT);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(ax, ay, 31.5, 8.2, 1.2, 1.2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...NAVY);
      doc.text(ap[0], ax + 2.4, ay + 5.3);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(...MUTED);
      doc.text(ap[1], ax + 29.2, ay + 5.3, { align: 'right' });
    });

    doc.setFillColor(...BRASS_SOFT);
    doc.roundedRect(rX + 4, trY + 56, rightTrW - 8, 9.5, 1.2, 1.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(...NAVY);
    doc.text('Driver Postcode: ' + details.postcode + ' (' + details.streetShort + ')', rX + 6.5, trY + 62);

    // Local Neighbourhood Highlights (y = 108..190)
    doc.setFont('times', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...NAVY);
    doc.text('Steps from Your Door', 14, 111.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...MUTED);
    doc.text('Local highlights within walking distance', 196, 111.5, { align: 'right' });

    const locals = [
      {
        dist: '0.2 mi',
        title: 'North Acton Playing Fields',
        img: loaded.park,
        desc: 'Wide open green space ideal for morning walks, with a playground plus cricket and tennis facilities.',
      },
      {
        dist: '0.5 mi',
        title: "St Gabriel's Church",
        img: loaded.church,
        desc: "1930s architectural landmark housing John Pelling's The Annunciation and 1870 George Tinworth stone friezes.",
      },
      {
        dist: '0.7 mi',
        title: 'The Greystoke Pub',
        img: loaded.pub,
        desc: 'Classic 1930s local opposite North Ealing Tube with Thursday pub quizzes, live music, and international sport.',
      },
    ];
    const locY = 115;
    const locH = 69;
    const locPhotoH = 38;
    locals.forEach((loc, i) => {
      const lx = 14 + i * (58 + 4);
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(lx, locY, 58, locH, 2, 2, 'FD');
      addPhoto(doc, loc.img, lx, locY, 58, locPhotoH, 0.5, 0.5);
      drawBadge(doc, lx + 2.5, locY + 2.5, loc.dist);
      doc.setFont('times', 'bold');
      doc.setFontSize(10.4);
      doc.setTextColor(...NAVY);
      doc.text(loc.title, lx + 3.2, locY + locPhotoH + 6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(...INK_SOFT);
      doc.text(doc.splitTextToSize(loc.desc, 51.6), lx + 3.2, locY + locPhotoH + 10.6);
    });

    // Concierge Pick — Classic London Black Cab Tour (y = 191..278)
    const cabY = 191;
    const cabH = 87;
    const cabImgW = 84;
    const cabImgH = 54;
    doc.setFillColor(...NAVY);
    doc.roundedRect(14, cabY, 182, cabH, 3, 3, 'F');
    doc.setDrawColor(...BRASS_LIGHT);
    doc.setLineWidth(0.25);
    doc.roundedRect(16, cabY + 2, 178, cabH - 4, 2.2, 2.2, 'S');

    // Framed wide black cab photo (preserves full bumper-to-bumper side profile!)
    addPhoto(doc, loaded.cab, 19, cabY + 16.5, cabImgW, cabImgH, 0.52, 0.5);
    drawBadge(doc, 21.5, cabY + 19, 'Concierge Pick');

    const cabTextX = 19 + cabImgW + 6.5;
    const cabTextW = 192 - cabTextX - 3;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...BRASS_LIGHT);
    doc.text('RECOMMENDED EXPERIENCE  ·  STEP 12', cabTextX, cabY + 11);

    doc.setFont('times', 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(...WHITE);
    const cabTitleLines = doc.splitTextToSize('Classic London Black Cab Highlights Tour', cabTextW);
    doc.text(cabTitleLines, cabTextX, cabY + 18);

    const descStartY = cabY + 18 + cabTitleLines.length * 5.8 + 1.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(216, 222, 232);
    const cabDesc = doc.splitTextToSize(
      'An excellent choice for first-time visitors, this private half-day tour takes you around London in a classic black cab. Pass Buckingham Palace, Piccadilly Circus, London Bridge, the London Eye, and the Tower of London with a local driver/guide sharing history at every stop.',
      cabTextW
    );
    doc.text(cabDesc, cabTextX, descStartY);

    const bulletsStartY = descStartY + cabDesc.length * 3.5 + 4.5;
    const bullets = [
      '•  Half-day London highlights tour',
      '•  Private driver/guide in black cab',
      '•  Multiple departure times available',
      '•  Pickup & drop-off included',
    ];
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(242, 245, 250);
    bullets.forEach((b, idx) => {
      doc.text(b, cabTextX, bulletsStartY + idx * 4.7);
    });

    const btnY = cabY + cabH - 13.5;
    doc.setFillColor(...BRASS);
    doc.roundedRect(cabTextX, btnY, 48, 7.8, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...WHITE);
    doc.textWithLink('Explore Tour on Viator  ->', cabTextX + 4.5, btnY + 5.1, { url: VIATOR_URL });

    drawFooter(doc, 3, TOTAL_PAGES, lockboxCode, details);

    // =========================================================================
    // PAGE 4: CHAPTERS 04 & 05 — ETIQUETTE, POLICIES & DEPARTURE CHECKLIST
    // =========================================================================
    doc.addPage();
    drawRunningHeader(doc, 'CHAPTERS 04 & 05  ·  ETIQUETTE & DEPARTURE');
    drawChapterTitle(doc, 22, 'Chapter 04', 'Residence Etiquette & Care', 'House Rules & Linens Care');

    // 6-Tile Etiquette Grid (3x2, y = 33..63)
    const rules = [
      ['Up to 2 Guests', 'Maximum overnight occupancy'],
      ['Quiet Hours', '9:00 PM - 9:00 AM nightly'],
      ['Strictly Non-Smoking', 'Includes vaping & e-cigarettes'],
      ['No Pets', 'Not permitted on premises'],
      ['No Parties or Events', 'Residential tranquillity preserved'],
      ['No Commercial Shoots', 'No commercial filming or shoots'],
    ];
    rules.forEach((r, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const rx = 14 + col * 62;
      const ry = 33 + row * 15;
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(rx, ry, 58, 12.5, 1.6, 1.6, 'FD');
      doc.setFillColor(...BRASS);
      doc.rect(rx, ry, 1.6, 12.5, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.1);
      doc.setTextColor(...NAVY);
      doc.text(r[0], rx + 4.5, ry + 5.2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.9);
      doc.setTextColor(...MUTED);
      doc.text(r[1], rx + 4.5, ry + 9.8);
    });

    // 2-Column Linens Care & Policies Ledger (y = 67..175)
    const polY = 67;
    const polH = 108;
    const linW = 84;
    const ledW = 94;

    // Left: Bedroom & White Linens Care
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(14, polY, linW, polH, 2, 2, 'FD');
    addPhoto(doc, loaded.linens, 14, polY, linW, 56, 0.5, 0.5);
    drawBadge(doc, 16.5, polY + 2.5, 'Linens Care');

    doc.setFont('times', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text('White Linens & Towels', 18, polY + 64);

    doc.setFillColor(...RED_BG);
    doc.roundedRect(18, polY + 67.5, 29, 5.4, 1.2, 1.2, 'F');
    doc.setFont('courier', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...RED_INK);
    doc.text('£30 Stain Fee', 20.5, polY + 71.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...INK_SOFT);
    doc.text(
      doc.splitTextToSize(
        'Please take good care of our crisp white linens and towels throughout your stay. Unreasonable staining — including makeup stains — incurs an additional fee of £30. We greatly appreciate your care and understanding.',
        linW - 8
      ),
      18,
      polY + 79
    );

    // Right: Stay Policies & Surcharges Ledger
    const ledX = 14 + linW + 4;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(ledX, polY, ledW, polH, 2, 2, 'FD');
    doc.setFont('times', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(...NAVY);
    doc.text('Stay Policies & Surcharges', ledX + 4.5, polY + 8.5);

    const policies = [
      {
        title: 'Strictly No Smoking or Vaping',
        fee: '£100 + 2-Day Surcharge',
        desc: 'Smoking is prohibited anywhere inside (UK indoor fines up to £20,000). Evidence incurs an additional fee, at minimum a 2-day surcharge, and potential deep cleaning.',
      },
      {
        title: 'Zero Tolerance for Parties',
        fee: '£100 + 2-Day Surcharge',
        desc: 'Evidence of a party immediately incurs a 2-day surcharge, potential deep cleaning fee, police/court involvement, and Airbnb platform removal.',
      },
      {
        title: 'No Pets Permitted',
        fee: '£100 + 2-Day Surcharge',
        desc: 'Evidence of a pet during your stay incurs the rule breach fee, a 2-day surcharge, and any necessary deep cleaning costs.',
      },
    ];
    let py = polY + 14.5;
    policies.forEach((p, idx) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...NAVY);
      doc.text(p.title, ledX + 4.5, py);

      doc.setFont('courier', 'bold');
      doc.setFontSize(6.6);
      doc.setTextColor(...RED_INK);
      doc.text(p.fee, ledX + ledW - 4.5, py, { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.3);
      doc.setTextColor(...INK_SOFT);
      const plines = doc.splitTextToSize(p.desc, ledW - 9);
      doc.text(plines, ledX + 4.5, py + 4.2);

      py += plines.length * 3.5 + 8;
      if (idx < policies.length - 1) {
        doc.setDrawColor(...BORDER);
        doc.line(ledX + 4.5, py - 3.6, ledX + ledW - 4.5, py - 3.6);
      }
    });

    // Host Note Box
    doc.setFillColor(...BG_TINT);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(ledX + 4.5, polY + polH - 18.5, ledW - 9, 14, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.3);
    doc.setTextColor(...INK_SOFT);
    doc.text(
      doc.splitTextToSize(
        'Host Note (Harry): "I like to say hello in person, and keep to myself otherwise — please message anytime via Airbnb if you need anything."',
        ledW - 14
      ),
      ledX + 7,
      polY + polH - 13.4
    );

    // Chapter 05: Departure Checklist (y = 183..278)
    drawChapterTitle(doc, 184, 'Chapter 05', 'Departure Checklist', 'Checkout by 10:00 AM');

    const chkY = 195;
    const chkH = 82;
    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(14, chkY, 182, chkH, 2, 2, 'FD');

    const checklist = [
      'Check out by 10:00 AM and do a final sweep for passports, chargers, and personal belongings.',
      'Sort any remaining waste into the Black (rubbish), Blue (recycling), and Green (food waste) bins.',
      'Close the electric Velux bathroom window ("Down" switch) and switch off all lights and appliances.',
      'Lock the middle royal-blue entrance door securely behind you.',
      'Return the keys to the top-left grey lockbox (Code: ' + lockboxCode + ') — £30 charge applies for unreturned keys.',
    ];

    checklist.forEach((item, i) => {
      const iy = chkY + 6.5 + i * 14.5;
      doc.setFillColor(...BG_TINT);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(18, iy, 174, 11.8, 1.5, 1.5, 'FD');
      doc.setFillColor(...WHITE);
      doc.setDrawColor(...NAVY);
      doc.setLineWidth(0.35);
      doc.roundedRect(21.5, iy + 3.4, 5, 5, 0.8, 0.8, 'FD');
      doc.setFont('helvetica', i === 4 ? 'bold' : 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...(i === 4 ? NAVY : INK_SOFT));
      doc.text(item, 29.5, iy + 7.2);
    });

    drawFooter(doc, 4, TOTAL_PAGES, lockboxCode, details);

    const filename = stay && stay.checkIn
      ? 'The-Executive-Arrival-Guide-' + stay.checkIn + '.pdf'
      : 'The-Executive-Arrival-Guide.pdf';
    doc.save(filename);
    return filename;
  }

  global.ExecutivePdfBuilder = { buildAndDownloadPdf };
})(window);
