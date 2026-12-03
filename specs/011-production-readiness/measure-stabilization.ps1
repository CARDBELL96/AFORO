param([string]$ChromePath='C:/Program Files/Google/Chrome/Application/chrome.exe')
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$env:CHROME_PATH=$ChromePath
$destination=Join-Path $PSScriptRoot 'evidence/stabilization'
New-Item -ItemType Directory -Force $destination | Out-Null
$front=Join-Path $root 'frontend'
$preview=Start-Process -FilePath (Get-Command node).Source -ArgumentList 'node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 15183 --strictPort' -WorkingDirectory $front -WindowStyle Hidden -PassThru
try {
  $ready=$false
  for($i=0;$i -lt 20;$i++){
    if($preview.HasExited){throw 'Vite preview salió antes de escuchar.'}
    try {if((Invoke-WebRequest 'http://127.0.0.1:15183/' -TimeoutSec 2).StatusCode -eq 200){$ready=$true;break}}catch{}
    Start-Sleep -Milliseconds 500
  }
  if(!$ready){throw 'Vite preview no respondió.'}
  $results=@()
  foreach($route in @(@{key='home';path='/'},@{key='event';path='/eventos/the-1975-aforo-sessions/'})){
    $raw=Join-Path $env:TEMP ('lighthouse-aforo-sprint3-'+[guid]::NewGuid().ToString('N')+'.json')
    $url='http://127.0.0.1:15183'+$route.path
    npm exec --yes --package=lighthouse@13.6.0 -- lighthouse $url '--chrome-flags=--headless --disable-gpu' --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=$raw --quiet
    if($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $raw)){throw 'Lighthouse no generó un resultado válido.'}
    $report=Get-Content -LiteralPath $raw -Raw | ConvertFrom-Json -Depth 100
    $items=$report.audits.'lcp-discovery-insight'.details.items
    $failures=@($report.categories.accessibility.auditRefs | ForEach-Object {
      $audit=$report.audits.($_.id)
      if($null -ne $audit.score -and $audit.score -lt 1){$audit.id}
    })
    $network=@($report.audits.'network-requests'.details.items | Where-Object { $_.url -like 'http://127.0.0.1:15183/*' })
    $results+= [pscustomobject]@{route=$route.key;version=$report.lighthouseVersion;performance=$report.categories.performance.score;
      accessibility=$report.categories.accessibility.score;bestPractices=$report.categories.'best-practices'.score;seo=$report.categories.seo.score;
      lcpMs=$report.audits.'largest-contentful-paint'.numericValue;cls=$report.audits.'cumulative-layout-shift'.numericValue;
      tbtMs=$report.audits.'total-blocking-time'.numericValue;rootResponseMs=$report.audits.'server-response-time'.numericValue;
      lcpElement=($items | Where-Object type -eq 'node' | Select-Object -First 1).selector;
      lcpDiscovery=($items | Where-Object type -eq 'checklist' | Select-Object -First 1).items;
      lcpPhases=@($report.audits.'lcp-breakdown-insight'.details.items | Where-Object type -eq 'table' | ForEach-Object {$_.items});
      scriptUnusedBytes=($report.audits.'unused-javascript'.details.items | Measure-Object -Property wastedBytes -Sum).Sum;
      renderBlocking=@($report.audits.'render-blocking-insight'.details.items | Select-Object url,wastedMs);
      mainThread=@($report.audits.'mainthread-work-breakdown'.details.items | Select-Object group,duration);
      largeResources=@($network | Sort-Object transferSize -Descending | Select-Object -First 12 url,transferSize,resourceType);
      accessibilityChecks=$failures;runtimeError=$report.runtimeError}
  }
  $results | ConvertTo-Json -Depth 12 | Set-Content -Encoding utf8 (Join-Path $destination 'lighthouse.json')
  $results | Select-Object route,performance,accessibility,seo,lcpMs,cls,tbtMs | Format-Table
} finally {if(!$preview.HasExited){Stop-Process -Id $preview.Id}}
