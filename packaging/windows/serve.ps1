# Serves the accessible VIA build from the "app" folder next to this script at
# http://localhost:4173 (or the next free port) and opens it in the default
# browser. Uses only what Windows already has, nothing to install.
#
# VIA reaches the keyboard through WebHID, which browsers allow only on
# https:// pages or on localhost, which is why it needs a local server rather
# than opening index.html directly. Close this window to stop it.

$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'app'))
if (-not (Test-Path (Join-Path $root 'index.html'))) {
    Write-Host "Cannot find the app folder next to this script: $root"
    Read-Host 'Press Enter to close'
    exit 1
}

$types = @{
    '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'
    '.mjs' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'; '.svg' = 'image/svg+xml'
    '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.ico' = 'image/x-icon'
    '.woff' = 'font/woff'; '.woff2' = 'font/woff2'; '.ttf' = 'font/ttf'
    '.otf' = 'font/otf'; '.glb' = 'model/gltf-binary'; '.txt' = 'text/plain; charset=utf-8'
    '.xml' = 'application/xml'; '.webmanifest' = 'application/manifest+json'
    '.map' = 'application/json'
}

# Find a free port, starting at 4173.
$listener = $null
foreach ($port in 4173..4190) {
    $candidate = New-Object System.Net.HttpListener
    $candidate.Prefixes.Add("http://localhost:$port/")
    try { $candidate.Start(); $listener = $candidate; break } catch { $candidate.Close() }
}
if (-not $listener) {
    Write-Host 'Could not find a free port between 4173 and 4190.'
    Read-Host 'Press Enter to close'
    exit 1
}
$url = $listener.Prefixes | Select-Object -First 1
Write-Host "Accessible VIA is running at $url"
Write-Host 'Open it in Chrome or Edge (Firefox and Safari do not support WebHID).'
Write-Host 'Close this window to stop it.'
if (-not $env:VIA_NO_BROWSER) { Start-Process $url }

while ($listener.IsListening) {
    $context = $listener.GetContext()
    $response = $context.Response
    try {
        $relative = [Uri]::UnescapeDataString($context.Request.Url.AbsolutePath).TrimStart('/')
        $file = [System.IO.Path]::GetFullPath((Join-Path $root $relative))
        # Never serve anything outside the app folder.
        if (-not $file.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) {
            $response.StatusCode = 403
        } else {
            if (Test-Path $file -PathType Container) { $file = Join-Path $file 'index.html' }
            if (-not (Test-Path $file -PathType Leaf)) {
                # VIA's pages (/test, /settings) are routes inside index.html;
                # anything that looks like a file and is missing is a real 404.
                if ([System.IO.Path]::GetExtension($relative)) { $file = $null }
                else { $file = Join-Path $root 'index.html' }
            }
            if ($file) {
                $bytes = [System.IO.File]::ReadAllBytes($file)
                $ext = [System.IO.Path]::GetExtension($file).ToLowerInvariant()
                $response.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
                $response.Headers.Add('Cache-Control', 'no-cache')
                $response.ContentLength64 = $bytes.Length
                $response.OutputStream.Write($bytes, 0, $bytes.Length)
            } else {
                $response.StatusCode = 404
            }
        }
    } catch {
        try { $response.StatusCode = 500 } catch {}
    } finally {
        $response.Close()
    }
}
