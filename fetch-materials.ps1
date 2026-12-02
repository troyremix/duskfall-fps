$ErrorActionPreference='Stop'
$assetRoot=Join-Path $PSScriptRoot 'assets'
New-Item -ItemType Directory -Path $assetRoot -Force | Out-Null
$manifest=@()
foreach($asset in @('medieval_blocks_03','medieval_blocks_02','cobblestone_floor_03','damaged_plaster','roof_tiles')) {
  $info=$null
  $cached=Join-Path $assetRoot ($asset+'-info.json')
  if(Test-Path -LiteralPath $cached){$info=Get-Content -LiteralPath $cached -Raw | ConvertFrom-Json}
  else {for($attempt=0;$attempt -lt 3;$attempt++) {
    try {$info=Invoke-RestMethod ('https://api.polyhaven.com/files/'+$asset); break} catch {if($attempt -eq 2){throw}}
  };$info | ConvertTo-Json -Depth 15 | Set-Content -LiteralPath $cached -Encoding utf8}
  foreach($channel in @('Diffuse','nor_gl','Rough')) {
    $entry=$info.$channel.'1k'.jpg
    if(!$entry){throw ('Missing '+$asset+' '+$channel+'; available: '+($info.psobject.Properties.Name -join ','))}
    $file=$asset+'_'+$channel+'.jpg'
    $target=Join-Path $assetRoot $file
    if(!(Test-Path -LiteralPath $target) -or (Get-Item -LiteralPath $target).Length -ne $entry.size){
      for($attempt=0;$attempt -lt 3;$attempt++) {
        try {Invoke-WebRequest $entry.url -OutFile $target; break} catch {if($attempt -eq 2){throw}}
      }
    }
    $manifest+=[pscustomobject]@{asset=$asset;channel=$channel;file=$file;url=$entry.url;license='CC0-1.0';source=('https://polyhaven.com/a/'+$asset)}
    Write-Output ($file+' '+(Get-Item -LiteralPath $target).Length+' bytes')
    $manifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $assetRoot 'sources.json') -Encoding utf8
  }
}
$manifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $assetRoot 'sources.json') -Encoding utf8
