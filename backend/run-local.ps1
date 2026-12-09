$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $projectRoot '.env'
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'

if (-not (Test-Path -LiteralPath $envFile)) {
  throw 'No encuentro el .env de la raiz del proyecto. Crea uno desde .env.example y configura Gmail SMTP.'
}
if (-not (Test-Path -LiteralPath $python)) {
  throw 'No encuentro backend\.venv. Crea el entorno e instala backend\requirements\dev.txt primero.'
}

# Carga el .env de la raiz en este proceso sin mostrar contrasenas en pantalla.
Get-Content -LiteralPath $envFile | ForEach-Object {
  if ($_ -match '^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$') {
    $key = $Matches[1]
    $value = $Matches[2].Trim()
    if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
      $value = $value.Substring(1, $value.Length - 2)
    }
    [Environment]::SetEnvironmentVariable($key, $value, 'Process')
  }
}

$env:DB_ENGINE = 'sqlite'
$env:DJANGO_DEBUG = '1'
$env:EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
if (-not $env:EMAIL_HOST_USER -or -not $env:EMAIL_HOST_PASSWORD) {
  throw 'Configura EMAIL_HOST_USER y EMAIL_HOST_PASSWORD en el .env de la raiz.'
}
# Google muestra la contraseña de aplicación agrupada con espacios; SMTP requiere el valor sin ellos.
$env:EMAIL_HOST_PASSWORD = $env:EMAIL_HOST_PASSWORD -replace '\s', ''
if ($env:EMAIL_HOST_PASSWORD.Length -ne 16) {
  throw 'EMAIL_HOST_PASSWORD debe ser la contrasena de aplicacion de Gmail de 16 caracteres (sin contar espacios).'
}
if ($env:EMAIL_HOST -ne 'smtp.gmail.com' -or $env:EMAIL_PORT -ne '587' -or $env:EMAIL_USE_TLS -notin @('1', 'true', 'True')) {
  throw 'La configuracion debe usar smtp.gmail.com, puerto 587 y TLS activado.'
}
if ($env:DEFAULT_FROM_EMAIL -ne $env:EMAIL_HOST_USER) {
  throw 'DEFAULT_FROM_EMAIL debe coincidir con EMAIL_HOST_USER para enviar con Gmail.'
}

Push-Location $PSScriptRoot
try {
  & $python manage.py migrate
  if ($LASTEXITCODE -ne 0) { throw 'Fallaron las migraciones de Django.' }

  & $python manage.py sembrar_demo
  if ($LASTEXITCODE -ne 0) { throw 'No se pudieron crear las cuentas demo.' }

  Write-Host 'Backend local listo. Da de alta en Administracion una cuenta con un Gmail al que tengas acceso.'
  Write-Host 'Deja esta terminal abierta; inicia el frontend en otra terminal con cd frontend; npm start.'
  & $python manage.py runserver 127.0.0.1:8000
}
finally {
  Pop-Location
}
