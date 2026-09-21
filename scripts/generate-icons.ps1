# Tileverz High-Resolution PWA Icon Generator
Add-Type -AssemblyName System.Drawing

$baseDir = Split-Path -Parent $PSScriptRoot
$publicDir = Join-Path $baseDir "public"

$out512 = Join-Path $publicDir "logo512.png"
$out192 = Join-Path $publicDir "logo192.png"
$outIcon512 = Join-Path $publicDir "icon-512.png"
$outIcon192 = Join-Path $publicDir "icon-192.png"
$outFav = Join-Path $publicDir "favicon.ico"

function Draw-TileverzIcon {
    param(
        [int]$Size,
        [string[]]$Paths,
        [bool]$IncludeSubtitle = $false
    )

    $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality

    # Background
    $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    $g.FillRectangle($bgBrush, 0, 0, $Size, $Size)

    $scale = $Size / 512.0
    $cx = $Size / 2.0
    $cy = 175.0 * $scale

    # Tile Colors
    $topBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(220, 38, 38))    # Red #dc2626
    $leftBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(15, 23, 42))    # Navy #0f172a
    $rightBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(153, 27, 27))  # Dark crimson #991b1b

    # Grout / line pens
    $groutTop = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(210, 255, 255, 255), [Math]::Max(1.5, 2.5 * $scale))
    $groutLeft = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(180, 51, 65, 85), [Math]::Max(1.5, 2.2 * $scale))
    $groutRight = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(180, 185, 28, 28), [Math]::Max(1.5, 2.2 * $scale))
    $spinePen = New-Object System.Drawing.Pen([System.Drawing.Color]::White, [Math]::Max(2.0, 3.2 * $scale))

    # --- 1. TOP ISOMETRIC FACE ---
    $pTop = @(
        [System.Drawing.PointF]::new($cx, $cy - 104 * $scale),
        [System.Drawing.PointF]::new($cx + 86 * $scale, $cy - 54 * $scale),
        [System.Drawing.PointF]::new($cx, $cy - 4 * $scale),
        [System.Drawing.PointF]::new($cx - 86 * $scale, $cy - 54 * $scale)
    )
    $g.FillPolygon($topBrush, $pTop)
    $g.DrawLine($groutTop, $cx, $cy - 104 * $scale, $cx, $cy - 4 * $scale)
    $g.DrawLine($groutTop, $cx - 86 * $scale, $cy - 54 * $scale, $cx + 86 * $scale, $cy - 54 * $scale)

    # --- 2. LEFT ISOMETRIC FACE ---
    $pLeft = @(
        [System.Drawing.PointF]::new($cx - 86 * $scale, $cy - 54 * $scale),
        [System.Drawing.PointF]::new($cx, $cy - 4 * $scale),
        [System.Drawing.PointF]::new($cx, $cy + 96 * $scale),
        [System.Drawing.PointF]::new($cx - 86 * $scale, $cy + 46 * $scale)
    )
    $g.FillPolygon($leftBrush, $pLeft)
    $g.DrawLine($groutLeft, $cx - 43 * $scale, $cy - 29 * $scale, $cx - 43 * $scale, $cy + 71 * $scale)
    $g.DrawLine($groutLeft, $cx - 86 * $scale, $cy - 4 * $scale, $cx, $cy + 46 * $scale)

    # --- 3. RIGHT ISOMETRIC FACE ---
    $pRight = @(
        [System.Drawing.PointF]::new($cx, $cy - 4 * $scale),
        [System.Drawing.PointF]::new($cx + 86 * $scale, $cy - 54 * $scale),
        [System.Drawing.PointF]::new($cx + 86 * $scale, $cy + 46 * $scale),
        [System.Drawing.PointF]::new($cx, $cy + 96 * $scale)
    )
    $g.FillPolygon($rightBrush, $pRight)
    $g.DrawLine($groutRight, $cx + 43 * $scale, $cy - 29 * $scale, $cx + 43 * $scale, $cy + 71 * $scale)
    $g.DrawLine($groutRight, $cx, $cy + 46 * $scale, $cx + 86 * $scale, $cy - 4 * $scale)

    # Center spine
    $g.DrawLine($spinePen, $cx, $cy - 4 * $scale, $cx, $cy + 96 * $scale)

    # --- 4. TYPOGRAPHY: Tileverz ---
    $fontFamily = "Segoe UI"
    $fontSize = 62.0 * $scale
    $font = New-Object System.Drawing.Font($fontFamily, $fontSize, [System.Drawing.FontStyle]::Bold)

    $strFormat = [System.Drawing.StringFormat]::GenericTypographic
    $strFormat.FormatFlags = $strFormat.FormatFlags -bor [System.Drawing.StringFormatFlags]::MeasureTrailingSpaces

    $navyTextBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(15, 23, 42))
    $redTextBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(185, 28, 28))

    $szTile = $g.MeasureString("Tile", $font, [System.Drawing.PointF]::Empty, $strFormat)
    $szVerz = $g.MeasureString("verz", $font, [System.Drawing.PointF]::Empty, $strFormat)

    $totalTextWidth = $szTile.Width + $szVerz.Width
    $startX = $cx - ($totalTextWidth / 2.0)
    $textY = 328.0 * $scale

    $g.DrawString("Tile", $font, $navyTextBrush, $startX, $textY, $strFormat)
    $g.DrawString("verz", $font, $redTextBrush, ($startX + $szTile.Width), $textY, $strFormat)

    # --- 5. SUBTITLE (on 512) ---
    if ($IncludeSubtitle) {
        $subFont = New-Object System.Drawing.Font($fontFamily, (12.5 * $scale), [System.Drawing.FontStyle]::Bold)
        $subBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(100, 116, 139))
        $subText = "S U R F A C E   V I S U A L I Z E R"
        $szSub = $g.MeasureString($subText, $subFont, [System.Drawing.PointF]::Empty, $strFormat)
        $subX = $cx - ($szSub.Width / 2.0)
        $g.DrawString($subText, $subFont, $subBrush, $subX, (424.0 * $scale), $strFormat)
        $subFont.Dispose()
        $subBrush.Dispose()
    }

    # Outer border
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(226, 232, 240), [Math]::Max(2, 4 * $scale))
    $g.DrawRectangle($borderPen, 1, 1, $Size - 2, $Size - 2)

    # Save to all target paths
    foreach ($p in $Paths) {
        $bmp.Save($p, [System.Drawing.Imaging.ImageFormat]::Png)
        Write-Host "Saved: $p"
    }

    # Clean up
    $topBrush.Dispose()
    $leftBrush.Dispose()
    $rightBrush.Dispose()
    $groutTop.Dispose()
    $groutLeft.Dispose()
    $groutRight.Dispose()
    $spinePen.Dispose()
    $font.Dispose()
    $navyTextBrush.Dispose()
    $redTextBrush.Dispose()
    $borderPen.Dispose()
    $bgBrush.Dispose()
    $g.Dispose()
    $bmp.Dispose()
}

Write-Host "Rendering 512x512 icons (logo512.png and icon-512.png)..."
Draw-TileverzIcon -Size 512 -Paths @($out512, $outIcon512) -IncludeSubtitle $true

Write-Host "Rendering 192x192 icons (logo192.png and icon-192.png)..."
Draw-TileverzIcon -Size 192 -Paths @($out192, $outIcon192) -IncludeSubtitle $false

Write-Host "All icons generated successfully!"
