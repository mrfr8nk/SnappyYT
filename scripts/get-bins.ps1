$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force bin | Out-Null
Invoke-WebRequest https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe -OutFile bin/yt-dlp.exe
Invoke-WebRequest https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip -OutFile deno.zip
Expand-Archive deno.zip bin -Force
Remove-Item deno.zip
