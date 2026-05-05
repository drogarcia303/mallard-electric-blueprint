import { useState, useRef, useEffect } from 'react'
import Head from 'next/head'

export default function BlueprintGenerator() {
  const [sourceImage, setSourceImage] = useState(null)
  const [originalWidth, setOriginalWidth] = useState(0)
  const [originalHeight, setOriginalHeight] = useState(0)
  const [filename, setFilename] = useState('')
  const [previewUrl, setPreviewUrl] = useState(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [previewInfo, setPreviewInfo] = useState('Upload an image to begin')

  // Form state
  const [widthFt, setWidthFt] = useState('')
  const [widthIn, setWidthIn] = useState('')
  const [heightFt, setHeightFt] = useState('')
  const [heightIn, setHeightIn] = useState('')
  const [gridUnit, setGridUnit] = useState('12')
  const [lineThickness, setLineThickness] = useState(1.5)
  const [bgDarkness, setBgDarkness] = useState(85)
  const [gridOpacity, setGridOpacity] = useState(30)
  const [showGrid, setShowGrid] = useState(true)
  const [showDimensions, setShowDimensions] = useState(true)
  const [edgeEnhance, setEdgeEnhance] = useState(false)

  // Canvas refs
  const sourceCanvasRef = useRef(null)
  const previewCanvasRef = useRef(null)
  const exportCanvasRef = useRef(null)
  const fileInputRef = useRef(null)
  const containerRef = useRef(null)

  // Store latest settings in refs so callbacks don't need them as deps
  const settingsRef = useRef({})
  useEffect(() => {
    settingsRef.current = {
      widthFt, widthIn, heightFt, heightIn, gridUnit,
      lineThickness, bgDarkness, gridOpacity,
      showGrid, showDimensions, edgeEnhance
    }
  })

  // ─── Drawing helpers ────────────────────────────────────────────────────────

  function drawGrid(ctx, w, h, opacity, thickness, gUnit, pxPerInX, pxPerInY, scale) {
    ctx.save()
    ctx.strokeStyle = `rgba(147, 197, 253, ${opacity})`
    ctx.lineWidth = Math.max(0.5, thickness * scale * 0.5)

    let gridSpacingPx
    if (pxPerInX > 0 && pxPerInY > 0) {
      gridSpacingPx = gUnit * Math.min(pxPerInX, pxPerInY) * scale
    } else {
      gridSpacingPx = Math.max(w, h) / 20
    }

    for (let x = gridSpacingPx; x < w; x += gridSpacingPx) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
    }
    for (let y = gridSpacingPx; y < h; y += gridSpacingPx) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
    }

    ctx.strokeStyle = `rgba(147, 197, 253, ${opacity * 1.5})`
    ctx.lineWidth = Math.max(1, thickness * scale)
    for (let x = gridSpacingPx * 4; x < w; x += gridSpacingPx * 4) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
    }
    for (let y = gridSpacingPx * 4; y < h; y += gridSpacingPx * 4) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
    }

    ctx.restore()
  }

  function drawDimensions(ctx, w, h, wFt, wIn, hFt, hIn, realWidthIn, realHeightIn, hasRealDim) {
    ctx.save()
    ctx.fillStyle = 'rgba(147, 197, 253, 0.9)'
    ctx.font = `bold ${Math.max(12, Math.round(14 * (w / 800)))}px system-ui, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const widthLabel = hasRealDim ? `${wFt}' ${wIn}"` : `${w}px`
    const widthY = 22

    ctx.strokeStyle = 'rgba(147, 197, 253, 0.6)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(0, widthY + 12)
    ctx.lineTo(w, widthY + 12)
    ctx.moveTo(0, widthY + 7)
    ctx.lineTo(0, widthY + 17)
    ctx.moveTo(w, widthY + 7)
    ctx.lineTo(w, widthY + 17)
    ctx.stroke()

    ctx.fillText(widthLabel, w / 2, widthY)

    ctx.textAlign = 'left'
    ctx.save()
    ctx.translate(w - 28, h / 2)
    ctx.rotate(-Math.PI / 2)
    const heightLabel = hasRealDim ? `${hFt}' ${hIn}"` : `${h}px`
    ctx.fillText(heightLabel, 0, 0)
    ctx.restore()

    ctx.fillStyle = 'rgba(59, 130, 246, 0.8)'
    ctx.font = `bold ${Math.max(10, Math.round(11 * (w / 800)))}px system-ui, sans-serif`
    ctx.fillText('BLUEPRINT', 10, h - 16)

    ctx.restore()
  }

  // ─── Core generation ────────────────────────────────────────────────────────

  function getRealDimensions() {
    const s = settingsRef.current
    const wFt = parseInt(s.widthFt) || 0
    const wIn = parseInt(s.widthIn) || 0
    const hFt = parseInt(s.heightFt) || 0
    const hIn = parseInt(s.heightIn) || 0
    return {
      realWidthIn: wFt * 12 + wIn,
      realHeightIn: hFt * 12 + hIn,
      hasRealDim: wFt * 12 + wIn > 0 && hFt * 12 + hIn > 0
    }
  }

  function generateBlueprint(img, imgW, imgH) {
    if (!img) return
    const sourceCanvas = sourceCanvasRef.current
    const previewCanvas = previewCanvasRef.current
    if (!sourceCanvas || !previewCanvas) return

    const s = settingsRef.current
    const sctx = sourceCanvas.getContext('2d')
    sourceCanvas.width = imgW
    sourceCanvas.height = imgH
    sctx.drawImage(img, 0, 0)

    const imgData = sctx.getImageData(0, 0, imgW, imgH)
    const data = imgData.data
    const blueBase = Math.round(20 + (s.bgDarkness / 100) * 15)

    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      const inverted = 255 - gray
      data[i]     = Math.round(blueBase * 0.3)
      data[i + 1] = Math.round(blueBase * 0.56 + inverted * 0.3)
      data[i + 2] = Math.min(255, Math.round(blueBase + inverted * 0.5))
      data[i + 3] = 255
    }
    sctx.putImageData(imgData, 0, 0)

    if (s.edgeEnhance) {
      const pixels = sctx.getImageData(0, 0, imgW, imgH)
      const px = pixels.data
      const orig = new Uint8Array(px)
      for (let y = 1; y < imgH - 1; y++) {
        for (let x = 1; x < imgW - 1; x++) {
          const idx = (y * imgW + x) * 4
          const gx = -1*orig[((y-1)*imgW+(x-1))*4] + 1*orig[((y-1)*imgW+(x+1))*4]
                    -2*orig[((y  )*imgW+(x-1))*4] + 2*orig[((y  )*imgW+(x+1))*4]
                    -1*orig[((y+1)*imgW+(x-1))*4] + 1*orig[((y+1)*imgW+(x+1))*4]
          const gy = -1*orig[((y-1)*imgW+(x-1))*4] -2*orig[((y-1)*imgW+(x  ))*4] -1*orig[((y-1)*imgW+(x+1))*4]
                    +1*orig[((y+1)*imgW+(x-1))*4] +2*orig[((y+1)*imgW+(x  ))*4] +1*orig[((y+1)*imgW+(x+1))*4]
          const edge = Math.min(255, Math.sqrt(gx*gx + gy*gy) * 1.5)
          px[idx]   = Math.min(255, px[idx]   + edge * 0.7)
          px[idx+1] = Math.min(255, px[idx+1] + edge * 0.5)
          px[idx+2] = Math.min(255, px[idx+2] + edge)
        }
      }
      sctx.putImageData(pixels, 0, 0)
    }

    const container = containerRef.current
    const maxW = container ? container.clientWidth - 80 : 800
    const maxH = container ? container.clientHeight - 80 : 600
    const scale = Math.min(1, maxW / imgW, maxH / imgH)

    previewCanvas.width  = Math.round(imgW * scale)
    previewCanvas.height = Math.round(imgH * scale)
    const pctx = previewCanvas.getContext('2d')
    pctx.imageSmoothingEnabled = true
    pctx.drawImage(sourceCanvas, 0, 0, previewCanvas.width, previewCanvas.height)

    const { realWidthIn, realHeightIn, hasRealDim } = getRealDimensions()
    const pxPerInX = hasRealDim ? imgW / realWidthIn : 1
    const pxPerInY = hasRealDim ? imgH / realHeightIn : 1

    if (s.showGrid) {
      drawGrid(pctx, previewCanvas.width, previewCanvas.height, s.gridOpacity / 100, s.lineThickness, parseInt(s.gridUnit), pxPerInX, pxPerInY, scale)
    }
    if (s.showDimensions) {
      const wFtI = parseInt(s.widthFt) || 0
      const wInI = parseInt(s.widthIn) || 0
      const hFtI = parseInt(s.heightFt) || 0
      const hInI = parseInt(s.heightIn) || 0
      drawDimensions(pctx, previewCanvas.width, previewCanvas.height, wFtI, wInI, hFtI, hInI, realWidthIn, realHeightIn, hasRealDim)
    }

    setPreviewUrl(previewCanvas.toDataURL())
    setIsGenerating(false)
    setPreviewInfo(hasRealDim
      ? `Real size: ${s.widthFt || 0}' ${s.widthIn || 0}" x ${s.heightFt || 0}' ${s.heightIn || 0}" | ${imgW}x${imgH}px @ ${pxPerInX.toFixed(1)} px/in`
      : `Set real-world dimensions above for scale | ${imgW}x${imgH}px`)
  }

  // Re-run when settings change
  const prevSettingsRef = useRef(null)
  useEffect(() => {
    if (!sourceImage) return
    const s = settingsRef.current
    const key = `${sourceImage.src}|${s.widthFt}|${s.widthIn}|${s.heightFt}|${s.heightIn}|${s.gridUnit}|${s.lineThickness}|${s.bgDarkness}|${s.gridOpacity}|${s.showGrid}|${s.showDimensions}|${s.edgeEnhance}`
    if (prevSettingsRef.current === key) return
    prevSettingsRef.current = key
    setIsGenerating(true)
    const timer = setTimeout(() => generateBlueprint(sourceImage, originalWidth, originalHeight), 200)
    return () => clearTimeout(timer)
  }, [sourceImage, originalWidth, originalHeight])

  // ─── File handling ─────────────────────────────────────────────────────────

  function loadImage(file) {
    if (!file || !file.type.startsWith('image/')) return
    setFilename(file.name)
    setSourceImage(null)
    setPreviewUrl(null)
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        setSourceImage(img)
        setOriginalWidth(img.width)
        setOriginalHeight(img.height)
        setPreviewInfo(`Source: ${img.width} x ${img.height} px — Set dimensions for scale`)
        setIsGenerating(true)
        setTimeout(() => generateBlueprint(img, img.width, img.height), 50)
      }
      img.src = e.target.result
    }
    reader.readAsDataURL(file)
  }

  // ─── Export ────────────────────────────────────────────────────────────────

  function handleExport() {
    if (!sourceImage) { alert('Load an image first'); return }
    const sourceCanvas = sourceCanvasRef.current
    const exportCanvas = exportCanvasRef.current
    if (!sourceCanvas || !exportCanvas) return

    const s = settingsRef.current
    const wFt = parseInt(s.widthFt) || 10
    const hFt = parseInt(s.heightFt) || 10
    const targetDPI = 150
    const exportWidth  = Math.round(wFt * 12 * targetDPI / 12)
    const exportHeight = Math.round(hFt * 12 * targetDPI / 12)

    exportCanvas.width  = exportWidth
    exportCanvas.height = exportHeight
    const ectx = exportCanvas.getContext('2d')
    ectx.drawImage(sourceCanvas, 0, 0, exportWidth, exportHeight)

    const { realWidthIn, realHeightIn, hasRealDim } = getRealDimensions()
    const pxPerInX = exportWidth  / (wFt * 12)
    const pxPerInY = exportHeight / (hFt * 12)
    drawGrid(ectx, exportWidth, exportHeight, s.gridOpacity / 100, s.lineThickness, parseInt(s.gridUnit), pxPerInX, pxPerInY, 1)
    drawDimensions(ectx, exportWidth, exportHeight, wFt, parseInt(s.widthIn)||0, hFt, parseInt(s.heightIn)||0, realWidthIn, realHeightIn, hasRealDim)

    const link = document.createElement('a')
    link.download = `blueprint-${Date.now()}.png`
    link.href = exportCanvas.toDataURL('image/png')
    link.click()
  }

  function fitToWindow() {
    if (!sourceImage || !containerRef.current) return
    setIsGenerating(true)
    setTimeout(() => generateBlueprint(sourceImage, originalWidth, originalHeight), 50)
  }

  function actualSize() {
    if (!sourceImage) return
    setIsGenerating(true)
    setTimeout(() => generateBlueprint(sourceImage, originalWidth, originalHeight), 50)
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <Head>
        <title>Blueprint Generator</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
      </Head>

      <style jsx global>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --bg: #0a0f1a; --panel: #111827; --border: #1e3a5f;
          --blue: #3b82f6; --blue-light: #60a5fa; --blue-dark: #1e40af;
          --text: #e2e8f0; --text-dim: #94a3b8;
        }
        html, body { height: 100%; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
          background: var(--bg); color: var(--text); overflow: hidden;
        }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: var(--bg); }
        ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
        input, select, button { font-family: inherit; }
        input[type="range"] {
          -webkit-appearance: none; height: 6px; border-radius: 3px;
          background: var(--border); outline: none; flex: 1;
        }
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none; width: 16px; height: 16px;
          border-radius: 50%; background: var(--blue); cursor: pointer;
        }
        input[type="checkbox"] { width: 18px; height: 18px; accent-color: var(--blue); cursor: pointer; }
        input[type="number"] { -moz-appearance: textfield; }
        input[type="number"]::-webkit-inner-spin-button { -webkit-appearance: none; }
      `}</style>

      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
        {/* Header */}
        <header style={{
          background: 'var(--panel)', borderBottom: '1px solid var(--border)',
          padding: '0.75rem 1rem', display: 'flex', alignItems: 'center',
          gap: '0.75rem', flexShrink: 0
        }}>
          <h1 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--blue-light)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            Blueprint Generator
          </h1>
          <span style={{
            background: 'var(--blue-dark)', color: 'var(--blue-light)',
            fontSize: '0.6rem', padding: '0.1rem 0.4rem', borderRadius: '3px',
            textTransform: 'uppercase', letterSpacing: '0.1em'
          }}>Remodel</span>
        </header>

        {/* Main */}
        <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
          {/* Controls */}
          <aside style={{
            width: '280px', background: 'var(--panel)', borderRight: '1px solid var(--border)',
            padding: '1rem', overflowY: 'auto', flexShrink: 0,
            display: 'flex', flexDirection: 'column', gap: '1rem'
          }}>
            {/* Upload */}
            <div>
              <label style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-dim)', fontWeight: 500, display: 'block', marginBottom: '0.4rem' }}>
                Source Image
              </label>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={e => { if (e.target.files[0]) loadImage(e.target.files[0]) }} style={{ display: 'none' }} />
              <div onClick={() => fileInputRef.current?.click()} onDrop={e => { e.preventDefault(); if (e.dataTransfer.files[0]) loadImage(e.dataTransfer.files[0]) }} onDragOver={e => e.preventDefault()} style={{
                border: '2px dashed var(--border)', borderRadius: '8px', padding: '1.5rem 1rem',
                textAlign: 'center', cursor: 'pointer', background: 'rgba(59,130,246,0.05)', transition: 'all 0.2s'
              }}>
                <div style={{ fontSize: '2rem', marginBottom: '0.4rem' }}>📐</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>Drop image or tap to browse</div>
                {filename && <div style={{ fontSize: '0.8rem', color: 'var(--blue-light)', marginTop: '0.4rem', wordBreak: 'break-all' }}>{filename}</div>}
              </div>
            </div>

            {/* Dimensions */}
            <div>
              <label style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-dim)', fontWeight: 500, display: 'block', marginBottom: '0.4rem' }}>
                Real-World Dimensions
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <input type="number" placeholder="W ft" value={widthFt} onChange={e => setWidthFt(e.target.value)} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '6px', padding: '0.5rem', color: 'var(--text)', fontSize: '0.85rem', width: '100%' }} />
                <input type="number" placeholder="H ft" value={heightFt} onChange={e => setHeightFt(e.target.value)} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '6px', padding: '0.5rem', color: 'var(--text)', fontSize: '0.85rem', width: '100%' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                <input type="number" placeholder="in"  value={widthIn}  onChange={e => setWidthIn(e.target.value)}  style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '6px', padding: '0.5rem', color: 'var(--text)', fontSize: '0.85rem', width: '100%' }} />
                <input type="number" placeholder="in"  value={heightIn} onChange={e => setHeightIn(e.target.value)} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '6px', padding: '0.5rem', color: 'var(--text)', fontSize: '0.85rem', width: '100%' }} />
              </div>
            </div>

            {/* Grid */}
            <div>
              <label style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-dim)', fontWeight: 500, display: 'block', marginBottom: '0.4rem' }}>
                Grid Spacing
              </label>
              <select value={gridUnit} onChange={e => setGridUnit(e.target.value)} style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '6px', padding: '0.5rem', color: 'var(--text)', fontSize: '0.85rem', width: '100%' }}>
                <option value="1">1 inch</option>
                <option value="6">6 inches</option>
                <option value="12" selected>1 foot</option>
                <option value="24">2 feet</option>
                <option value="48">4 feet</option>
              </select>
            </div>

            {/* Sliders */}
            {[['Line Thickness', lineThickness, setLineThickness, '0.5', '4', '0.5', ''], ['Background', bgDarkness, setBgDarkness, '0', '100', '5', '%'], ['Grid Opacity', gridOpacity, setGridOpacity, '0', '100', '5', '%']].map(([label, val, setter, min, max, step, unit]) => (
              <div key={label}>
                <label style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-dim)', fontWeight: 500, display: 'block', marginBottom: '0.4rem' }}>
                  {label}
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <input type="range" min={min} max={max} step={step} value={val} onChange={e => setter(parseFloat(e.target.value))} />
                  <span style={{ minWidth: '2.5rem', textAlign: 'right', fontSize: '0.8rem', color: 'var(--blue-light)' }}>{val}{unit}</span>
                </div>
              </div>
            ))}

            {/* Options */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {[['Show Measurement Grid', showGrid, setShowGrid], ['Show Dimensions', showDimensions, setShowDimensions], ['Edge Enhancement', edgeEnhance, setEdgeEnhance]].map(([label, checked, setter]) => (
                <label key={label} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.85rem' }}>
                  <input type="checkbox" checked={checked} onChange={e => setter(e.target.checked)} />
                  {label}
                </label>
              ))}
            </div>

            {/* Export */}
            <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <button onClick={handleExport} disabled={!sourceImage || isGenerating} style={{
                background: sourceImage ? 'var(--blue-dark)' : 'transparent',
                color: sourceImage ? 'var(--blue-light)' : 'var(--text-dim)',
                border: '1px solid var(--blue)', borderRadius: '6px',
                padding: '0.7rem 1rem', fontSize: '0.8rem', fontWeight: 500,
                cursor: sourceImage ? 'pointer' : 'not-allowed',
                textTransform: 'uppercase', letterSpacing: '0.05em',
                opacity: sourceImage ? 1 : 0.5
              }}>
                {isGenerating ? 'Processing...' : 'Export as PNG'}
              </button>
            </div>
          </aside>

          {/* Preview */}
          <section style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#0d1525', overflow: 'hidden' }}>
            <div style={{
              background: 'var(--panel)', borderBottom: '1px solid var(--border)',
              padding: '0.6rem 1rem', display: 'flex', alignItems: 'center',
              justifyContent: 'space-between'
            }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>{previewInfo}</span>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button onClick={fitToWindow} disabled={!sourceImage} style={{ background: 'transparent', border: '1px solid var(--border)', color: sourceImage ? 'var(--text-dim)' : 'var(--border)', borderRadius: '4px', padding: '0.3rem 0.7rem', fontSize: '0.7rem', cursor: sourceImage ? 'pointer' : 'not-allowed' }}>Fit</button>
                <button onClick={actualSize} disabled={!sourceImage} style={{ background: 'transparent', border: '1px solid var(--border)', color: sourceImage ? 'var(--text-dim)' : 'var(--border)', borderRadius: '4px', padding: '0.3rem 0.7rem', fontSize: '0.7rem', cursor: sourceImage ? 'pointer' : 'not-allowed' }}>100%</button>
              </div>
            </div>

            <div ref={containerRef} style={{
              flex: 1, overflow: 'auto', display: 'flex', alignItems: 'center',
              justifyContent: 'center', padding: '2rem',
              background: 'radial-gradient(circle, #111d2e 0%, #0a0f1a 100%)'
            }}>
              {previewUrl ? (
                <img src={previewUrl} alt="Blueprint preview" style={{
                  maxWidth: '100%', maxHeight: '100%',
                  boxShadow: '0 0 40px rgba(59,130,246,0.2), 0 0 0 1px var(--border)'
                }} />
              ) : (
                <div style={{ textAlign: 'center', color: 'var(--text-dim)' }}>
                  <div style={{ fontSize: '3.5rem', marginBottom: '1rem', opacity: 0.4 }}>📋</div>
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 500, marginBottom: '0.5rem', color: 'var(--text)' }}>Blueprint Preview</h2>
                  <p style={{ fontSize: '0.85rem', maxWidth: '250px', margin: '0 auto', lineHeight: 1.5 }}>
                    Upload a floor plan, sketch, or photo to convert it to a scaled construction blueprint
                  </p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Hidden canvases */}
      <canvas ref={sourceCanvasRef}   style={{ display: 'none' }} />
      <canvas ref={previewCanvasRef}  style={{ display: 'none' }} />
      <canvas ref={exportCanvasRef}   style={{ display: 'none' }} />
    </>
  )
}
