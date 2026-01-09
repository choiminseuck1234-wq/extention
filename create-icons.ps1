Add-Type -AssemblyName System.Drawing

$sizes = @(16, 48, 128)

foreach ($size in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)

    # 배경색 설정 (보라색)
    $g.Clear([System.Drawing.Color]::FromArgb(102, 126, 234))

    # 'N' 텍스트 그리기
    $fontSize = [Math]::Max($size / 2, 8)
    $font = New-Object System.Drawing.Font('Arial', $fontSize, [System.Drawing.FontStyle]::Bold)
    $brush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)

    $x = $size / 4
    $y = $size / 6
    $g.DrawString('N', $font, $brush, $x, $y)

    # 저장
    $outputPath = "C:\nice-extension\icon$size.png"
    $bmp.Save($outputPath)

    Write-Host "Created: $outputPath"

    # 리소스 해제
    $g.Dispose()
    $bmp.Dispose()
    $font.Dispose()
    $brush.Dispose()
}

Write-Host "All icons created successfully!"
