$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$sourceRoot=Join-Path $PSScriptRoot 'assets'
$packedRoot=Join-Path $sourceRoot 'packed'
New-Item -ItemType Directory -Path $packedRoot -Force | Out-Null
$codec=[System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object {$_.MimeType -eq 'image/jpeg'}
foreach($asset in @('medieval_blocks_03','medieval_blocks_02','damaged_plaster','cobblestone_floor_03','roof_tiles')) {
 foreach($channel in @('Diffuse','nor_gl','Rough')) {
  $filename=$asset+'_'+$channel+'.jpg'
  $bitmap=[System.Drawing.Bitmap]::new((Join-Path $sourceRoot $filename))
  $parameters=[System.Drawing.Imaging.EncoderParameters]::new(1)
  $quality=if($channel -eq 'nor_gl'){92L}elseif($channel -eq 'Rough'){85L}else{89L}
  $parameters.Param[0]=[System.Drawing.Imaging.EncoderParameter]::new([System.Drawing.Imaging.Encoder]::Quality,$quality)
  $bitmap.Save((Join-Path $packedRoot $filename),$codec,$parameters)
  $parameters.Dispose();$bitmap.Dispose()
 }
}
Write-Output 'Packed 15 textures at original 1024x1024 resolution.'
