# Tileverz High-Resolution PWA & Favicon Generator (New Brand Logo)
Add-Type -AssemblyName System.Drawing

$baseDir = Split-Path -Parent $PSScriptRoot
$publicDir = Join-Path $baseDir "public"

$out512 = Join-Path $publicDir "logo512.png"
$out192 = Join-Path $publicDir "logo192.png"
$outIcon512 = Join-Path $publicDir "icon-512.png"
$outIcon192 = Join-Path $publicDir "icon-192.png"
$outFav = Join-Path $publicDir "favicon.ico"

function Render-TileverzBrandIcon {
    param(
        [int]$Size,
        [string[]]$Paths
    )

    $bmp = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    # Clean White Background
    $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $g.FillRectangle($bgBrush, 0, 0, $Size, $Size)

    # Subtle Border
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(226, 232, 240), [Math]::Max(1.0, 2.0 * ($Size / 128.0)))
    $g.DrawRectangle($borderPen, 0, 0, $Size - 1, $Size - 1)

    # Scale factor from 128x128 reference grid
    $s = $Size / 128.0
    $ox = 17.5 * $s
    $oy = -1.5 * $s

    # Deep Tileverz Navy Blue (#000F45)
    $navyBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(0, 15, 69))

    # 1. Top Horizontal Bar (Slanted parallelogram)
    $pTop = @(
        [System.Drawing.PointF]::new($ox + 16.0 * $s, $oy + 26.0 * $s),
        [System.Drawing.PointF]::new($ox + 84.0 * $s, $oy + 26.0 * $s),
        [System.Drawing.PointF]::new($ox + 76.0 * $s, $oy + 44.0 * $s),
        [System.Drawing.PointF]::new($ox + 8.0 * $s, $oy + 44.0 * $s)
    )
    $g.FillPolygon($navyBrush, $pTop)

    # 2. Vertical Stem - Segment 1 (Top)
    $pStem1 = @(
        [System.Drawing.PointF]::new($ox + 28.0 * $s, $oy + 48.0 * $s),
        [System.Drawing.PointF]::new($ox + 48.0 * $s, $oy + 48.0 * $s),
        [System.Drawing.PointF]::new($ox + 48.0 * $s, $oy + 51.0 * $s),
        [System.Drawing.PointF]::new($ox + 28.0 * $s, $oy + 63.0 * $s)
    )
    $g.FillPolygon($navyBrush, $pStem1)

    # 3. Vertical Stem - Segment 2 (Middle)
    $pStem2 = @(
        [System.Drawing.PointF]::new($ox + 28.0 * $s, $oy + 67.0 * $s),
        [System.Drawing.PointF]::new($ox + 48.0 * $s, $oy + 55.0 * $s),
        [System.Drawing.PointF]::new($ox + 48.0 * $s, $oy + 71.0 * $s),
        [System.Drawing.PointF]::new($ox + 28.0 * $s, $oy + 83.0 * $s)
    )
    $g.FillPolygon($navyBrush, $pStem2)

    # 4. Vertical Stem - Segment 3 (Bottom)
    $pStem3 = @(
        [System.Drawing.PointF]::new($ox + 28.0 * $s, $oy + 87.0 * $s),
        [System.Drawing.PointF]::new($ox + 48.0 * $s, $oy + 75.0 * $s),
        [System.Drawing.PointF]::new($ox + 48.0 * $s, $oy + 102.0 * $s),
        [System.Drawing.PointF]::new($ox + 28.0 * $s, $oy + 102.0 * $s)
    )
    $g.FillPolygon($navyBrush, $pStem3)

    # 5. Four Diamond Tiles (2x2 rotated cluster)
    # Diamond Top
    $pDiaTop = @(
        [System.Drawing.PointF]::new($ox + 68.0 * $s, $oy + 71.0 * $s),
        [System.Drawing.PointF]::new($ox + 74.0 * $s, $oy + 77.0 * $s),
        [System.Drawing.PointF]::new($ox + 68.0 * $s, $oy + 83.0 * $s),
        [System.Drawing.PointF]::new($ox + 62.0 * $s, $oy + 77.0 * $s)
    )
    $g.FillPolygon($navyBrush, $pDiaTop)

    # Diamond Left
    $pDiaLeft = @(
        [System.Drawing.PointF]::new($ox + 57.0 * $s, $oy + 82.0 * $s),
        [System.Drawing.PointF]::new($ox + 63.0 * $s, $oy + 88.0 * $s),
        [System.Drawing.PointF]::new($ox + 57.0 * $s, $oy + 94.0 * $s),
        [System.Drawing.PointF]::new($ox + 51.0 * $s, $oy + 88.0 * $s)
    )
    $g.FillPolygon($navyBrush, $pDiaLeft)

    # Diamond Right
    $pDiaRight = @(
        [System.Drawing.PointF]::new($ox + 79.0 * $s, $oy + 82.0 * $s),
        [System.Drawing.PointF]::new($ox + 85.0 * $s, $oy + 88.0 * $s),
        [System.Drawing.PointF]::new($ox + 79.0 * $s, $oy + 94.0 * $s),
        [System.Drawing.PointF]::new($ox + 73.0 * $s, $oy + 88.0 * $s)
    )
    $g.FillPolygon($navyBrush, $pDiaRight)

    # Diamond Bottom
    $pDiaBottom = @(
        [System.Drawing.PointF]::new($ox + 68.0 * $s, $oy + 93.0 * $s),
        [System.Drawing.PointF]::new($ox + 74.0 * $s, $oy + 99.0 * $s),
        [System.Drawing.PointF]::new($ox + 68.0 * $s, $oy + 105.0 * $s),
        [System.Drawing.PointF]::new($ox + 62.0 * $s, $oy + 99.0 * $s)
    )
    $g.FillPolygon($navyBrush, $pDiaBottom)

    # Save to requested paths
    foreach ($p in $Paths) {
        $bmp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png)
        Write-Host "Generated: $p"
    }

    $navyBrush.Dispose()
    $borderPen.Dispose()
    $bgBrush.Dispose()
    $g.Dispose()

    return $bmp
}

Write-Host "Generating 512x512 icons with new Tileverz logo..."
$bmp512 = Render-TileverzBrandIcon -Size 512 -Paths @($out512, $outIcon512)

Write-Host "Generating 192x192 icons with new Tileverz logo..."
$bmp192 = Render-TileverzBrandIcon -Size 192 -Paths @($out192, $outIcon192)

Write-Host "Generating favicon.ico..."
$bmpFav = Render-TileverzBrandIcon -Size 64 -Paths @()
$iconHandle = $bmpFav.GetHicon()
$icon = [System.Drawing.Icon]::FromHandle($iconHandle)
$fs = New-Object System.IO.FileStream($outFav, [System.IO.FileMode]::Create)
$icon.Save($fs)
$fs.Close()
$icon.Dispose()
$bmpFav.Dispose()
$bmp192.Dispose()
$bmp512.Dispose()

Write-Host "All icons generated successfully!"
